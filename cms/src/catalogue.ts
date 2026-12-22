import type { Core } from '@strapi/strapi';
import { enSlug, LIEU } from './outils';
import { ligne, poserLesVues, type Ligne, type Vue } from './vues';

/**
 * Ce qui accompagne le modèle de contenu :
 *
 *  1. Les amorçages : rubriques principales, dispositions, plages horaires et types
 *     d'événement, créés seulement sur une collection vide. Ensuite, tout se gère dans
 *     l'administration : un élément renommé ou supprimé n'est jamais recréé.
 *  2. La mise en page dans l'administration des lieux, services, espaces, offres de
 *     bureaux, témoignages, landings et de leurs sections : ordre des champs des fiches,
 *     colonnes et tri des listes, textes d'aide.
 *
 * Le reste est branché ailleurs : méta-titre automatique (referencement.ts), URL
 * (urls.ts), refus de publier un témoignage sans accord (publication.ts), menu
 * (administration.ts).
 */

const RUBRIQUE = 'api::rubrique.rubrique';
const DISPOSITION = 'api::disposition.disposition';
const PLAGE = 'api::plage.plage';
const TYPE_EVENEMENT = 'api::type-evenement.type-evenement';

/**
 * Le slug donne l'URL de la rubrique (/bureaux-a-paris) et le début de celle de ses
 * articles (/bureaux-a-paris/titre-de-l-article) : voir urls.ts.
 */
const RUBRIQUES_PRINCIPALES = [
  { nom: 'Bureaux', slug: 'bureaux-a-paris' },
  { nom: 'Événements', slug: 'evenements-entreprise-paris' },
  { nom: 'Salles de réunion', slug: 'salle-de-reunion-paris' },
  { nom: 'Hospitality', slug: 'gestion-hospitality-lieux' },
];

const DISPOSITIONS = ['Board', 'Meeting', 'Classe', 'Cocktail', 'Dîner', 'Gradins', 'Idéation', 'Îlots', 'Théâtre', 'U'];

const PLAGES = [
  { nom: 'Matinée', code: 'matinee', heureDebut: '09:00:00.000', heureFin: '12:30:00.000', ordre: 1 },
  { nom: 'Après-midi', code: 'apresMidi', heureDebut: '14:00:00.000', heureFin: '18:00:00.000', ordre: 2 },
  { nom: 'Journée', code: 'journee', heureDebut: '09:00:00.000', heureFin: '18:00:00.000', ordre: 3 },
  { nom: 'Soirée', code: 'soiree', heureDebut: '18:30:00.000', heureFin: '23:00:00.000', ordre: 4 },
];

/** Créés en brouillon : leur page se rédige avant d'être publiée. */
const TYPES_EVENEMENT = [
  'Séminaire',
  'Conférence',
  'Convention',
  'Cocktail et afterwork',
  'Dîner assis',
  'Lancement de produit',
  'Formation',
  'Assemblée générale',
];

/** Crée les entrées d'une collection vide ; ne fait rien si elle contient déjà quelque chose. */
const amorcer = async (strapi: Core.Strapi, uid: string, entrees: Record<string, unknown>[], libelle: string) => {
  const documents = strapi.documents(uid as any);
  if ((await documents.count({})) > 0) return;
  for (const data of entrees) await documents.create({ data } as any);
  strapi.log.info(`Collection vide amorcée : ${entrees.length} ${libelle}.`);
};

/** Le bloc SEO est obligatoire : avec ses options activées, il reprend le nom comme méta-titre. */
const SEO_AUTOMATIQUE = { titreAuto: true, imageAuto: true };

/** À appeler dans bootstrap(), après la pose des patterns d'URL (rubriques et types d'événement ont une URL). */
export const amorcerLeCatalogue = async (strapi: Core.Strapi) => {
  await amorcer(strapi, RUBRIQUE, RUBRIQUES_PRINCIPALES.map((rubrique) => ({ ...rubrique, seo: SEO_AUTOMATIQUE })), 'rubriques principales');
  await amorcer(strapi, DISPOSITION, DISPOSITIONS.map((nom) => ({ nom, slug: enSlug(nom) })), 'dispositions');
  await amorcer(strapi, PLAGE, PLAGES, 'plages horaires');
  await amorcer(strapi, TYPE_EVENEMENT, TYPES_EVENEMENT.map((nom) => ({ nom, slug: enSlug(nom), seo: SEO_AUTOMATIQUE })), "types d'événement (en brouillon)");
};

// ---------------------------------------------------------------------------
// 2. Mise en page dans l'administration

/**
 * Augmenter VERSION_DES_VUES pour réappliquer les vues des types, VERSION_DES_COMPOSANTS
 * pour celles des sections et des éléments : l'une ne touche pas à l'autre.
 */
const VERSION_DES_VUES = 1;
const VERSION_DES_COMPOSANTS = 2;

// Textes communs -------------------------------------------------------------

const AIDES_BOUTON = {
  libelleBouton: 'Texte du bouton, court et explicite : « Voir tous les espaces », « Demander un devis ».',
  lien: 'Une page du site (/bureaux) ou une adresse complète (https://…).',
};
const AIDES_BOUTON_SECONDAIRE = {
  libelleBoutonSecondaire: 'Facultatif : un second bouton, moins mis en avant.',
  lienSecondaire: 'Une page du site (/bureaux) ou une adresse complète (https://…).',
};
const AIDES_PAGE = {
  accroche: 'Une phrase qui donne envie, reprise sur les cartes et en tête de page.',
  description: 'La présentation complète, affichée sur la page.',
  mediaPrincipal: 'Visuel principal, repris sur les cartes et lors des partages. Pensez à son texte alternatif (crayon sur l’image).',
  contenu: 'Les sections de la page, après la présentation, dans l’ordre d’affichage.',
};
const PRIX = 'Hors taxes, en euros.';

/** Liste triée par nom, 20 par page. */
const PAR_NOM = { mainField: 'nom', defaultSortBy: 'nom', defaultSortOrder: 'ASC', pageSize: 20 };

const VUES_DES_TYPES: Record<string, Vue> = {
  [LIEU]: {
    fiche: [
      ligne(['nom', 6], ['slug', 6]),
      ligne(['statut', 6], ['dateOuverture', 6]),
      ligne(['description', 12]),
      ligne(['adresse', 12]),
      ligne(['mediaPrincipal', 6], ['galerie', 6]),
      ligne(['contenu', 12]),
      // « Comment s'y rendre » : voir acces.ts
      ligne(['stations', 12]),
      ligne(['arretsBus', 12]),
      ligne(['stationsVelib', 12]),
      ligne(['parkings', 12]),
      ligne(['services', 6], ['rubriques', 6]),
      ligne(['equipements', 6], ['digifactoryVenueNr', 6]),
      ligne(['seo', 12]),
      ligne(['geo', 12]),
      ligne(['donneesStructurees', 12]),
    ],
    liste: ['id', 'nom', 'statut', 'adresse'],
    aides: {
      statut: '« Ouverture prochaine » fait apparaître la date d’ouverture.',
      dateOuverture: 'Date annoncée tant que le lieu n’est pas ouvert.',
      adresse: "La position et le lien Google Maps sont calculés à l'enregistrement d'après l'adresse.",
      contenu: 'Les sections de la page du lieu, après sa présentation, dans l’ordre d’affichage.',
      stations: 'Stations de métro et RER proches, affichées avec les pictogrammes de leurs lignes.',
      arretsBus: 'Rempli par « Rechercher autour du lieu » (colonne de droite). Chaque ligne reste modifiable.',
      stationsVelib:
        "Rempli par « Rechercher autour du lieu » (colonne de droite). Pour en ajouter une à la main, le numéro de la station suffit : nom, position et lien sont repris des données officielles Vélib' à l'enregistrement.",
      parkings:
        "Remplie par « Rechercher autour du lieu ». Pour un parking absent de la recherche (BePark, Zenpark…), ajoutez une entrée : le nom tel qu'il apparaît dans Google Maps et l'adresse suffisent. Une nouvelle recherche le garde.",
      equipements: 'Équipements communs au lieu ; ceux d’une salle se renseignent dans sa fiche Espace.',
      digifactoryVenueNr: 'Numéro du lieu dans Digifactory (venue nr). Deux lieux ne peuvent pas avoir le même. Vide s’il n’y existe pas.',
    },
  },
  'api::service.service': {
    fiche: [
      ligne(['nom', 6], ['slug', 6]),
      ligne(['icone', 6], ['description', 6]),
      ligne(['categorie', 6], ['photo', 6]),
      ligne(['minimumPersonnes', 4], ['delaiCommandeJours', 4], ['surDevis', 4]),
      ligne(['digifactoryProductNr', 6]),
    ],
    liste: ['icone', 'nom', 'categorie', 'surDevis'],
    aides: {
      categorie: 'Famille du service, pour le ranger avec les autres.',
      photo: 'Photo d’illustration ; l’icône, elle, sert de pictogramme.',
      minimumPersonnes: 'Nombre minimum de personnes pour commander ce service. Vide : pas de minimum.',
      delaiCommandeJours: 'Délai minimum entre la commande et l’événement, en jours.',
      surDevis: 'Coché : pas de prix affiché, le service est chiffré sur demande.',
      digifactoryProductNr: 'Numéro du produit dans Digifactory (product nr). Deux services ne peuvent pas avoir le même.',
    },
  },
  'api::espace.espace': {
    fiche: [
      ligne(['nom', 6], ['slug', 6]),
      ligne(['lieu', 6], ['typeEspace', 6]),
      ligne(['accroche', 12]),
      ligne(['description', 12]),
      ligne(['mediaPrincipal', 6], ['galerie', 6]),
      ligne(['surface', 4], ['capaciteMax', 4], ['prixAPartirDeHT', 4]),
      ligne(['dispositions', 12]),
      ligne(['equipements', 6], ['typesEvenement', 6]),
      ligne(['servicesInclus', 6], ['servicesEnOption', 6]),
      ligne(['reservableEnLigne', 6], ['digifactoryVenueNr', 6]),
      ligne(['contenu', 12]),
      ligne(['seo', 12]),
      ligne(['geo', 12]),
    ],
    liste: ['mediaPrincipal', 'nom', 'lieu', 'typeEspace', 'capaciteMax', 'reservableEnLigne'],
    reglages: PAR_NOM,
    aides: {
      ...AIDES_PAGE,
      slug: 'Fin de l’adresse de la page, après le lieu. L’adresse complète se lit dans le panneau « URL ».',
      lieu: 'Le lieu qui abrite l’espace : il donne le début de l’adresse de la page et complète le méta-titre. Obligatoire pour publier (le lieu doit être publié).',
      surface: 'En m².',
      capaciteMax: 'Nombre maximum de personnes, toutes dispositions confondues.',
      prixAPartirDeHT: `Prix d’appel de la location, « à partir de ». ${PRIX}`,
      dispositions: 'Une ligne par disposition possible (théâtre, U, cocktail…), avec le nombre de personnes accueillies.',
      equipements: 'Équipements de la salle elle-même ; ceux du lieu se renseignent dans sa fiche.',
      typesEvenement: 'Les types d’événement que l’espace accueille bien.',
      servicesInclus: 'Compris dans le prix de la location.',
      servicesEnOption: 'Proposés en supplément.',
      reservableEnLigne: 'Coché : l’espace se réserve en ligne. Sinon, il se réserve sur demande.',
      digifactoryVenueNr: 'Numéro de la salle dans Digifactory (venue nr). Deux espaces ne peuvent pas avoir le même. Vide si elle n’y existe pas.',
    },
  },
  'api::type-evenement.type-evenement': {
    fiche: [
      ligne(['nom', 6], ['slug', 6]),
      ligne(['accroche', 12]),
      ligne(['description', 12]),
      ligne(['icone', 6], ['mediaPrincipal', 6]),
      ligne(['jaugeMin', 6], ['jaugeMax', 6]),
      ligne(['dispositionsConseillees', 6], ['servicesRecommandes', 6]),
      ligne(['contenu', 12]),
      ligne(['seo', 12]),
      ligne(['geo', 12]),
    ],
    liste: ['icone', 'nom', 'jaugeMin', 'jaugeMax'],
    reglages: PAR_NOM,
    aides: {
      ...AIDES_PAGE,
      slug: 'Fin de l’adresse de la page : /reserver-une-salle-organiser-evenement/…',
      icone: 'Pictogramme du type d’événement, de préférence en SVG.',
      jaugeMin: 'Nombre habituel de participants : minimum.',
      jaugeMax: 'Nombre habituel de participants : maximum.',
      dispositionsConseillees: 'Les dispositions de salle adaptées à ce type d’événement.',
      servicesRecommandes: 'Les services à proposer pour ce type d’événement.',
    },
  },
  'api::offre-bureaux.offre-bureaux': {
    fiche: [
      ligne(['nom', 6], ['lieu', 6]),
      ligne(['typeOffre', 6]),
      ligne(['accroche', 12]),
      ligne(['description', 12]),
      ligne(['mediaPrincipal', 6], ['galerie', 6]),
      ligne(['postesMin', 4], ['postesMax', 4], ['surface', 4]),
      ligne(['prixAPartirDeHT', 4], ['prixJusquaHT', 4], ['unitePrix', 4]),
      ligne(['disponibilite', 4], ['disponibleAPartirDu', 4], ['postesDisponibles', 4]),
      ligne(['servicesInclus', 6], ['equipements', 6]),
      ligne(['contenu', 12]),
      ligne(['seo', 12]),
      ligne(['geo', 12]),
    ],
    liste: ['mediaPrincipal', 'nom', 'lieu', 'typeOffre', 'disponibilite', 'prixAPartirDeHT'],
    reglages: PAR_NOM,
    aides: {
      ...AIDES_PAGE,
      nom: 'Donne la fin de l’adresse de la page : /bureaux/louer-un-bureau-<lieu>/<nom>.',
      lieu: 'Le lieu de l’offre : il donne l’adresse de la page et complète le méta-titre. Obligatoire pour publier (le lieu doit être publié).',
      postesMin: 'Taille de l’offre, en postes de travail : minimum.',
      postesMax: 'Taille de l’offre, en postes de travail : maximum.',
      surface: 'En m².',
      prixAPartirDeHT: `Prix d’appel, dans l’unité choisie à droite. ${PRIX}`,
      prixJusquaHT: `Haut de la fourchette. Vide pour un prix unique. ${PRIX}`,
      unitePrix: 'Par poste et par mois, ou pour l’offre entière par mois.',
      disponibilite: '« À partir du » fait apparaître la date de disponibilité.',
      postesDisponibles: 'Postes libres aujourd’hui.',
      servicesInclus: 'Compris dans le prix.',
    },
  },
  'api::temoignage.temoignage': {
    fiche: [
      ligne(['citation', 12]),
      ligne(['auteur', 4], ['fonction', 4], ['entreprise', 4]),
      ligne(['photo', 6], ['logoEntreprise', 6]),
      ligne(['note', 6], ['dateTemoignage', 6]),
      ligne(['rubriques', 6], ['lieu', 6]),
      ligne(['espace', 6], ['typeEvenement', 6]),
      ligne(['accordPublication', 12]),
      ligne(['noteInterne', 12]),
    ],
    liste: ['auteur', 'entreprise', 'note', 'accordPublication', 'dateTemoignage'],
    reglages: { mainField: 'auteur', defaultSortBy: 'createdAt', defaultSortOrder: 'DESC', pageSize: 20 },
    aides: {
      citation: 'Les mots du client, sans guillemets.',
      auteur: 'Prénom et nom de la personne ; à défaut, le nom de l’entreprise.',
      logoEntreprise: 'Logo de l’entreprise, de préférence sur fond transparent.',
      note: 'Note sur 5, si le client en a donné une.',
      dateTemoignage: 'Date à laquelle le client s’est exprimé.',
      rubriques: 'Rubriques, lieu, espace et type d’événement servent à proposer le témoignage sur les bonnes pages.',
      accordPublication:
        'À cocher une fois l’accord du client obtenu : sans lui, le témoignage ne peut pas être publié. Si l’accord est retiré, décochez et dépubliez.',
      noteInterne: 'Visible seulement dans l’administration, jamais publiée : contexte, contact, trace de l’accord…',
    },
  },
  'api::disposition.disposition': {
    fiche: [ligne(['nom', 6], ['slug', 6]), ligne(['icone', 6])],
    liste: ['icone', 'nom', 'slug'],
    reglages: { mainField: 'nom', defaultSortBy: 'nom', defaultSortOrder: 'ASC' },
    aides: { icone: 'Plan schématique de la disposition, de préférence en SVG.' },
  },
  'api::plage.plage': {
    fiche: [ligne(['nom', 6], ['code', 6]), ligne(['heureDebut', 4], ['heureFin', 4], ['ordre', 4])],
    liste: ['ordre', 'nom', 'code', 'heureDebut', 'heureFin'],
    reglages: { mainField: 'nom', defaultSortBy: 'ordre', defaultSortOrder: 'ASC' },
    aides: {
      code: 'Identifiant technique (matinee, apresMidi…), lu par le site et pour les réservations : à ne plus modifier une fois en service.',
      ordre: 'Ordre d’affichage : 1 en premier.',
    },
  },
};

/** Les quatre landings partagent la même fiche. */
const LANDINGS = [
  'api::page-accueil.page-accueil',
  'api::page-reunions-evenements.page-reunions-evenements',
  'api::page-bureaux.page-bureaux',
  'api::page-gestion-de-lieux.page-gestion-de-lieux',
];
for (const uid of LANDINGS) {
  VUES_DES_TYPES[uid] = {
    fiche: [
      ligne(['surtitre', 12]),
      ligne(['titre', 12]),
      ligne(['chapo', 12]),
      ligne(['mediaPrincipal', 6], ['video', 6]),
      ligne(['libelleBouton', 6], ['lien', 6]),
      ligne(['libelleBoutonSecondaire', 6], ['lienSecondaire', 6]),
      ligne(['contenu', 12]),
      ligne(['seo', 12]),
      ligne(['geo', 12]),
    ],
    aides: {
      surtitre: 'Petit texte au-dessus du titre.',
      titre: 'Le titre principal de la page.',
      chapo: 'Une ou deux phrases sous le titre.',
      mediaPrincipal: 'Visuel d’en-tête, repris lors des partages. Pensez à son texte alternatif (crayon sur l’image).',
      video: 'Facultatif : vidéo d’en-tête. Le média principal reste utile comme image de partage.',
      ...AIDES_BOUTON,
      ...AIDES_BOUTON_SECONDAIRE,
      contenu: 'Les sections de la page, dans l’ordre d’affichage.',
    },
  };
}

// Sections et éléments -------------------------------------------------------

// Chaque section n'a que les champs utiles à son affichage : selon la section, titre et
// fond, ou ni l'un ni l'autre. Seul le module garde l'en-tête complet (surtitre, chapô).
const EN_TETE = [ligne(['surtitre', 6], ['fond', 6]), ligne(['titre', 12]), ligne(['chapo', 12])];
const TITRE_ET_FOND = ligne(['titre', 8], ['fond', 4]);
const AIDES_EN_TETE = {
  surtitre: 'Facultatif : petit texte au-dessus du titre de la section.',
  chapo: 'Facultatif : une ou deux phrases sous le titre.',
  fond: 'Couleur de fond de la section, parmi celles de la charte.',
};
/** Sans titre, la zone « Contenu » affiche le libellé du bouton à côté du nom de la section (Strapi n'accepte pas l'identifiant). */
const section = (lignes: Ligne[], aides: Record<string, string> = {}, champPrincipal = 'titre'): Vue => ({
  fiche: lignes,
  reglages: { mainField: champPrincipal },
  aides: { ...AIDES_EN_TETE, ...aides },
});
const BOUTON = ligne(['libelleBouton', 6], ['lien', 6]);
const SELECTION = 'Dans l’ordre d’affichage. Seuls les contenus publiés apparaissent sur le site.';
const AIDES_BOUTON_FACULTATIF = {
  ...AIDES_BOUTON,
  libelleBouton: 'Facultatif : bouton sous la sélection, par exemple « Voir tous les espaces ». Il ne s’affiche que si le lien est rempli aussi.',
};

const VUES_DES_COMPOSANTS: Record<string, Vue> = {
  'sections.chiffres-cles': section([TITRE_ET_FOND, ligne(['chiffres', 12])], { chiffres: 'De 2 à 6 chiffres.' }),
  'sections.temoignages': section([TITRE_ET_FOND, ligne(['temoignages', 12])], { temoignages: SELECTION }),
  'sections.selection-espaces': section([ligne(['fond', 4]), ligne(['espaces', 12]), BOUTON], { espaces: SELECTION, ...AIDES_BOUTON_FACULTATIF }, 'libelleBouton'),
  'sections.selection-lieux': section([TITRE_ET_FOND, ligne(['lieux', 12])], { lieux: SELECTION }),
  'sections.cartes': section([TITRE_ET_FOND, ligne(['colonnes', 4]), ligne(['cartes', 12])], {
    colonnes: 'Nombre de cartes par ligne sur grand écran : 2 à 4.',
    cartes: 'De 2 à 8 cartes.',
  }),
  'sections.arguments': section([TITRE_ET_FOND, ligne(['arguments', 12])], { arguments: 'De 2 à 8 arguments.' }),
  'sections.texte-image': section([ligne(['texte', 12]), ligne(['image', 6]), BOUTON], {
    ...AIDES_BOUTON,
    libelleBouton: 'Facultatif : bouton sous le texte. Il ne s’affiche que si le lien est rempli aussi.',
  }, 'libelleBouton'),
  'sections.module': section([...EN_TETE, ligne(['module', 6])], {
    module: 'Le module que le site affiche à cet endroit de la page, sous le titre et le chapô. Il n’y a rien d’autre à régler ici.',
  }),
  'sections.formulaire': section([ligne(['titre', 12]), ligne(['texte', 12])], {
    texte: 'Facultatif : quelques mots à côté du formulaire (délai de réponse, interlocuteur…).',
  }),
  'elements.chiffre': {
    fiche: [ligne(['valeur', 6], ['unite', 6]), ligne(['libelle', 12]), ligne(['source', 12])],
    reglages: { mainField: 'libelle' },
    aides: {
      valeur: 'Le chiffre tel qu’il s’affiche : « 12 », « 4,8 », « +500 ».',
      unite: 'Facultatif : « m² », « % », « salles »…',
      libelle: 'Ce que mesure le chiffre.',
      source: 'Jamais publiée : d’où vient le chiffre, pour pouvoir le justifier et le mettre à jour.',
    },
  },
  'elements.carte': {
    fiche: [ligne(['image', 6]), ligne(['titre', 12]), ligne(['texte', 12]), BOUTON],
    reglages: { mainField: 'titre' },
    aides: { ...AIDES_BOUTON, libelleBouton: 'Facultatif : bouton de la carte.' },
  },
  'elements.argument': {
    fiche: [ligne(['icone', 4], ['titre', 8]), ligne(['texte', 12])],
    reglages: { mainField: 'titre' },
    aides: { icone: 'Pictogramme, de préférence en SVG.' },
  },
  'espace.capacite': {
    fiche: [ligne(['disposition', 6], ['capacite', 6]), ligne(['digifactoryConfigNr', 6])],
    reglages: { mainField: 'capacite' },
    aides: {
      capacite: 'Nombre de personnes dans cette disposition.',
      digifactoryConfigNr: 'Numéro de la configuration dans Digifactory (config nr), si elle y existe.',
    },
  },
};

/** À appeler dans bootstrap(), une fois les configurations de vue créées par Strapi. */
export const installerVuesCatalogue = async (strapi: Core.Strapi) => {
  await poserLesVues(strapi, { cle: 'vues-catalogue', version: VERSION_DES_VUES, vues: VUES_DES_TYPES, titre: 'lieux, services, espaces, offres de bureaux, témoignages et landings' });
  await poserLesVues(strapi, { cle: 'vues-composants', version: VERSION_DES_COMPOSANTS, vues: VUES_DES_COMPOSANTS, titre: 'sections et leurs éléments' });
};
