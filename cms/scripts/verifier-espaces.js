'use strict';

/**
 * Vérifie le modèle de contenu : lieux, espaces, offres de bureaux, témoignages, landings,
 * dates de publication des articles et droits de la rédaction.
 *
 * Usage, depuis le dossier cms :   npm run verifier
 *
 *  1. Crée un lieu et un espace (dispositions, équipements, services), puis contrôle
 *     l'URL et le méta-titre de l'espace, son suivi du nom du lieu, et le refus de
 *     publier un espace sans lieu. Contrôle aussi une offre de bureaux et un type d'événement.
 *  2. Constate qu'un témoignage sans accord ne se publie pas, puis qu'il se publie avec.
 *  3. Contrôle les champs de chaque section, puis enregistre, publie et relit une landing
 *     portant une section de chaque type et les six blocs existants ; constate qu'une
 *     section « Chiffres clés » d'un seul chiffre ne se publie pas.
 *  4. Contrôle la date de publication des articles publiés par l'API, l'URL d'un lieu
 *     enregistré sans nom, ses données structurées et le suivi de ses stations Vélib'.
 *  5. Constate que le rôle Auteur ne peut modifier que ses contenus, et que les routes
 *     d'administration de Webtools demandent un droit.
 *  6. Simule quatre mois de sauvegardes de la base : 7 jours, puis 4 semaines, 11 au plus.
 *
 * Tout ce qui est créé porte « Essai vérif » dans son nom et est supprimé à la fin, même
 * en cas d'échec ; le script contrôle ensuite qu'il ne reste rien (contenus et URL).
 * Les landings ne sont utilisées que si elles sont encore vides : une landing rédigée
 * n'est jamais touchée. Aucun appel réseau : le géocodage du lieu d'essai est coupé.
 * Code de sortie : 0 si tout est conforme, 1 sinon.
 */

const path = require('node:path');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

// Géocodage et autres appels sortants coupés : le lieu d'essai a déjà sa position.
const fetchOrigine = globalThis.fetch;
const appelsCoupes = [];
globalThis.fetch = async (adresse, ...suite) => {
  const url = new URL(String(adresse?.url ?? adresse));
  if (['localhost', '127.0.0.1'].includes(url.hostname)) return fetchOrigine(adresse, ...suite);
  appelsCoupes.push(url.hostname);
  throw new Error('appel réseau coupé pendant la vérification');
};

const ESSAI = 'Essai vérif';
const T = {
  article: 'api::article.article',
  lieu: 'api::lieu.lieu',
  espace: 'api::espace.espace',
  offre: 'api::offre-bureaux.offre-bureaux',
  typeEvenement: 'api::type-evenement.type-evenement',
  temoignage: 'api::temoignage.temoignage',
  disposition: 'api::disposition.disposition',
  equipement: 'api::equipement.equipement',
  service: 'api::service.service',
  accueil: 'api::page-accueil.page-accueil',
  bureaux: 'api::page-bureaux.page-bureaux',
};
const URL_ALIAS = 'plugin::webtools.url-alias';

let reussis = 0;
const echecs = [];
const verifier = (condition, libelle, detail) => {
  if (condition) {
    reussis += 1;
    console.log(`  ✔ ${libelle}`);
  } else {
    echecs.push(libelle);
    console.log(`  ✘ ${libelle}${detail === undefined ? '' : ` — obtenu : ${JSON.stringify(detail)}`}`);
  }
};
/** Attend un refus ; renvoie le message d'erreur (ou null si l'opération est passée). */
const refus = async (operation) => {
  try {
    await operation();
    return null;
  } catch (erreur) {
    return erreur.message || String(erreur);
  }
};

const paragraphe = (texte) => [{ type: 'paragraph', children: [{ type: 'text', text: texte }] }];

/** Tout ce que le script crée, pour le supprimer à la fin (dans l'ordre inverse). */
const crees = [];
const creer = async (strapi, uid, data, options = {}) => {
  const document = await strapi.documents(uid).create({ data, ...options });
  crees.push([uid, document.documentId]);
  return document;
};
const publier = (strapi, uid, documentId) => strapi.documents(uid).publish({ documentId });

async function urlDe(strapi, uid, documentId) {
  const document = await strapi.documents(uid).findOne({ documentId, populate: { url_alias: true } });
  return document?.url_alias?.[0]?.url_path ?? null;
}
async function metaTitres(strapi, uid, documentId) {
  const lire = (status) => strapi.documents(uid).findOne({ documentId, status, populate: { seo: true } });
  const [brouillon, publie] = await Promise.all([lire('draft'), lire('published')]);
  return { brouillon: brouillon?.seo?.metaTitre ?? null, publie: publie?.seo?.metaTitre ?? null };
}

async function compter(strapi) {
  const comptes = {};
  for (const [nom, uid] of Object.entries(T)) comptes[nom] = await strapi.db.query(uid).count({});
  comptes.url = await strapi.db.query(URL_ALIAS).count({});
  return comptes;
}

// ---------------------------------------------------------------------------
// 1. Lieu, espace, offre de bureaux, type d'événement

async function verifierEspace(strapi, ctx) {
  console.log('\n1. Lieu et espace');
  const equipement = await creer(strapi, T.equipement, { nom: `${ESSAI} équipement` });
  const inclus = await creer(strapi, T.service, { nom: `${ESSAI} service inclus`, slug: 'essai-verif-service-inclus', categorie: 'technique' });
  const option = await creer(strapi, T.service, {
    nom: `${ESSAI} service en option`,
    slug: 'essai-verif-service-en-option',
    categorie: 'restauration',
    minimumPersonnes: 10,
    delaiCommandeJours: 3,
    surDevis: true,
    digifactoryProductNr: 990001,
  });
  const theatre = await creer(strapi, T.disposition, { nom: `${ESSAI} théâtre`, slug: 'essai-verif-theatre' });
  const enU = await creer(strapi, T.disposition, { nom: `${ESSAI} en U`, slug: 'essai-verif-en-u' });

  const lieu = await creer(strapi, T.lieu, {
    nom: `${ESSAI} lieu`,
    slug: 'essai-verif-lieu',
    statut: 'ouvertureProchaine',
    dateOuverture: '2027-03-01',
    adresse: { rue: "1 rue de l'Essai", codePostal: '75012', ville: 'Paris', latitude: 48.84, longitude: 2.37 },
    equipements: [equipement.documentId],
    digifactoryVenueNr: 990001,
    seo: { titreAuto: true, imageAuto: true },
  });
  await publier(strapi, T.lieu, lieu.documentId);
  const lieuRelu = await strapi.documents(T.lieu).findOne({ documentId: lieu.documentId, status: 'published', populate: { equipements: true } });
  verifier(
    lieuRelu?.statut === 'ouvertureProchaine' && lieuRelu?.dateOuverture === '2027-03-01' && lieuRelu?.equipements?.length === 1 && lieuRelu?.digifactoryVenueNr === 990001,
    'lieu publié avec statut, date d’ouverture, équipement et n° Digifactory'
  );

  const espace = await creer(strapi, T.espace, {
    nom: `${ESSAI} salle Seine`,
    slug: 'essai-verif-salle-seine',
    lieu: lieu.documentId,
    typeEspace: 'salleDeReunion',
    capaciteMax: 60,
    surface: 80,
    prixAPartirDeHT: 450.5,
    dispositions: [
      { disposition: theatre.documentId, capacite: 60, digifactoryConfigNr: 11 },
      { disposition: enU.documentId, capacite: 24 },
    ],
    equipements: [equipement.documentId],
    servicesInclus: [inclus.documentId],
    servicesEnOption: [option.documentId],
    digifactoryVenueNr: 990002,
    seo: { titreAuto: true, imageAuto: true },
  });
  ctx.espace = espace;
  await publier(strapi, T.espace, espace.documentId);

  const relu = await strapi.documents(T.espace).findOne({
    documentId: espace.documentId,
    status: 'published',
    populate: { lieu: true, dispositions: { populate: { disposition: true } }, equipements: true, servicesInclus: true, servicesEnOption: true },
  });
  verifier(relu?.lieu?.documentId === lieu.documentId, 'espace publié, rattaché à son lieu');
  verifier(
    relu?.dispositions?.length === 2 &&
      relu.dispositions[0].disposition?.nom === `${ESSAI} théâtre` &&
      relu.dispositions[0].capacite === 60 &&
      relu.dispositions[0].digifactoryConfigNr === 11 &&
      relu.dispositions[1].disposition?.nom === `${ESSAI} en U`,
    'deux capacités par disposition, avec leur disposition',
    relu?.dispositions
  );
  verifier(
    relu?.equipements?.[0]?.documentId === equipement.documentId &&
      relu?.servicesInclus?.[0]?.documentId === inclus.documentId &&
      relu?.servicesEnOption?.[0]?.documentId === option.documentId,
    'équipements, services inclus et services en option'
  );
  verifier(relu?.reservableEnLigne === false, 'réservable en ligne : faux par défaut', relu?.reservableEnLigne);

  const url = await urlDe(strapi, T.espace, espace.documentId);
  verifier(url === '/reserver-une-salle-organiser-evenement/nos-lieux/essai-verif-lieu/essai-verif-salle-seine', 'URL de l’espace', url);
  const titres = await metaTitres(strapi, T.espace, espace.documentId);
  const attendu = `${ESSAI} salle Seine — ${ESSAI} lieu`;
  verifier(titres.brouillon === attendu && titres.publie === attendu, `méta-titre « ${attendu} » (brouillon et publié)`, titres);

  // Le lieu change de nom : le méta-titre de l'espace suit, l'URL figée ne bouge pas.
  await strapi.documents(T.lieu).update({ documentId: lieu.documentId, data: { nom: `${ESSAI} lieu renommé` } });
  await publier(strapi, T.lieu, lieu.documentId);
  const apres = await metaTitres(strapi, T.espace, espace.documentId);
  const renomme = `${ESSAI} salle Seine — ${ESSAI} lieu renommé`;
  verifier(apres.brouillon === renomme && apres.publie === renomme, 'le méta-titre suit le lieu renommé', apres);
  await strapi.documents(T.espace).update({ documentId: espace.documentId, data: { slug: 'essai-verif-salle-seine-bis' } });
  verifier((await urlDe(strapi, T.espace, espace.documentId)) === url, 'l’URL de l’espace reste figée quand son slug change');

  // Espace enregistré avant d'avoir choisi son lieu : pas publiable, et son URL n'est pas figée tant qu'il manque le lieu.
  const sansLieu = await creer(strapi, T.espace, { nom: `${ESSAI} auditorium`, slug: 'essai-verif-auditorium', typeEspace: 'auditorium', capaciteMax: 10, seo: {} });
  const message = await refus(() => publier(strapi, T.espace, sansLieu.documentId));
  verifier(message !== null, 'un espace sans lieu ne se publie pas', message);
  const provisoire = await urlDe(strapi, T.espace, sansLieu.documentId);
  verifier(provisoire !== null && provisoire.includes('[lieu.slug]'), 'sans lieu, l’URL reste provisoire (non figée)', provisoire);
  await strapi.documents(T.espace).update({ documentId: sansLieu.documentId, data: { lieu: lieu.documentId } });
  const complete = await urlDe(strapi, T.espace, sansLieu.documentId);
  verifier(complete === '/reserver-une-salle-organiser-evenement/nos-lieux/essai-verif-lieu/essai-verif-auditorium', 'lieu choisi après coup : l’URL se complète à l’enregistrement suivant', complete);
  await strapi.documents(T.espace).update({ documentId: sansLieu.documentId, data: { slug: 'essai-verif-auditorium-bis' } });
  verifier((await urlDe(strapi, T.espace, sansLieu.documentId)) === complete, 'puis elle est figée comme les autres');

  // Strapi ne contrôle l'unicité qu'à la publication : deux brouillons peuvent porter le même numéro.
  const doublon = await creer(strapi, T.espace, { nom: `${ESSAI} doublon`, slug: 'essai-verif-doublon', lieu: lieu.documentId, typeEspace: 'auditorium', capaciteMax: 10, digifactoryVenueNr: 990002, seo: {} });
  const refusDoublon = await refus(() => publier(strapi, T.espace, doublon.documentId));
  verifier(refusDoublon !== null, 'deux espaces publiés ne peuvent pas avoir le même n° Digifactory', refusDoublon);

  console.log('\n   Offre de bureaux et type d’événement');
  const offre = await creer(strapi, T.offre, {
    nom: `${ESSAI} open space`,
    lieu: lieu.documentId,
    typeOffre: 'coworking',
    postesMin: 1,
    postesMax: 12,
    prixAPartirDeHT: 290,
    disponibilite: 'aPartirDu',
    disponibleAPartirDu: '2027-01-15',
    servicesInclus: [inclus.documentId],
    equipements: [equipement.documentId],
    seo: { titreAuto: true, imageAuto: true },
  });
  ctx.offre = offre;
  await publier(strapi, T.offre, offre.documentId);
  const urlOffre = await urlDe(strapi, T.offre, offre.documentId);
  // Le slug du lieu n'a pas suivi son changement de nom : c'est lui qui donne l'URL.
  verifier(urlOffre === '/bureaux/louer-un-bureau-essai-verif-lieu/essai-verif-open-space', 'URL de l’offre de bureaux', urlOffre);
  const titresOffre = await metaTitres(strapi, T.offre, offre.documentId);
  verifier(titresOffre.publie === `${ESSAI} open space — ${ESSAI} lieu renommé`, 'méta-titre de l’offre de bureaux', titresOffre);
  const offreRelue = await strapi.documents(T.offre).findOne({ documentId: offre.documentId, status: 'published' });
  verifier(offreRelue?.unitePrix === 'parPosteParMois', 'unité de prix par défaut : par poste et par mois', offreRelue?.unitePrix);

  const typeEvenement = await creer(strapi, T.typeEvenement, {
    nom: `${ESSAI} séminaire`,
    slug: 'essai-verif-seminaire',
    jaugeMin: 10,
    jaugeMax: 200,
    dispositionsConseillees: [theatre.documentId],
    servicesRecommandes: [option.documentId],
    seo: { titreAuto: true, imageAuto: true },
  });
  ctx.typeEvenement = typeEvenement;
  await publier(strapi, T.typeEvenement, typeEvenement.documentId);
  const urlType = await urlDe(strapi, T.typeEvenement, typeEvenement.documentId);
  verifier(urlType === '/reserver-une-salle-organiser-evenement/essai-verif-seminaire', 'URL du type d’événement', urlType);
  ctx.lieu = lieu;
}

// ---------------------------------------------------------------------------
// 2. Témoignage

async function verifierTemoignage(strapi, ctx) {
  console.log('\n2. Témoignage');
  const temoignage = await creer(strapi, T.temoignage, {
    citation: 'Une équipe aux petits soins.',
    auteur: `${ESSAI} Camille`,
    entreprise: 'Société d’essai',
    note: 5,
    lieu: ctx.lieu.documentId,
    espace: ctx.espace.documentId,
    noteInterne: 'Accord reçu par courriel.',
  });
  verifier(temoignage.accordPublication === false, 'accord de publication : faux par défaut', temoignage.accordPublication);

  const sansAccord = await refus(() => publier(strapi, T.temoignage, temoignage.documentId));
  verifier(sansAccord !== null && /accord/i.test(sansAccord), 'sans accord, la publication est refusée avec un message en français', sansAccord);
  if (sansAccord) console.log(`     message : « ${sansAccord} »`);
  verifier(!(await strapi.documents(T.temoignage).findOne({ documentId: temoignage.documentId, status: 'published' })), 'aucune version publiée');

  const parApi = await refus(() => creer(strapi, T.temoignage, { citation: 'Bien.', auteur: `${ESSAI} Dominique` }, { status: 'published' }));
  verifier(parApi !== null, 'création directement publiée sans accord : refusée aussi', parApi);

  const note = await refus(() => creer(strapi, T.temoignage, { citation: 'Bien.', auteur: `${ESSAI} Lou`, note: 6 }));
  verifier(note !== null, 'une note de 6 sur 5 est refusée', note);

  await strapi.documents(T.temoignage).update({ documentId: temoignage.documentId, data: { accordPublication: true } });
  const avecAccord = await refus(() => publier(strapi, T.temoignage, temoignage.documentId));
  verifier(avecAccord === null, 'avec l’accord, le témoignage se publie', avecAccord);
  const publie = await strapi.documents(T.temoignage).findOne({ documentId: temoignage.documentId, status: 'published' });
  verifier(publie?.accordPublication === true, 'version publiée présente, accord coché');

  const schema = strapi.getModel(T.temoignage);
  const public_ = await strapi.contentAPI.sanitize.output(publie, schema, { auth: undefined });
  verifier(public_ && !('noteInterne' in public_) && public_.citation, 'la note interne n’apparaît pas dans l’API publique', public_ && Object.keys(public_));
  ctx.temoignage = temoignage;
}

// ---------------------------------------------------------------------------
// 3. Landing

/** Les champs de chaque section, dans l'ordre du schéma. */
const CHAMPS_DES_SECTIONS = {
  'sections.chiffres-cles': ['titre', 'fond', 'chiffres'],
  'sections.temoignages': ['titre', 'fond', 'temoignages'],
  'sections.selection-espaces': ['fond', 'espaces', 'libelleBouton', 'lien'],
  'sections.selection-lieux': ['titre', 'fond', 'lieux'],
  'sections.cartes': ['titre', 'fond', 'colonnes', 'cartes'],
  'sections.arguments': ['titre', 'fond', 'arguments'],
  'sections.texte-image': ['texte', 'image', 'libelleBouton', 'lien'],
  'sections.module': ['surtitre', 'titre', 'chapo', 'fond', 'module'],
  'sections.formulaire': ['titre', 'texte'],
};
const SECTIONS = Object.keys(CHAMPS_DES_SECTIONS);
const SECTIONS_SUPPRIMEES = ['sections.selection-offres-bureaux', 'sections.selection-types-evenement', 'sections.bandeau'];
const TYPES_A_CONTENU = [T.lieu, T.espace, T.offre, T.typeEvenement, T.accueil, T.bureaux, 'api::page-reunions-evenements.page-reunions-evenements', 'api::page-gestion-de-lieux.page-gestion-de-lieux'];
const BLOCS = ['blocs.texte-riche', 'blocs.image', 'blocs.galerie', 'blocs.citation', 'blocs.video', 'blocs.appel-a-l-action'];

/** Ce qu'il faut charger pour relire chaque composant de la zone, éléments compris. */
const POPULATE_CONTENU = {
  on: {
    'sections.chiffres-cles': { populate: { chiffres: true } },
    'sections.temoignages': { populate: { temoignages: true } },
    'sections.selection-espaces': { populate: { espaces: true } },
    'sections.selection-lieux': { populate: { lieux: true } },
    'sections.cartes': { populate: { cartes: { populate: { image: true } } } },
    'sections.arguments': { populate: { arguments: { populate: { icone: true } } } },
    'sections.texte-image': { populate: { image: true } },
    'sections.module': { populate: '*' },
    'sections.formulaire': { populate: '*' },
    'blocs.texte-riche': { populate: '*' },
    'blocs.image': { populate: { image: true } },
    'blocs.galerie': { populate: { medias: true } },
    'blocs.citation': { populate: '*' },
    'blocs.video': { populate: '*' },
    'blocs.appel-a-l-action': { populate: '*' },
  },
};

async function verifierLanding(strapi, ctx) {
  console.log('\n3. Sections et landing (page d’accueil)');
  for (const [uid, champs] of Object.entries(CHAMPS_DES_SECTIONS)) {
    const presents = Object.keys(strapi.components[uid]?.attributes ?? {});
    verifier(JSON.stringify(presents) === JSON.stringify(champs), `${uid} : ${champs.join(', ')}`, presents);
  }
  verifier(SECTIONS_SUPPRIMEES.every((uid) => !strapi.components[uid]), 'sélection d’offres de bureaux, sélection de types d’événement et bandeau supprimés');
  const zones = TYPES_A_CONTENU.map((uid) => strapi.getModel(uid).attributes.contenu.components);
  verifier(
    zones.every((liste) => JSON.stringify(liste) === JSON.stringify([...SECTIONS, ...BLOCS])),
    `zone « Contenu » des ${TYPES_A_CONTENU.length} types : les ${SECTIONS.length} sections puis les 6 blocs`,
    zones.map((liste) => liste.length)
  );
  const image = await strapi.db
    .query('plugin::upload.file')
    .findOne({ where: { mime: { $in: ['image/jpeg', 'image/png', 'image/webp'] } }, select: ['id'] });
  if (!image) {
    verifier(false, 'une image de la médiathèque est nécessaire pour les blocs Image et Galerie');
    return;
  }
  if (await strapi.db.query(T.accueil).count({})) {
    console.log('  – la page d’accueil existe déjà : elle n’est pas touchée, contrôles de la landing sautés.');
    return;
  }

  const contenu = [
    { __component: 'sections.chiffres-cles', titre: 'Chiffres', fond: 'gris', chiffres: [{ valeur: '12', unite: 'lieux', libelle: 'à Paris', source: 'Interne 2026' }, { valeur: '4,8', unite: '/5', libelle: 'satisfaction' }] },
    { __component: 'sections.temoignages', titre: 'Ils en parlent', fond: 'sombre', temoignages: [ctx.temoignage.documentId] },
    { __component: 'sections.selection-espaces', fond: 'accent', espaces: [ctx.espace.documentId], libelleBouton: 'Voir tout', lien: '/reserver-une-salle-organiser-evenement' },
    { __component: 'sections.selection-lieux', titre: 'Nos lieux', fond: 'clair', lieux: [ctx.lieu.documentId] },
    { __component: 'sections.cartes', titre: 'Cartes', fond: 'gris', colonnes: 2, cartes: [{ titre: 'Un', image: image.id, libelleBouton: 'Lire', lien: '/un' }, { titre: 'Deux', texte: 'Texte' }] },
    { __component: 'sections.arguments', titre: 'Pourquoi nous', fond: 'clair', arguments: [{ titre: 'Simple', icone: image.id }, { titre: 'Rapide', texte: 'En 24 h.' }] },
    { __component: 'sections.texte-image', texte: paragraphe('Un texte.'), image: image.id },
    { __component: 'sections.module', surtitre: 'Réservation', titre: 'Réserver', chapo: 'En quelques clics.', fond: 'gris', module: 'moteurReservation' },
    { __component: 'sections.formulaire', titre: 'Devis', texte: 'Réponse sous 24 h.' },
    { __component: 'blocs.texte-riche', texte: paragraphe('Bloc texte.') },
    { __component: 'blocs.image', image: image.id, legende: 'Légende' },
    { __component: 'blocs.galerie', medias: [image.id], legende: 'Galerie' },
    { __component: 'blocs.citation', texte: 'Une citation.', auteur: 'Quelqu’un' },
    { __component: 'blocs.video', url: 'https://www.youtube.com/watch?v=essai' },
    { __component: 'blocs.appel-a-l-action', titre: 'Appel', libelleBouton: 'Go', lien: '/go' },
  ];
  const accueil = await creer(strapi, T.accueil, { titre: `${ESSAI} accueil`, surtitre: 'Bienvenue', mediaPrincipal: image.id, libelleBouton: 'Réserver', lien: '/reserver', contenu, seo: { titreAuto: true, imageAuto: true } });
  const publication = await refus(() => publier(strapi, T.accueil, accueil.documentId));
  verifier(publication === null, 'landing enregistrée puis publiée', publication);

  const relue = await strapi.documents(T.accueil).findOne({ documentId: accueil.documentId, status: 'published', populate: { contenu: POPULATE_CONTENU, seo: { populate: { imagePartage: true } } } });
  const composants = (relue?.contenu ?? []).map((c) => c.__component);
  verifier(JSON.stringify(composants) === JSON.stringify([...SECTIONS, ...BLOCS]), `${SECTIONS.length + BLOCS.length} composants relus, dans l’ordre (${SECTIONS.length} sections, 6 blocs)`, composants);
  const par = Object.fromEntries((relue?.contenu ?? []).map((c) => [c.__component, c]));
  verifier(par['sections.chiffres-cles']?.chiffres?.length === 2 && par['sections.chiffres-cles'].fond === 'gris', 'chiffres clés : 2 chiffres et le fond');
  verifier(par['sections.temoignages']?.temoignages?.[0]?.documentId === ctx.temoignage.documentId && par['sections.temoignages'].fond === 'sombre', 'section témoignages : le témoignage publié et le fond');
  verifier(par['sections.selection-espaces']?.espaces?.[0]?.documentId === ctx.espace.documentId && par['sections.selection-espaces'].lien === '/reserver-une-salle-organiser-evenement', 'sélection d’espaces : l’espace publié et le bouton');
  verifier(par['sections.selection-lieux']?.lieux?.[0]?.documentId === ctx.lieu.documentId && par['sections.selection-lieux'].titre === 'Nos lieux', 'sélection de lieux : le titre et le lieu publié');
  verifier(par['sections.cartes']?.cartes?.length === 2 && par['sections.cartes'].cartes[0].image?.id === image.id && par['sections.cartes'].colonnes === 2, 'cartes : 2 cartes, image et colonnes');
  verifier(par['sections.arguments']?.arguments?.length === 2 && par['sections.arguments'].titre === 'Pourquoi nous', 'arguments : le titre et 2 arguments');
  verifier(par['sections.texte-image']?.image?.id === image.id && par['sections.texte-image'].libelleBouton == null, 'texte et image : l’image, sans bouton (facultatif)');
  verifier(par['sections.module']?.module === 'moteurReservation', 'module : moteur de réservation');
  verifier(par['sections.formulaire']?.titre === 'Devis' && par['sections.formulaire'].texte === 'Réponse sous 24 h.', 'formulaire : titre et texte');
  verifier(par['blocs.image']?.image?.id === image.id && par['blocs.galerie']?.medias?.length === 1, 'blocs image et galerie : leurs médias');
  verifier(relue?.seo?.metaTitre === `${ESSAI} accueil` && relue?.seo?.imagePartage?.id === image.id, 'SEO de la landing : méta-titre et image de partage automatiques', relue?.seo);

  const schema = strapi.getModel(T.accueil);
  const public_ = await strapi.contentAPI.sanitize.output(relue, schema, { auth: undefined });
  const chiffrePublic = public_?.contenu?.find((c) => c.__component === 'sections.chiffres-cles')?.chiffres?.[0];
  verifier(chiffrePublic && !('source' in chiffrePublic) && chiffrePublic.valeur === '12', 'la source d’un chiffre n’apparaît pas dans l’API publique', chiffrePublic);

  // « 2 à 6 chiffres » : une section d'un seul chiffre ne se publie pas (sur la page Bureaux, si elle est vide).
  if (await strapi.db.query(T.bureaux).count({})) {
    console.log('  – la page Bureaux existe déjà : contrôle du minimum de chiffres sauté.');
  } else {
    const bureaux = await creer(strapi, T.bureaux, {
      titre: `${ESSAI} bureaux`,
      contenu: [{ __component: 'sections.chiffres-cles', titre: 'Un seul', chiffres: [{ valeur: '1', libelle: 'seul' }] }],
      seo: {},
    });
    const minimum = await refus(() => publier(strapi, T.bureaux, bureaux.documentId));
    verifier(minimum !== null, 'une section « Chiffres clés » d’un seul chiffre ne se publie pas', minimum);
  }
}

// ---------------------------------------------------------------------------
// 4. Articles et lieux : valeurs calculées à l'enregistrement

async function verifierValeursCalculees(strapi) {
  console.log('\n4. Articles et lieux');
  const aujourdHui = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const article = await creer(strapi, T.article, { titre: `${ESSAI} article`, slug: 'essai-verif-article', seo: { titreAuto: true, imageAuto: true } });
  const modifier = (data) => strapi.documents(T.article).update({ documentId: article.documentId, status: 'published', data });
  const dates = async () => {
    const versions = await strapi.db.query(T.article).findMany({ where: { documentId: article.documentId }, select: ['datePublication'] });
    return versions.map((version) => version.datePublication);
  };
  await modifier({ sousTitre: 'Un' });
  const premieres = await dates();
  verifier(premieres.length === 2 && premieres.every((date) => date === aujourdHui), 'article modifié et publié d’un coup (API) : daté du jour', premieres);
  await modifier({ datePublication: '2024-05-06' });
  await modifier({ sousTitre: 'Deux' });
  const suivantes = await dates();
  verifier(suivantes.length === 2 && suivantes.every((date) => date === '2024-05-06'), 'une date déjà posée ne change plus', suivantes);

  const equipement = await creer(strapi, T.equipement, { nom: `${ESSAI} vidéoprojecteur` });
  const station = (numero) => ({ numero, nom: `${ESSAI} station ${numero}`, latitude: 48.84, longitude: 2.37 });
  const velib = () => appelsCoupes.filter((hote) => hote.includes('velib')).length;
  const avant = velib();
  const lieu = await creer(strapi, T.lieu, {
    adresse: { rue: "2 rue de l'Essai", codePostal: '75012', ville: 'Paris', latitude: 48.84, longitude: 2.37 },
    equipements: [equipement.documentId],
    stationsVelib: ['99001', '99002', '99003'].map(station),
    seo: { titreAuto: true, imageAuto: true },
  });
  verifier(velib() - avant === 1, 'données Vélib’ en panne : un seul essai pour trois stations', velib() - avant);
  const enregistre = await strapi.documents(T.lieu).findOne({ documentId: lieu.documentId, populate: { stationsVelib: true } });
  const appels = appelsCoupes.length;
  await strapi.documents(T.lieu).update({ documentId: lieu.documentId, data: { stationsVelib: enregistre.stationsVelib } });
  verifier(appelsCoupes.length === appels, 'stations Vélib’ inchangées : aucun appel extérieur', appelsCoupes.slice(appels));

  const sansNom = await urlDe(strapi, T.lieu, lieu.documentId);
  await strapi.documents(T.lieu).update({ documentId: lieu.documentId, data: { nom: `${ESSAI} halle`, slug: 'lieu-9' } });
  const slugProvisoire = await urlDe(strapi, T.lieu, lieu.documentId);
  await strapi.documents(T.lieu).update({ documentId: lieu.documentId, data: { slug: 'essai-verif-halle' } });
  const complete = await urlDe(strapi, T.lieu, lieu.documentId);
  verifier(sansNom?.startsWith('/lieux/null') && slugProvisoire?.startsWith('/lieux/lieu-9') && complete === '/lieux/essai-verif-halle', 'lieu enregistré sans nom : son URL se corrige quand son slug est renseigné', [sansNom, slugProvisoire, complete]);
  await strapi.documents(T.lieu).update({ documentId: lieu.documentId, data: { slug: 'essai-verif-halle-bis' } });
  verifier((await urlDe(strapi, T.lieu, lieu.documentId)) === complete, 'puis elle est figée');

  const relu = await strapi.db.query(T.lieu).findOne({ where: { documentId: lieu.documentId }, populate: { donneesStructurees: true } });
  verifier(JSON.stringify(relu?.donneesStructurees?.jsonLd ?? null).includes(`${ESSAI} vidéoprojecteur`), 'l’équipement du lieu figure dans ses données structurées');
}

// ---------------------------------------------------------------------------
// 5. Droits de la rédaction

async function verifierDroits(strapi) {
  console.log('\n5. Droits');
  // Les fonctions du projet, compilées par compileStrapi()
  const { peutModifier } = require('../dist/src/outils');
  const [compte] = await strapi.db.query('admin::user').findMany({ select: ['id'], limit: 1 });
  if (!compte) {
    console.log('  – aucun compte d’administration : contrôle des droits sauté.');
    return;
  }
  const droitsDe = async (code) => {
    const permissions = await strapi.db.query('admin::permission').findMany({ where: { role: { code } } });
    // Prévue pour les jetons, cette fonction accepte une liste de droits : celle du rôle, appliquée au compte
    return strapi.service('admin::permission').engine.generateTokenAbility(permissions, compte);
  };
  const ctx = async (code) => ({ state: { userAbility: await droitsDe(code) } });
  const [auteur, editeur] = [await ctx('strapi-author'), await ctx('strapi-editor')];
  const sien = await creer(strapi, T.article, { titre: `${ESSAI} article à soi`, slug: 'essai-verif-a-soi', createdBy: compte.id, seo: {} });
  const autre = await creer(strapi, T.article, { titre: `${ESSAI} article d’un autre`, slug: 'essai-verif-autre', seo: {} });
  verifier(await peutModifier(strapi, auteur, T.article, sien.documentId), 'un Auteur modifie ses articles');
  verifier(!(await peutModifier(strapi, auteur, T.article, autre.documentId)), 'mais pas ceux des autres');
  verifier(await peutModifier(strapi, editeur, T.article, autre.documentId), 'un Éditeur modifie tous les articles');
  verifier(!(await peutModifier(strapi, { state: {} }, T.article, sien.documentId)), 'sans droits connus, tout est refusé');

  const routes = strapi.plugin('webtools').routes.admin.routes;
  const ouvertes = routes.filter((route) => !route.config?.policies?.length).map((route) => route.path);
  verifier(
    ouvertes.every((chemin) => chemin === '/url-alias/findFrom' || chemin.startsWith('/info/')) && routes.length > ouvertes.length,
    `Webtools : ${routes.length - ouvertes.length} routes sur ${routes.length} demandent un droit, les autres ne donnent que des informations`,
    ouvertes
  );
  const requis = ['plugin::webtools.settings.list', 'plugin::webtools.settings.patterns'];
  verifier(requis.every((action) => auteur.state.userAbility.cannot(action)), 'un Auteur ne peut pas gérer les URL et les patterns');
}

// ---------------------------------------------------------------------------

function verifierSauvegardes(strapi) {
  console.log('\n6. Sauvegardes de la base');
  const { aGarder } = require(path.join(strapi.dirs.dist.src, 'sauvegardes'));
  const jour = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
  const plusDe = [];
  let gardees = [];
  let derniere;
  for (let n = 0; n < 120; n++) {
    derniere = aGarder([...gardees, jour(n)]);
    gardees = [...derniere.quotidiennes, ...derniere.hebdomadaires];
    if (gardees.length > 11) plusDe.push(jour(n));
  }
  verifier(plusDe.length === 0, 'jamais plus de 11 sauvegardes', plusDe);
  const attendus = Array.from({ length: 7 }, (_, i) => jour(119 - i));
  verifier(derniere.quotidiennes.join() === attendus.join(), 'les 7 derniers jours sont gardés', derniere.quotidiennes);
  const ecarts = derniere.hebdomadaires.slice(1).map((j, i) => (new Date(derniere.hebdomadaires[i]) - new Date(j)) / 86400000);
  verifier(derniere.hebdomadaires.length === 4 && ecarts.every((e) => e === 7), 'puis une par semaine sur 4 semaines', derniere.hebdomadaires);
}

async function nettoyer(strapi) {
  for (const [uid, documentId] of [...crees].reverse()) {
    try {
      await strapi.documents(uid).delete({ documentId });
    } catch (erreur) {
      console.log(`  ✘ suppression impossible : ${uid} ${documentId} (${erreur.message})`);
    }
  }
}

async function main() {
  const strapi = await createStrapi(await compileStrapi()).load();
  strapi.log.level = 'warn';
  const avant = await compter(strapi);
  const ctx = {};
  try {
    await verifierEspace(strapi, ctx);
    await verifierTemoignage(strapi, ctx);
    await verifierLanding(strapi, ctx);
    await verifierValeursCalculees(strapi);
    await verifierDroits(strapi);
    verifierSauvegardes(strapi);
  } catch (erreur) {
    verifier(false, `déroulement interrompu : ${erreur.message}`);
    console.error(erreur);
  } finally {
    console.log('\nNettoyage');
    await nettoyer(strapi);
    const apres = await compter(strapi);
    verifier(JSON.stringify(apres) === JSON.stringify(avant), 'plus rien de l’essai en base (contenus et URL)', { avant, apres });
    await strapi.destroy();
  }
  console.log(`\n${reussis} contrôle(s) conforme(s), ${echecs.length} échec(s).`);
  return echecs.length === 0;
}

main().then(
  (ok) => process.exit(ok ? 0 : 1),
  (erreur) => {
    console.error(erreur);
    process.exit(1);
  }
);
