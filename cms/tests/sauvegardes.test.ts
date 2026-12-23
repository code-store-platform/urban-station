import fs from 'node:fs';
import path from 'node:path';
import { aGarder } from '../src/sauvegardes';
import { DOSSIER_DE_TEST } from './environnement';
import { appeler, arreterStrapi, demarrerStrapi, ouvrirUneSession } from './strapi';

/** Jours consécutifs, du plus récent au plus ancien. 2026-12-20 est un dimanche. */
const joursAvant = (dernier: string, nombre: number) =>
  Array.from({ length: nombre }, (_, i) => new Date(Date.parse(dernier) - i * 86400000).toISOString().slice(0, 10));

describe('rotation des sauvegardes', () => {
  it('ne garde rien quand il n’y a rien', () => {
    expect(aGarder([])).toEqual({ quotidiennes: [], hebdomadaires: [] });
  });

  it.each([1, 6, 7])('garde tout jusqu’à sept sauvegardes (%i)', (nombre) => {
    const jours = joursAvant('2026-12-20', nombre);
    // Ordre d'entrée indifférent
    expect(aGarder([...jours].reverse())).toEqual({ quotidiennes: jours, hebdomadaires: [] });
  });

  it('garde sept jours puis la dernière de chacune des quatre semaines d’avant', () => {
    expect(aGarder(joursAvant('2026-12-20', 60))).toEqual({
      quotidiennes: joursAvant('2026-12-20', 7),
      hebdomadaires: ['2026-12-13', '2026-12-06', '2026-11-29', '2026-11-22'],
    });
  });

  it('ne garde que la plus récente de deux sauvegardes de la même semaine', () => {
    const { hebdomadaires } = aGarder([...joursAvant('2026-12-20', 7), '2026-12-08', '2026-12-10']);
    expect(hebdomadaires).toEqual(['2026-12-10']);
  });

  it('ne reprend pas une semaine déjà couverte par les sept derniers jours', () => {
    // Du mercredi au jeudi précédent : le mercredi 9 est de la même semaine que le jeudi 10
    expect(aGarder(joursAvant('2026-12-16', 8)).hebdomadaires).toEqual([]);
  });
});

describe('routes des sauvegardes', () => {
  const LISTE = '/urban-station/sauvegardes';
  const RESTAURER = `${LISTE}/restaurer`;
  let superAdmin: string;
  let editeur: string;

  beforeAll(async () => {
    await demarrerStrapi();
    superAdmin = await ouvrirUneSession('strapi-super-admin');
    editeur = await ouvrirUneSession('strapi-editor');
  });
  afterAll(arreterStrapi);

  it('liste la sauvegarde du démarrage pour le super administrateur seulement', async () => {
    const { body } = await appeler('get', LISTE, superAdmin).expect(200);
    expect(body.data).toEqual([expect.objectContaining({ jour: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), type: 'jour' })]);
    await appeler('get', LISTE, editeur).expect(403);
    await appeler('get', LISTE).expect(401);
  });

  it('refuse de sauvegarder ou de restaurer à un Éditeur et à un anonyme', async () => {
    for (const route of [LISTE, RESTAURER]) {
      await appeler('post', route, editeur).send({}).expect(403);
      await appeler('post', route).send({}).expect(401);
    }
  });

  // Jamais de restauration réussie ici : elle remplace la base et arrête le processus
  it.each([['../x'], ['../data'], ['2001-01-01'], [42], [['2001-01-01']], [null], [undefined]])('ne restaure pas %j et ne change rien', async (jour) => {
    const fichiers = () => {
      const dossier = path.resolve(DOSSIER_DE_TEST, 'sauvegardes');
      return fs.readdirSync(dossier).map((nom) => [nom, fs.statSync(path.join(dossier, nom)).mtimeMs]);
    };
    const avant = fichiers();
    await appeler('post', RESTAURER, superAdmin).send({ jour }).expect(404);
    expect(fichiers()).toEqual(avant);
    // La session tient toujours : la base n'a pas été remplacée
    await appeler('get', LISTE, superAdmin).expect(200);
  });
});
