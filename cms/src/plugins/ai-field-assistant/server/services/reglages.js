'use strict';

const { errors } = require('@strapi/utils');

/**
 * Réglages des fournisseurs d'IA (Anthropic, OpenAI) : modèles, adresse d'API et clés.
 *
 * Les clés ne quittent jamais le serveur : elles sont chiffrées en base avec le service
 * de chiffrement de Strapi (AES-256-GCM, clé admin.secrets.encryptionKey, c'est-à-dire
 * la variable ENCRYPTION_KEY), et l'admin n'en reçoit que les 4 derniers caractères.
 * À défaut de clé saisie dans les réglages, celle de la configuration du plugin
 * (config/plugins, par exemple env('ANTHROPIC_API_KEY')) est utilisée.
 *
 * Une clé connue du serveur n'est envoyée qu'à l'adresse avec laquelle elle a été saisie :
 * - changer l'adresse d'API (hors adresse officielle) exige de saisir la clé dans la même
 *   requête, à l'enregistrement comme à l'essai ;
 * - la clé de la configuration ne sert qu'avec l'adresse officielle du fournisseur.
 * Sans cela, un accès aux réglages suffirait pour faire envoyer la clé à n'importe quel serveur.
 */

const FOURNISSEURS = {
  anthropic: { nom: 'Anthropic', urlOfficielle: 'https://api.anthropic.com/v1', modeles: ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'], modeleParDefaut: 'claude-sonnet-5-5' },
  openai: { nom: 'OpenAI', urlOfficielle: 'https://api.openai.com/v1', modeles: ['gpt-6.3-astra', 'gpt-5.4-mini'], modeleParDefaut: 'gpt-5.4-mini' },
};

const LIMITES = {
  imagesMax: { libelle: 'Images envoyées au plus par génération', defaut: 4, min: 0, max: 10 },
  delaiSecondes: { libelle: 'Délai maximal par appel au modèle', defaut: 60, min: 10, max: 300 },
  caracteresParSource: { libelle: 'Caractères au plus par champ source', defaut: 20000, min: 1000, max: 200000 },
};

const estFournisseur = (cle) => typeof cle === 'string' && Object.hasOwn(FOURNISSEURS, cle);

/** Contrôles communs aux réglages, aux essais et aux règles. */
const modeleInvalide = (modele) => modele.length > 100 || !/^[\w.:\-/@]+$/.test(modele);
const cleInvalide = (cle) => cle.length > 500 || /\s/.test(cle);

/** Adresse effective : l'adresse saisie sans espaces ni barre finale, sinon l'adresse officielle. */
const adresse = (cle, url) => String(url ?? '').trim().replace(/\/+$/, '') || FOURNISSEURS[cle].urlOfficielle;

/**
 * Adresse et nouvelle clé demandées pour un fournisseur, avec les erreurs par champ.
 * enregistree : adresse actuellement enregistrée.
 */
const controlerAcces = (cle, { urlDeBase, nouvelleCle }, enregistree) => {
  const { nom, urlOfficielle } = FOURNISSEURS[cle];
  const erreurs = {};
  const url = typeof urlDeBase === 'string' ? urlDeBase.trim() : enregistree;
  const saisie = typeof nouvelleCle === 'string' ? nouvelleCle.trim() : '';
  if (url && !/^https?:\/\/\S+$/.test(url)) erreurs.urlDeBase = `${nom} : l'adresse d'API doit commencer par https:// (ou http:// pour un service local).`;
  else if (!saisie && adresse(cle, url) !== adresse(cle, enregistree) && adresse(cle, url) !== urlOfficielle) {
    erreurs.urlDeBase = `${nom} : pour changer l'adresse d'API, saisissez aussi la clé API à utiliser avec cette adresse (la clé déjà connue n'y est jamais envoyée).`;
  }
  if (saisie && cleInvalide(saisie)) erreurs.nouvelleCle = `${nom} : clé API invalide.`;
  return { url, saisie, erreurs };
};

/** Erreurs par champ (« openai.urlDeBase ») réunies en une erreur de validation. */
const refuser = (erreurs) => {
  if (Object.keys(erreurs).length) throw new errors.ValidationError(Object.values(erreurs).join(' '), { erreurs });
};
const prefixer = (cle, erreurs) => Object.fromEntries(Object.entries(erreurs).map(([champ, message]) => [`${cle}.${champ}`, message]));

const valeursParDefaut = () => ({
  fournisseurParDefaut: 'anthropic',
  fournisseurs: Object.fromEntries(
    Object.entries(FOURNISSEURS).map(([cle, f]) => [
      cle,
      { actif: cle === 'anthropic', cle: null, urlDeBase: '', modeles: [...f.modeles], modeleParDefaut: f.modeleParDefaut },
    ])
  ),
  limites: Object.fromEntries(Object.entries(LIMITES).map(([cle, l]) => [cle, l.defaut])),
});

module.exports = ({ strapi }) => {
  const magasin = () => strapi.store({ type: 'plugin', name: 'ai-field-assistant' });
  const chiffrement = () => strapi.service('admin::encryption');

  /** Réglages complets, clés chiffrées comprises : usage interne au serveur uniquement. */
  const lireBruts = async () => {
    const stockes = (await magasin().get({ key: 'reglages' })) ?? {};
    const defaut = valeursParDefaut();
    return {
      fournisseurParDefaut: estFournisseur(stockes.fournisseurParDefaut) ? stockes.fournisseurParDefaut : defaut.fournisseurParDefaut,
      fournisseurs: Object.fromEntries(
        Object.keys(FOURNISSEURS).map((cle) => [cle, { ...defaut.fournisseurs[cle], ...(stockes.fournisseurs?.[cle] ?? {}) }])
      ),
      limites: { ...defaut.limites, ...(stockes.limites ?? {}) },
    };
  };

  /** Clé de la configuration du plugin, réservée à l'adresse officielle du fournisseur. */
  const cleDeLaConfiguration = (cle, url) => {
    if (adresse(cle, url) !== FOURNISSEURS[cle].urlOfficielle) return null;
    const valeur = strapi.config.get(`plugin::ai-field-assistant.providers.${cle}.apiKey`);
    return typeof valeur === 'string' && valeur.trim() ? valeur.trim() : null;
  };

  const dechiffrer = (valeur) => {
    if (!valeur) return null;
    try {
      return chiffrement().decrypt(valeur) || null;
    } catch {
      return null;
    }
  };

  /** Réglages pour l'admin : aucune clé, seulement sa présence et ses 4 derniers caractères. */
  const lirePublics = async () => {
    const reglages = await lireBruts();
    const fournisseurs = {};
    for (const [cle, f] of Object.entries(reglages.fournisseurs)) {
      const enregistree = dechiffrer(f.cle);
      const configuree = cleDeLaConfiguration(cle, f.urlDeBase);
      const active = enregistree ?? configuree;
      const { cle: _cle, ...reste } = f;
      fournisseurs[cle] = {
        ...reste,
        nom: FOURNISSEURS[cle].nom,
        cleEnregistree: Boolean(enregistree),
        cleDeLaConfiguration: Boolean(configuree),
        finDeCle: active ? active.slice(-4) : null,
        cleIllisible: Boolean(f.cle) && !enregistree,
      };
    }
    return { ...reglages, fournisseurs, modelesSuggeres: Object.fromEntries(Object.entries(FOURNISSEURS).map(([c, f]) => [c, f.modeles])) };
  };

  /** Ce dont la page des règles a besoin : fournisseurs et modèles, rien sur les clés ni les adresses. */
  const lireFournisseurs = async () => {
    const reglages = await lireBruts();
    return {
      fournisseurParDefaut: reglages.fournisseurParDefaut,
      fournisseurs: Object.fromEntries(
        Object.entries(reglages.fournisseurs).map(([cle, f]) => [cle, { nom: FOURNISSEURS[cle].nom, modeles: f.modeles, modeleParDefaut: f.modeleParDefaut }])
      ),
    };
  };

  /** Enregistre les réglages envoyés par l'admin, après validation. */
  const enregistrer = async (donnees) => {
    if (!donnees || typeof donnees !== 'object') throw new errors.ValidationError('Réglages invalides.');
    const actuels = await lireBruts();
    const erreurs = {};
    const fournisseurs = {};
    for (const cle of Object.keys(FOURNISSEURS)) {
      const { nom } = FOURNISSEURS[cle];
      const recu = donnees.fournisseurs?.[cle] ?? {};
      const actuel = actuels.fournisseurs[cle];
      const modeles = Array.isArray(recu.modeles) ? [...new Set(recu.modeles.map((m) => String(m).trim()).filter(Boolean))] : actuel.modeles;
      if (modeles.some(modeleInvalide)) erreurs[`${cle}.modeles`] = `${nom} : nom de modèle invalide.`;
      else if (modeles.length > 30) erreurs[`${cle}.modeles`] = `${nom} : 30 modèles au plus.`;
      const acces = controlerAcces(cle, recu, actuel.urlDeBase);
      Object.assign(erreurs, prefixer(cle, acces.erreurs));
      let cleChiffree = recu.supprimerCle === true ? null : actuel.cle;
      if (acces.saisie && !acces.erreurs.nouvelleCle) {
        cleChiffree = chiffrement().encrypt(acces.saisie);
        if (!cleChiffree) erreurs[`${cle}.nouvelleCle`] = "Impossible de chiffrer la clé : la variable ENCRYPTION_KEY n'est pas définie sur le serveur.";
      }
      fournisseurs[cle] = {
        actif: typeof recu.actif === 'boolean' ? recu.actif : actuel.actif,
        cle: cleChiffree,
        urlDeBase: acces.url,
        modeles,
        modeleParDefaut: modeles.includes(recu.modeleParDefaut) ? recu.modeleParDefaut : modeles.includes(actuel.modeleParDefaut) ? actuel.modeleParDefaut : (modeles[0] ?? ''),
      };
    }
    const limites = {};
    for (const [cle, l] of Object.entries(LIMITES)) {
      const valeur = Number(donnees.limites?.[cle] ?? actuels.limites[cle]);
      if (Number.isInteger(valeur) && valeur >= l.min && valeur <= l.max) limites[cle] = valeur;
      else erreurs[`limites.${cle}`] = `${l.libelle} : nombre entier entre ${l.min} et ${l.max}.`;
    }
    refuser(erreurs);
    const fournisseurParDefaut = estFournisseur(donnees.fournisseurParDefaut) ? donnees.fournisseurParDefaut : actuels.fournisseurParDefaut;
    await magasin().set({ key: 'reglages', value: { fournisseurParDefaut, fournisseurs, limites } });
    return lirePublics();
  };

  /**
   * Fournisseur, modèle et clé à utiliser pour une règle. Usage interne : la clé
   * en clair ne doit jamais sortir de ce processus.
   */
  const accesPour = async ({ fournisseur, modele } = {}) => {
    const reglages = await lireBruts();
    const cle = fournisseur || reglages.fournisseurParDefaut;
    if (!estFournisseur(cle)) throw new errors.ApplicationError(`Fournisseur inconnu : ${cle}.`, { code: 'fournisseur-inconnu' });
    const f = reglages.fournisseurs[cle];
    const { nom } = FOURNISSEURS[cle];
    if (!f.actif) throw new errors.ApplicationError(`Le fournisseur ${nom} est désactivé dans les réglages.`, { code: 'fournisseur-desactive' });
    const cleApi = dechiffrer(f.cle) ?? cleDeLaConfiguration(cle, f.urlDeBase);
    if (!cleApi) throw new errors.ApplicationError(`Aucune clé API pour ${nom} : renseignez-la dans les réglages de l'assistant IA.`, { code: 'cle-manquante' });
    const modeleChoisi = modele || f.modeleParDefaut;
    if (!modeleChoisi) throw new errors.ApplicationError(`Aucun modèle choisi pour ${nom}.`, { code: 'modele-manquant' });
    return { fournisseur: cle, nomFournisseur: nom, modele: modeleChoisi, cleApi, urlDeBase: adresse(cle, f.urlDeBase), limites: reglages.limites };
  };

  /**
   * Accès pour un essai depuis la page des réglages, avec les valeurs saisies même si elles
   * ne sont pas encore enregistrées (clé, adresse, modèle). Usage interne, comme accesPour.
   */
  const accesPourEssai = async ({ fournisseur, modele, nouvelleCle, supprimerCle, urlDeBase } = {}) => {
    if (!estFournisseur(fournisseur)) throw new errors.ValidationError(`Fournisseur inconnu : ${fournisseur}.`);
    const reglages = await lireBruts();
    const f = reglages.fournisseurs[fournisseur];
    const { nom } = FOURNISSEURS[fournisseur];
    const acces = controlerAcces(fournisseur, { urlDeBase, nouvelleCle }, f.urlDeBase);
    const modeleChoisi = typeof modele === 'string' && modele.trim() ? modele.trim() : f.modeleParDefaut;
    if (modeleChoisi && modeleInvalide(modeleChoisi)) acces.erreurs.modeleParDefaut = `${nom} : nom de modèle invalide.`;
    refuser(prefixer(fournisseur, acces.erreurs));
    const cleApi = acces.saisie || ((supprimerCle === true ? null : dechiffrer(f.cle)) ?? cleDeLaConfiguration(fournisseur, acces.url));
    if (!cleApi) throw new errors.ApplicationError(`Aucune clé API pour ${nom} : saisissez-la dans le champ « Clé API ».`, { code: 'cle-manquante' });
    return { fournisseur, nomFournisseur: nom, modele: modeleChoisi || null, cleApi, urlDeBase: adresse(fournisseur, acces.url), limites: reglages.limites };
  };

  return { FOURNISSEURS, modeleInvalide, lirePublics, lireFournisseurs, enregistrer, accesPour, accesPourEssai };
};
