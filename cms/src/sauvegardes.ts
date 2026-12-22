import fs from 'node:fs/promises';
import path from 'node:path';
import type { Core } from '@strapi/strapi';

/**
 * Sauvegardes de la base de données (SQLite).
 *
 * Une par jour, la nuit : les 7 dernières, puis une par semaine sur les 4 semaines d'avant,
 * soit 11 au plus. Page Paramètres > Sauvegardes pour en lancer une ou revenir en arrière.
 *
 * Les fichiers sont dans le dossier « sauvegardes », à côté de la base. Ils contiennent les
 * comptes de l'administration : ils ne doivent jamais aller dans la médiathèque, dont les
 * adresses sont publiques. Les médias eux-mêmes ne sont pas sauvegardés ici.
 */

// Sans types publiés ; c'est la bibliothèque dont Strapi se sert pour ouvrir la base.
const SQLite = require('better-sqlite3');

const JOURS = 7;
const SEMAINES = 4;
const FUSEAU = 'Europe/Paris';
const TROIS_HEURES_DU_MATIN = '0 0 3 * * *';
/** Droit déclaré ci-dessous ; seul le super administrateur le reçoit d'office. */
const DROIT = 'api::sauvegardes.gerer';

// ---------------------------------------------------------------------------
// Rotation

/** « 2026-12-22 », à l'heure de Paris : nom du fichier de la sauvegarde du jour. */
const jourDe = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSEAU }).format(date);

const lundiDe = (jour: string) => {
  const date = new Date(`${jour}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
};

/**
 * Sauvegardes à garder, de la plus récente à la plus ancienne : les 7 derniers jours, puis la
 * dernière de chaque semaine. On compte les sauvegardes et non les jours écoulés : après un
 * long arrêt de Strapi, les anciennes ne disparaissent pas d'un coup.
 */
export const aGarder = (jours: string[]) => {
  const recents = [...jours].sort().reverse();
  const quotidiennes = recents.slice(0, JOURS);
  const semaines = new Set(quotidiennes.map(lundiDe));
  const hebdomadaires = recents.slice(JOURS).filter((jour) => {
    const nouvelle = !semaines.has(lundiDe(jour));
    semaines.add(lundiDe(jour));
    return nouvelle;
  });
  return { quotidiennes, hebdomadaires: hebdomadaires.slice(0, SEMAINES) };
};

// ---------------------------------------------------------------------------
// Fichiers

const enSqlite = (strapi: Core.Strapi) => strapi.config.get('database.connection.client') === 'sqlite';
const fichierDeLaBase = (strapi: Core.Strapi) => strapi.config.get('database.connection.connection.filename') as string;
const dossier = (strapi: Core.Strapi) => path.join(path.dirname(fichierDeLaBase(strapi)), 'sauvegardes');
const fichierDu = (strapi: Core.Strapi, jour: string) => path.join(dossier(strapi), `${jour}.db`);

const joursSauvegardes = async (strapi: Core.Strapi) => {
  const fichiers = await fs.readdir(dossier(strapi)).catch(() => [] as string[]);
  return fichiers.filter((nom) => /^\d{4}-\d{2}-\d{2}\.db$/.test(nom)).map((nom) => nom.slice(0, -3));
};

/** Copie une base, même en cours d'utilisation : SQLite garantit une copie cohérente. */
const copier = async (source: string, destination: string) => {
  const base = new SQLite(source, { readonly: true, fileMustExist: true });
  try {
    await base.backup(destination);
  } finally {
    base.close();
  }
};

const verifierLeFichier = (fichier: string) => {
  const base = new SQLite(fichier, { readonly: true, fileMustExist: true });
  try {
    if (base.pragma('quick_check', { simple: true }) !== 'ok') throw new Error(`fichier abîmé (${path.basename(fichier)})`);
  } finally {
    base.close();
  }
};

// ---------------------------------------------------------------------------
// Sauvegarder et restaurer

/** Une seule opération à la fois : la tâche de nuit et la page peuvent se croiser. */
let derniere: Promise<unknown> = Promise.resolve();
const aTourDeRole = <T>(operation: () => Promise<T>): Promise<T> => {
  const suivante = derniere.then(operation, operation);
  derniere = suivante;
  return suivante;
};

/** Enregistre la sauvegarde du jour (elle remplace la précédente du même jour), puis fait la rotation. */
const sauvegarder = async (strapi: Core.Strapi) => {
  await fs.mkdir(dossier(strapi), { recursive: true });
  const jour = jourDe(new Date());
  // Fichier provisoire : une copie interrompue n'abîme pas la sauvegarde déjà présente
  const provisoire = path.join(dossier(strapi), 'en-cours.db');
  await fs.rm(provisoire, { force: true });
  await copier(fichierDeLaBase(strapi), provisoire);
  verifierLeFichier(provisoire);
  await fs.rename(provisoire, fichierDu(strapi, jour));

  const jours = await joursSauvegardes(strapi);
  const { quotidiennes, hebdomadaires } = aGarder(jours);
  const gardees = [...quotidiennes, ...hebdomadaires];
  for (const ancien of jours.filter((j) => !gardees.includes(j))) await fs.rm(fichierDu(strapi, ancien));
  strapi.log.info(`Sauvegarde du ${jour} enregistrée (${gardees.length} conservées).`);
};

/**
 * Remplace la base par une sauvegarde. L'état actuel devient d'abord la sauvegarde du jour,
 * pour pouvoir revenir sur la restauration. Strapi doit ensuite redémarrer : il garde des
 * réglages en mémoire, et le modèle de contenu a pu changer depuis la sauvegarde.
 */
const restaurer = async (strapi: Core.Strapi, jour: string) => {
  // Mise de côté : c'est peut-être la sauvegarde du jour, qui va être remplacée
  const choisie = path.join(dossier(strapi), 'a-restaurer.db');
  await fs.copyFile(fichierDu(strapi, jour), choisie);
  try {
    verifierLeFichier(choisie);
    await sauvegarder(strapi);
    await copier(choisie, fichierDeLaBase(strapi));
  } finally {
    await fs.rm(choisie, { force: true });
  }
  strapi.log.warn(`Base restaurée d'après la sauvegarde du ${jour} : redémarrage.`);
};

/** En développement, Strapi se relance lui-même ; en ligne, l'hébergeur relance un service arrêté. */
const redemarrer = async (strapi: Core.Strapi) => {
  if (strapi.config.get('autoReload')) return strapi.reload();
  await strapi.destroy();
  process.exit(1);
};

// ---------------------------------------------------------------------------
// Branchements

/** Tâche de nuit, et rattrapage au démarrage si Strapi était arrêté cette nuit. À appeler dans bootstrap(). */
export const programmerLesSauvegardes = async (strapi: Core.Strapi) => {
  if (!enSqlite(strapi)) return strapi.log.warn('Sauvegardes : prévues pour SQLite seulement, à confier à l’hébergeur de la base.');

  await strapi.service('admin::permission').actionProvider.registerMany([
    { section: 'settings', category: 'sauvegardes', displayName: 'Sauvegarder et restaurer la base', uid: 'sauvegardes.gerer' },
  ]);

  const tenter = async () => {
    try {
      await aTourDeRole(() => sauvegarder(strapi));
    } catch (erreur) {
      strapi.log.error(`Sauvegarde de la base impossible : ${(erreur as Error).message}`);
    }
  };
  strapi.cron.add({ sauvegardeDeLaBase: { task: tenter, options: { rule: TROIS_HEURES_DU_MATIN, tz: FUSEAU } } });
  if (!(await joursSauvegardes(strapi)).includes(jourDe(new Date()))) await tenter();
};

/** Routes de la page Paramètres > Sauvegardes. À appeler dans register(). */
export const exposerLesSauvegardes = (strapi: Core.Strapi) => {
  if (!enSqlite(strapi)) return;

  const lister = async () => {
    const { quotidiennes, hebdomadaires } = aGarder(await joursSauvegardes(strapi));
    const decrire = async (jour: string, type: 'jour' | 'semaine') => {
      const { mtime, size } = await fs.stat(fichierDu(strapi, jour));
      return { jour, type, date: mtime.toISOString(), octets: size };
    };
    return Promise.all([...quotidiennes.map((j) => decrire(j, 'jour')), ...hebdomadaires.map((j) => decrire(j, 'semaine'))]);
  };

  const config = { policies: [{ name: 'admin::hasPermissions', config: { actions: [DROIT] } }] };
  strapi.server.routes({
    type: 'admin',
    prefix: '/urban-station',
    routes: [
      {
        method: 'GET',
        path: '/sauvegardes',
        handler: async (ctx: any) => {
          ctx.body = { data: await lister() };
        },
        config,
      },
      {
        method: 'POST',
        path: '/sauvegardes',
        handler: async (ctx: any) => {
          await aTourDeRole(() => sauvegarder(strapi));
          ctx.body = { data: await lister() };
        },
        config,
      },
      {
        method: 'POST',
        path: '/sauvegardes/restaurer',
        handler: async (ctx: any) => {
          const { jour } = ctx.request.body ?? {};
          if (!(await joursSauvegardes(strapi)).includes(jour)) return ctx.notFound('Sauvegarde introuvable.');
          await aTourDeRole(() => restaurer(strapi, jour));
          ctx.body = { ok: true };
          // Après l'envoi de la réponse
          setTimeout(() => redemarrer(strapi), 500);
        },
        config,
      },
    ],
  } as any);
};
