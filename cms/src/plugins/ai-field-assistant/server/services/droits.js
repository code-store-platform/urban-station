'use strict';

const { errors } = require('@strapi/utils');

/**
 * Droits : l'assistant n'écrit que dans un champ que l'utilisateur peut modifier, et ne
 * lit que des champs qu'il peut lire, avec les mêmes règles que le Content Manager
 * (rôles, droits par champ, conditions comme « créé par l'utilisateur »).
 */

const LECTURE = 'plugin::content-manager.explorer.read';
const MEDIATHEQUE = 'plugin::upload.read';
const MEDIATHEQUE_MODIFIER = 'plugin::upload.assets.update';

module.exports = ({ strapi }) => {
  const schema = () => strapi.plugin('ai-field-assistant').service('schema');
  const regles = () => strapi.plugin('ai-field-assistant').service('regles');

  /**
   * Chemins sur lesquels portent les droits par champ de Strapi : un champ de contenu lié
   * se contrôle sur la relation, un composant sur chacun de ses champs.
   */
  const cheminsDeDroit = (champ, { ecriture = false } = {}) => {
    // Une zone dynamique est un seul champ pour les droits de Strapi
    if (champ.genre === 'relation' || champ.genre === 'zone') return [champ.racine];
    if (champ.attribut.type === 'component') {
      // En écriture, seuls comptent les champs que le modèle produit
      const chemins = schema().feuilles(champ.attribut.component, champ.chemin, { generesSeulement: ecriture });
      return chemins.length ? chemins : [champ.chemin];
    }
    return [champ.chemin];
  };

  /**
   * Ce qui manque à l'utilisateur pour utiliser la règle (liste vide : tout est permis).
   * entite : version enregistrée du document (pour les conditions), ou null à la création.
   */
  const manques = ({ userAbility, regle, entite }) => {
    const verificateur = strapi.plugin('content-manager').service('permission-checker').create({ userAbility, model: regle.uid });
    const s = schema();
    const absents = [];
    const cible = s.resoudre(regle.uid, regle.champ);
    const peutEcrire = (chemin) => (entite ? verificateur.can.update(entite, chemin) : verificateur.can.create(null, chemin) || verificateur.can.update(null, chemin));
    if (cible?.attribut.type === 'media') {
      // Textes des images : écrits dans la médiathèque (la route de la médiathèque refait le
      // contrôle fichier par fichier), le champ du document n'est que lu.
      const lisible = cheminsDeDroit(cible).every((c) => verificateur.can.read(entite ?? null, c));
      if (!lisible || !userAbility.can(MEDIATHEQUE) || !userAbility.can(MEDIATHEQUE_MODIFIER)) absents.push(`modifier les images de « ${regle.champ} » dans la médiathèque`);
    } else if (!cible || !cheminsDeDroit(cible, { ecriture: true }).every(peutEcrire)) absents.push(`modifier « ${regle.champ} »`);
    const lus = [...regle.sources, ...regles().jetonsDe(regle.instructions).filter((j) => !regles().JETONS_INTEGRES.includes(j))];
    for (const chemin of new Set(lus)) {
      const champ = s.resoudre(regle.uid, chemin);
      const lisible =
        champ &&
        cheminsDeDroit(champ).every((c) => verificateur.can.read(entite ?? null, c)) &&
        (!champ.cibleRelation || userAbility.can(LECTURE, champ.cibleRelation)) &&
        (champ.attribut.type !== 'relation' || userAbility.can(LECTURE, champ.attribut.target)) &&
        // Les médias sont relus dans la médiathèque : il faut y avoir accès
        (champ.attribut.type !== 'media' || userAbility.can(MEDIATHEQUE));
      if (!lisible) absents.push(`lire « ${chemin} »`);
    }
    return absents;
  };

  /** Refuse l'appel si un droit manque. */
  const verifier = (contexte) => {
    const absents = manques(contexte);
    if (absents.length) throw new errors.ForbiddenError(`Droits insuffisants : ${absents.join(', ')}.`, { manques: absents });
  };

  /** Version brouillon enregistrée d'un document, avec son auteur (pour les conditions de droits). */
  const chargerEntite = async (uid, documentId, locale) => {
    const type = strapi.contentTypes[uid];
    // Un type unique s'édite sans documentId : on prend son seul document
    if (!documentId && type?.kind !== 'singleType') return null;
    const where = documentId ? { documentId } : {};
    if (type?.options?.draftAndPublish) where.publishedAt = null;
    if (locale && type?.pluginOptions?.i18n?.localized) where.locale = locale;
    return strapi.db.query(uid).findOne({ where, populate: { createdBy: true } });
  };

  return { manques, verifier, chargerEntite };
};
