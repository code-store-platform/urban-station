import type { Core } from '@strapi/strapi';

/**
 * Espaces, offres de bureaux, témoignages et landings : ce qui accompagne le modèle.
 *
 *  1. Les amorçages : dispositions, plages horaires et types d'événement, créés seulement
 *     sur une collection vide (comme les rubriques principales). Ensuite, tout se gère
 *     dans l'administration : un élément renommé ou supprimé n'est jamais recréé.
 *  2. La mise en page dans l'administration : ordre des champs des fiches, colonnes et tri
 *     des listes, textes d'aide, pour les nouveaux types, les sections et les champs ajoutés
 *     aux lieux et aux services.
 *
 * Le reste est branché ailleurs : méta-titre automatique (referencement.ts), URL
 * (urls.ts), refus de publier un témoignage sans accord (publication.ts), menu (index.ts).
 */

const DISPOSITION = 'api::disposition.disposition';
const PLAGE = 'api::plage.plage';
const TYPE_EVENEMENT = 'api::type-evenement.type-evenement';

/** « Dîner assis » → diner-assis : le slug que donnerait la flèche du champ dans l'admin. */
const enSlug = (texte: string) =>
  texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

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
  strapi.log.info(`${entrees.length} ${libelle} créé(e)s.`);
};

/** À appeler dans bootstrap(), après la pose des patterns d'URL (les types d'événement ont une URL). */
export const amorcerLeCatalogue = async (strapi: Core.Strapi) => {
  await amorcer(strapi, DISPOSITION, DISPOSITIONS.map((nom) => ({ nom, slug: enSlug(nom) })), 'dispositions');
  await amorcer(strapi, PLAGE, PLAGES, 'plages horaires');
  // Le bloc SEO est obligatoire : avec ses options activées, il reprend le nom comme méta-titre.
  await amorcer(
    strapi,
    TYPE_EVENEMENT,
    TYPES_EVENEMENT.map((nom) => ({ nom, slug: enSlug(nom), seo: { titreAuto: true, imageAuto: true } })),
    "types d'événement (en brouillon)"
  );
};

// ---------------------------------------------------------------------------
// 2. Mise en page dans l'administration

/**
 * Posée une seule fois par version : ensuite, tout réglage fait dans l'admin
 * (« Configurer la vue ») est conservé. Augmenter VERSION_DES_VUES pour réappliquer celle
 * des types, VERSION_DES_COMPOSANTS pour celle des sections et des éléments : l'une ne
 * touche pas à l'autre.
 */
const VERSION_DES_VUES = 1;
const VERSION_DES_COMPOSANTS = 2;

type Cellule = { name: string; size: number };
type Ligne = Cellule[];
const ligne = (...cellules: [string, number][]): Ligne => cellules.map(([name, size]) => ({ name, size }));

/** Vue d'un nouveau type : la fiche entière, la liste, le tri et les aides. */
type VueDeType = { fiche: Ligne[]; liste?: string[]; reglages?: Record<string, unknown>; aides: Record<string, string> };
/** Champs ajoutés à un type existant : placés après un champ donné, le reste de la fiche inchangé. */
type Ajouts = { insertions: { apres: string; lignes: Ligne[] }[]; liste?: string[]; aides: Record<string, string> };
type VueDeComposant = { fiche: Ligne[]; champPrincipal?: string; aides: Record<string, string> };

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

const VUES_DES_TYPES: Record<string, VueDeType> = {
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
    reglages: { mainField: 'nom', defaultSortBy: 'nom', defaultSortOrder: 'ASC', pageSize: 20 },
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
    reglages: { mainField: 'nom', defaultSortBy: 'nom', defaultSortOrder: 'ASC', pageSize: 20 },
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
    reglages: { mainField: 'nom', defaultSortBy: 'nom', defaultSortOrder: 'ASC', pageSize: 20 },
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

const AJOUTS_AUX_TYPES: Record<string, Ajouts> = {
  'api::lieu.lieu': {
    insertions: [
      { apres: 'slug', lignes: [ligne(['statut', 6], ['dateOuverture', 6])] },
      { apres: 'galerie', lignes: [ligne(['contenu', 12])] },
      { apres: 'services', lignes: [ligne(['equipements', 6], ['digifactoryVenueNr', 6])] },
    ],
    liste: ['id', 'nom', 'statut', 'adresse'],
    aides: {
      statut: '« Ouverture prochaine » fait apparaître la date d’ouverture.',
      dateOuverture: 'Date annoncée tant que le lieu n’est pas ouvert.',
      contenu: 'Les sections de la page du lieu, après sa présentation, dans l’ordre d’affichage.',
      equipements: 'Équipements communs au lieu ; ceux d’une salle se renseignent dans sa fiche Espace.',
      digifactoryVenueNr: 'Numéro du lieu dans Digifactory (venue nr). Deux lieux ne peuvent pas avoir le même. Vide s’il n’y existe pas.',
    },
  },
  'api::service.service': {
    insertions: [
      {
        apres: 'description',
        lignes: [
          ligne(['categorie', 6], ['photo', 6]),
          ligne(['minimumPersonnes', 4], ['delaiCommandeJours', 4], ['surDevis', 4]),
          ligne(['digifactoryProductNr', 6]),
        ],
      },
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
};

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
const section = (lignes: Ligne[], aides: Record<string, string> = {}, champPrincipal = 'titre'): VueDeComposant => ({
  fiche: lignes,
  champPrincipal,
  aides: { ...AIDES_EN_TETE, ...aides },
});
const BOUTON = ligne(['libelleBouton', 6], ['lien', 6]);
const SELECTION = 'Dans l’ordre d’affichage. Seuls les contenus publiés apparaissent sur le site.';
const AIDES_BOUTON_FACULTATIF = {
  ...AIDES_BOUTON,
  libelleBouton: 'Facultatif : bouton sous la sélection, par exemple « Voir tous les espaces ». Il ne s’affiche que si le lien est rempli aussi.',
};

const VUES_DES_COMPOSANTS: Record<string, VueDeComposant> = {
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
    champPrincipal: 'libelle',
    aides: {
      valeur: 'Le chiffre tel qu’il s’affiche : « 12 », « 4,8 », « +500 ».',
      unite: 'Facultatif : « m² », « % », « salles »…',
      libelle: 'Ce que mesure le chiffre.',
      source: 'Jamais publiée : d’où vient le chiffre, pour pouvoir le justifier et le mettre à jour.',
    },
  },
  'elements.carte': {
    fiche: [ligne(['image', 6]), ligne(['titre', 12]), ligne(['texte', 12]), BOUTON],
    champPrincipal: 'titre',
    aides: { ...AIDES_BOUTON, libelleBouton: 'Facultatif : bouton de la carte.' },
  },
  'elements.argument': {
    fiche: [ligne(['icone', 4], ['titre', 8]), ligne(['texte', 12])],
    champPrincipal: 'titre',
    aides: { icone: 'Pictogramme, de préférence en SVG.' },
  },
  'espace.capacite': {
    fiche: [ligne(['disposition', 6], ['capacite', 6]), ligne(['digifactoryConfigNr', 6])],
    champPrincipal: 'capacite',
    aides: {
      capacite: 'Nombre de personnes dans cette disposition.',
      digifactoryConfigNr: 'Numéro de la configuration dans Digifactory (config nr), si elle y existe.',
    },
  },
};

/** Garde les cellules dont le champ existe, puis ajoute à la fin les champs que la vue ne place pas. */
const disposer = (actuelle: Ligne[], voulue: Ligne[], metadatas: Record<string, unknown>) => {
  const places = new Set(voulue.flat().map((cellule) => cellule.name));
  const autres = actuelle.map((l) => l.filter((cellule) => !places.has(cellule.name))).filter((l) => l.length > 0);
  return [...voulue.map((l) => l.filter((cellule) => metadatas[cellule.name])).filter((l) => l.length > 0), ...autres];
};

/** Place des champs ajoutés après un champ existant ; le reste de la fiche ne bouge pas. */
const inserer = (actuelle: Ligne[], insertions: Ajouts['insertions'], metadatas: Record<string, unknown>) => {
  const deplaces = new Set(insertions.flatMap(({ lignes }) => lignes.flat().map((cellule) => cellule.name)));
  let lignes = actuelle.map((l) => l.filter((cellule) => !deplaces.has(cellule.name))).filter((l) => l.length > 0);
  for (const { apres, lignes: nouvelles } of insertions) {
    const ajout = nouvelles.map((l) => l.filter((cellule) => metadatas[cellule.name])).filter((l) => l.length > 0);
    const rang = lignes.findIndex((l) => l.some((cellule) => cellule.name === apres));
    lignes = rang < 0 ? [...lignes, ...ajout] : [...lignes.slice(0, rang + 1), ...ajout, ...lignes.slice(rang + 1)];
  }
  return lignes;
};

const poserLesAides = (metadatas: Record<string, any>, aides: Record<string, string>) => {
  for (const [champ, aide] of Object.entries(aides)) if (metadatas[champ]?.edit) metadatas[champ].edit.description = aide;
};

/** À appeler dans bootstrap(), une fois les configurations de vue créées par Strapi. */
export const installerVuesCatalogue = async (strapi: Core.Strapi) => {
  const reglages = strapi.store({ type: 'core', name: 'urban-station' });
  if ((await reglages.get({ key: 'vues-catalogue' })) !== VERSION_DES_VUES) {
    await installerVuesDesTypes(strapi);
    await reglages.set({ key: 'vues-catalogue', value: VERSION_DES_VUES });
    strapi.log.info('Mise en page des espaces, offres de bureaux, témoignages et landings installée.');
  }
  if ((await reglages.get({ key: 'vues-composants' })) !== VERSION_DES_COMPOSANTS) {
    await installerVuesDesComposants(strapi);
    await reglages.set({ key: 'vues-composants', value: VERSION_DES_COMPOSANTS });
    strapi.log.info('Mise en page des sections et de leurs éléments installée.');
  }
};

const installerVuesDesTypes = async (strapi: Core.Strapi) => {
  const types = strapi.plugin('content-manager').service('content-types');
  for (const [uid, vue] of Object.entries(VUES_DES_TYPES)) {
    const type = types.findContentType(uid);
    if (!type) continue;
    const { settings, metadatas, layouts } = await types.findConfiguration(type);
    poserLesAides(metadatas, vue.aides);
    await types.updateConfiguration(type, {
      settings: { ...settings, ...vue.reglages },
      metadatas,
      layouts: {
        ...layouts,
        edit: disposer(layouts.edit, vue.fiche, metadatas),
        ...(vue.liste ? { list: vue.liste.filter((champ) => champ === 'id' || metadatas[champ]) } : {}),
      },
    });
  }

  for (const [uid, ajouts] of Object.entries(AJOUTS_AUX_TYPES)) {
    const type = types.findContentType(uid);
    if (!type) continue;
    const { settings, metadatas, layouts } = await types.findConfiguration(type);
    poserLesAides(metadatas, ajouts.aides);
    await types.updateConfiguration(type, {
      settings,
      metadatas,
      layouts: {
        ...layouts,
        edit: inserer(layouts.edit, ajouts.insertions, metadatas),
        ...(ajouts.liste ? { list: ajouts.liste.filter((champ) => champ === 'id' || metadatas[champ]) } : {}),
      },
    });
  }
};

const installerVuesDesComposants = async (strapi: Core.Strapi) => {
  const composants = strapi.plugin('content-manager').service('components');
  for (const [uid, vue] of Object.entries(VUES_DES_COMPOSANTS)) {
    const composant = composants.findComponent(uid);
    if (!composant) continue;
    const { settings, metadatas, layouts } = await composants.findConfiguration(composant);
    poserLesAides(metadatas, vue.aides);
    await composants.updateConfiguration(composant, {
      settings: vue.champPrincipal ? { ...settings, mainField: vue.champPrincipal } : settings,
      metadatas,
      layouts: { ...layouts, edit: disposer(layouts.edit, vue.fiche, metadatas) },
    });
  }
};
