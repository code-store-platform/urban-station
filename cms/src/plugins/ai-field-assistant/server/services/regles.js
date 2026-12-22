'use strict';

const { randomUUID } = require('node:crypto');
const { errors } = require('@strapi/utils');

/**
 * Bibliothèque des règles de génération : pour un type de contenu et un champ cible,
 * les champs sources, les instructions (avec jetons {{champ}}), le format de sortie,
 * la longueur maximale et le modèle à utiliser. Une seule règle par champ.
 *
 * Les règles sont gardées dans le magasin de réglages du plugin : aucun schéma de
 * contenu n'est modifié.
 */

const FORMATS = ['auto', 'text', 'markdown', 'html', 'json'];

/** Jetons toujours disponibles dans les instructions. */
const JETONS_INTEGRES = ['_champ', '_typeDeContenu', '_longueurMax', '_langue'];

const JETON = /\{\{\s*([\w.]+)\s*\}\}/g;

/** Formats autorisés selon le type du champ cible. */
const formatsPour = (type) => {
  switch (type) {
    case 'json':
      return ['auto', 'json'];
    case 'component':
    case 'enumeration':
    case 'media':
      return ['auto'];
    case 'blocks':
      return ['auto', 'markdown'];
    case 'richtext':
      return ['auto', 'markdown', 'html'];
    default:
      return FORMATS;
  }
};

/** Champs cités en jetons dans les instructions (sans les jetons intégrés). */
const jetonsDeChamps = (instructions) => [...new Set([...String(instructions ?? '').matchAll(JETON)].map((m) => m[1]))].filter((j) => !JETONS_INTEGRES.includes(j));

/** Champs que la règle lit : ses sources et ses jetons. Ce sont eux dont la lecture est contrôlée. */
const champsLus = (regle) => [...new Set([...regle.sources, ...jetonsDeChamps(regle.instructions)])];

/** Instructions avec la valeur de chaque jeton ; une valeur vide devient « (vide) ». */
const remplirJetons = (instructions, valeurs) => instructions.replace(JETON, (_, nom) => (String(valeurs[nom] ?? '').trim() ? valeurs[nom] : '(vide)'));

module.exports = ({ strapi }) => {
  const magasin = () => strapi.store({ type: 'plugin', name: 'ai-field-assistant' });
  const schema = () => strapi.plugin('ai-field-assistant').service('schema');
  const reglages = () => strapi.plugin('ai-field-assistant').service('reglages');

  const lister = async () => {
    const regles = await magasin().get({ key: 'regles' });
    return Array.isArray(regles) ? regles : [];
  };

  const trouver = async (id) => (await lister()).find((r) => r.id === id) ?? null;

  /** Règle normalisée, ou erreur de validation détaillée. */
  const valider = async (donnees, existantes, id) => {
    const erreurs = {};
    const s = schema();
    const d = donnees && typeof donnees === 'object' ? donnees : {};
    const uid = typeof d.uid === 'string' ? d.uid : '';
    if (!s.typeDeContenu(uid)) erreurs.uid = 'Type de contenu inconnu.';

    const cible = s.resoudre(uid, d.champ);
    if (!erreurs.uid && !s.estCible(cible)) erreurs.champ = 'Ce champ ne peut pas être rempli par l’assistant.';

    const sources = Array.isArray(d.sources) ? [...new Set(d.sources.filter((x) => typeof x === 'string'))] : [];
    if (sources.length > 20) erreurs.sources = '20 champs sources au plus.';
    const sourcesInvalides = sources.filter((chemin) => !s.estSource(s.resoudre(uid, chemin)));
    if (!erreurs.uid && sourcesInvalides.length) erreurs.sources = `Champs sources inconnus ou non utilisables : ${sourcesInvalides.join(', ')}.`;

    const instructions = typeof d.instructions === 'string' ? d.instructions.trim() : '';
    if (!instructions) erreurs.instructions = 'Les instructions sont obligatoires.';
    else if (instructions.length > 10000) erreurs.instructions = '10 000 caractères au plus.';
    const jetonsInconnus = jetonsDeChamps(instructions).filter((j) => !s.estSource(s.resoudre(uid, j)));
    if (!erreurs.uid && jetonsInconnus.length) erreurs.instructions = `Jetons inconnus : ${jetonsInconnus.map((j) => `{{${j}}}`).join(', ')}.`;

    const format = FORMATS.includes(d.format) ? d.format : 'auto';
    if (cible && !formatsPour(cible.attribut.type).includes(format)) erreurs.format = `Format « ${format} » impossible pour un champ ${cible.attribut.type}.`;

    let longueurMax = null;
    if (d.longueurMax !== null && d.longueurMax !== undefined && d.longueurMax !== '') {
      longueurMax = Number(d.longueurMax);
      if (!Number.isInteger(longueurMax) || longueurMax < 1 || longueurMax > 100000) erreurs.longueurMax = 'Nombre entier entre 1 et 100 000.';
    }

    const fournisseur = d.fournisseur ? String(d.fournisseur) : null;
    if (fournisseur && !Object.hasOwn(reglages().FOURNISSEURS, fournisseur)) erreurs.fournisseur = 'Fournisseur inconnu.';
    const modele = d.modele ? String(d.modele).trim() : null;
    if (modele && reglages().modeleInvalide(modele)) erreurs.modele = 'Nom de modèle invalide.';

    const nom = typeof d.nom === 'string' ? d.nom.trim().slice(0, 120) : '';
    if (!erreurs.champ && existantes.some((r) => r.id !== id && r.uid === uid && r.champ === d.champ)) erreurs.champ = 'Une règle existe déjà pour ce champ.';

    if (Object.keys(erreurs).length) {
      throw new errors.ValidationError(Object.values(erreurs).join(' '), { erreurs });
    }
    return {
      id: id ?? randomUUID(),
      nom,
      active: d.active !== false,
      uid,
      champ: cible.chemin,
      sources: sources.filter((x) => x !== cible.chemin),
      instructions,
      format,
      longueurMax,
      fournisseur,
      modele,
      // Les textes des images s'enregistrent dans la médiathèque, après relecture : jamais en lot
      champsVides: d.champsVides !== false && cible.attribut.type !== 'media',
      misAJourLe: new Date().toISOString(),
    };
  };

  const creer = async (donnees) => {
    const regles = await lister();
    const regle = await valider(donnees, regles);
    await magasin().set({ key: 'regles', value: [...regles, regle] });
    return regle;
  };

  const modifier = async (id, donnees) => {
    const regles = await lister();
    if (!regles.some((r) => r.id === id)) throw new errors.NotFoundError('Règle introuvable.');
    const regle = await valider(donnees, regles, id);
    await magasin().set({ key: 'regles', value: regles.map((r) => (r.id === id ? regle : r)) });
    return regle;
  };

  const supprimer = async (id) => {
    const regles = await lister();
    if (!regles.some((r) => r.id === id)) throw new errors.NotFoundError('Règle introuvable.');
    await magasin().set({ key: 'regles', value: regles.filter((r) => r.id !== id) });
  };

  /** Raison pour laquelle une règle est devenue invalide (champ supprimé du modèle), ou null. */
  const etat = (regle) => {
    const s = schema();
    if (!s.typeDeContenu(regle.uid)) return 'Type de contenu supprimé';
    if (!s.estCible(s.resoudre(regle.uid, regle.champ))) return 'Champ cible supprimé ou modifié';
    const absents = champsLus(regle).filter((chemin) => !s.estSource(s.resoudre(regle.uid, chemin)));
    return absents.length ? `Champs absents : ${absents.join(', ')}` : null;
  };

  return { JETONS_INTEGRES, formatsPour, jetonsDeChamps, champsLus, remplirJetons, lister, trouver, creer, modifier, supprimer, etat };
};
