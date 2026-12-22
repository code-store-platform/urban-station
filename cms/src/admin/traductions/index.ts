import champs from './champs.json';
import strapiFr from './strapi.fr.json';
import webtoolsFr from './webtools.fr.json';

type Dictionnaire = Record<string, string>;

/**
 * Textes de l'interface Strapi que la traduction française officielle ne couvre
 * pas (ou mal). Dans strapi.fr.json ils sont rangés par module ; Strapi attend
 * une clé préfixée par le nom du module, sauf pour le cœur de l'admin.
 */
export const traductionsStrapi: Dictionnaire = Object.fromEntries(
  Object.entries(strapiFr as Record<string, Dictionnaire>).flatMap(([module, textes]) =>
    Object.entries(textes).map(([cle, texte]) => [module === 'admin' ? cle : `${module}.${cle}`, texte])
  )
);

/**
 * Libellés français des champs, à la place des noms techniques (sousTitre,
 * metaTitre…). Pour renommer un champ à l'écran, il suffit de modifier
 * champs.json : rien ne change côté API ni en base.
 */
export const libellesDesChamps: Dictionnaire = {
  // Champs de chaque type de contenu (formulaire et colonnes de liste),
  // complétés par les champs techniques communs (dates, auteur, statut).
  ...Object.fromEntries(
    Object.entries(champs.types as Record<string, Dictionnaire>).flatMap(([uid, libelles]) =>
      Object.entries({ ...champs.systeme, ...libelles }).map(([champ, libelle]) => [
        `content-manager.content-types.${uid}.${champ}`,
        libelle,
      ])
    )
  ),
  // Champs des composants et des blocs de la zone dynamique
  ...Object.fromEntries(
    Object.entries(champs.composants as Record<string, Dictionnaire>).flatMap(([uid, libelles]) =>
      Object.entries(libelles).map(([champ, libelle]) => [`content-manager.components.${uid}.${champ}`, libelle])
    )
  ),
  // Catégories de blocs et types de contenu fournis par Strapi
  ...(champs.divers as Dictionnaire),
  // Valeurs des listes déroulantes (énumérations) : Strapi affiche la traduction dont la
  // clé est la valeur elle-même (« salleDeReunion » → « Salle de réunion »). En base et
  // dans l'API, la valeur reste le code technique.
  ...(champs.valeurs as Dictionnaire),
};

/**
 * Textes du plugin Webtools (gestion des URL), qui n'est livré qu'en anglais,
 * espagnol, néerlandais et turc. Les clés sont celles du plugin, telles quelles.
 */
export const traductionsWebtools: Dictionnaire = webtoolsFr;
