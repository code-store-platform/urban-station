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
 */

const FOURNISSEURS = {
  anthropic: { nom: 'Anthropic', modeles: ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'], modeleParDefaut: 'claude-sonnet-5-5' },
  openai: { nom: 'OpenAI', modeles: ['gpt-5', 'gpt-5-mini'], modeleParDefaut: 'gpt-5-mini' },
};

const LIMITES = {
  imagesMax: { defaut: 4, min: 0, max: 10 },
  delaiSecondes: { defaut: 60, min: 10, max: 300 },
  caracteresParSource: { defaut: 20000, min: 1000, max: 200000 },
};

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
      fournisseurParDefaut: FOURNISSEURS[stockes.fournisseurParDefaut] ? stockes.fournisseurParDefaut : defaut.fournisseurParDefaut,
      fournisseurs: Object.fromEntries(
        Object.keys(FOURNISSEURS).map((cle) => [cle, { ...defaut.fournisseurs[cle], ...(stockes.fournisseurs?.[cle] ?? {}) }])
      ),
      limites: { ...defaut.limites, ...(stockes.limites ?? {}) },
    };
  };

  const cleDeLaConfiguration = (fournisseur) => {
    const cle = strapi.config.get(`plugin::ai-field-assistant.providers.${fournisseur}.apiKey`);
    return typeof cle === 'string' && cle.trim() ? cle.trim() : null;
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
      const configuree = cleDeLaConfiguration(cle);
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

  const entier = (valeur, { min, max, defaut }) => {
    const n = Number(valeur);
    return Number.isInteger(n) && n >= min && n <= max ? n : defaut;
  };

  /** Enregistre les réglages envoyés par l'admin, après validation. */
  const enregistrer = async (donnees) => {
    if (!donnees || typeof donnees !== 'object') throw new errors.ValidationError('Réglages invalides.');
    const actuels = await lireBruts();
    const erreurs = [];
    const fournisseurs = {};
    for (const cle of Object.keys(FOURNISSEURS)) {
      const recu = donnees.fournisseurs?.[cle] ?? {};
      const actuel = actuels.fournisseurs[cle];
      const modeles = Array.isArray(recu.modeles) ? [...new Set(recu.modeles.map((m) => String(m).trim()).filter(Boolean))] : actuel.modeles;
      if (modeles.some((m) => m.length > 100 || !/^[\w.:\-/@]+$/.test(m))) erreurs.push(`${FOURNISSEURS[cle].nom} : nom de modèle invalide.`);
      if (modeles.length > 30) erreurs.push(`${FOURNISSEURS[cle].nom} : 30 modèles au plus.`);
      const urlDeBase = typeof recu.urlDeBase === 'string' ? recu.urlDeBase.trim() : actuel.urlDeBase;
      if (urlDeBase && !/^https?:\/\/[^\s]+$/.test(urlDeBase)) erreurs.push(`${FOURNISSEURS[cle].nom} : l'adresse d'API doit commencer par https:// (ou http:// pour un service local).`);
      let cleChiffree = actuel.cle;
      if (recu.supprimerCle === true) cleChiffree = null;
      if (typeof recu.nouvelleCle === 'string' && recu.nouvelleCle.trim()) {
        const nouvelle = recu.nouvelleCle.trim();
        if (nouvelle.length > 500 || /\s/.test(nouvelle)) erreurs.push(`${FOURNISSEURS[cle].nom} : clé API invalide.`);
        else {
          cleChiffree = chiffrement().encrypt(nouvelle);
          if (!cleChiffree) erreurs.push("Impossible de chiffrer la clé : la variable ENCRYPTION_KEY n'est pas définie sur le serveur.");
        }
      }
      fournisseurs[cle] = {
        actif: typeof recu.actif === 'boolean' ? recu.actif : actuel.actif,
        cle: cleChiffree,
        urlDeBase,
        modeles,
        modeleParDefaut: modeles.includes(recu.modeleParDefaut) ? recu.modeleParDefaut : modeles.includes(actuel.modeleParDefaut) ? actuel.modeleParDefaut : (modeles[0] ?? ''),
      };
    }
    if (erreurs.length) throw new errors.ValidationError(erreurs.join(' '), { erreurs });
    const limites = Object.fromEntries(Object.entries(LIMITES).map(([cle, l]) => [cle, entier(donnees.limites?.[cle] ?? actuels.limites[cle], l)]));
    const fournisseurParDefaut = FOURNISSEURS[donnees.fournisseurParDefaut] ? donnees.fournisseurParDefaut : actuels.fournisseurParDefaut;
    await magasin().set({ key: 'reglages', value: { fournisseurParDefaut, fournisseurs, limites } });
    return lirePublics();
  };

  /**
   * Fournisseur, modèle et clé à utiliser pour une règle. Usage interne : la clé
   * en clair ne doit jamais sortir de ce processus.
   */
  const accesPour = async ({ fournisseur, modele } = {}, { verifierActif = true } = {}) => {
    const reglages = await lireBruts();
    const cle = fournisseur || reglages.fournisseurParDefaut;
    const f = reglages.fournisseurs[cle];
    if (!f) throw new errors.ApplicationError(`Fournisseur inconnu : ${cle}.`, { code: 'fournisseur-inconnu' });
    if (verifierActif && !f.actif) throw new errors.ApplicationError(`Le fournisseur ${FOURNISSEURS[cle].nom} est désactivé dans les réglages.`, { code: 'fournisseur-desactive' });
    const cleApi = dechiffrer(f.cle) ?? cleDeLaConfiguration(cle);
    if (!cleApi) throw new errors.ApplicationError(`Aucune clé API pour ${FOURNISSEURS[cle].nom} : renseignez-la dans les réglages de l'assistant IA.`, { code: 'cle-manquante' });
    const modeleChoisi = modele || f.modeleParDefaut;
    if (!modeleChoisi) throw new errors.ApplicationError(`Aucun modèle choisi pour ${FOURNISSEURS[cle].nom}.`, { code: 'modele-manquant' });
    return { fournisseur: cle, nomFournisseur: FOURNISSEURS[cle].nom, modele: modeleChoisi, cleApi, urlDeBase: f.urlDeBase || undefined, limites: reglages.limites };
  };

  /**
   * Accès pour un essai depuis la page des réglages, avec les valeurs saisies même si elles
   * ne sont pas encore enregistrées (clé, adresse, modèle). Usage interne, comme accesPour.
   */
  const accesPourEssai = async ({ fournisseur, modele, nouvelleCle, supprimerCle, urlDeBase } = {}) => {
    const reglages = await lireBruts();
    const f = reglages.fournisseurs[fournisseur];
    if (!f) throw new errors.ValidationError(`Fournisseur inconnu : ${fournisseur}.`);
    const nom = FOURNISSEURS[fournisseur].nom;
    let cleApi;
    if (typeof nouvelleCle === 'string' && nouvelleCle.trim()) {
      cleApi = nouvelleCle.trim();
      if (cleApi.length > 500 || /\s/.test(cleApi)) throw new errors.ValidationError(`${nom} : clé API invalide.`);
    } else cleApi = (supprimerCle === true ? null : dechiffrer(f.cle)) ?? cleDeLaConfiguration(fournisseur);
    if (!cleApi) throw new errors.ApplicationError(`Aucune clé API pour ${nom} : saisissez-la dans le champ « Clé API ».`, { code: 'cle-manquante' });
    const url = typeof urlDeBase === 'string' ? urlDeBase.trim() : f.urlDeBase;
    if (url && !/^https?:\/\/[^\s]+$/.test(url)) throw new errors.ValidationError(`${nom} : l'adresse d'API doit commencer par https:// (ou http:// pour un service local).`);
    const modeleChoisi = typeof modele === 'string' && modele.trim() ? modele.trim() : f.modeleParDefaut;
    if (modeleChoisi && (modeleChoisi.length > 100 || !/^[\w.:\-/@]+$/.test(modeleChoisi))) throw new errors.ValidationError(`${nom} : nom de modèle invalide.`);
    return { fournisseur, nomFournisseur: nom, modele: modeleChoisi || null, cleApi, urlDeBase: url || undefined, limites: reglages.limites };
  };

  return { FOURNISSEURS, lireBruts, lirePublics, enregistrer, accesPour, accesPourEssai };
};
