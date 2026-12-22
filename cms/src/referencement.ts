import type { Core } from '@strapi/strapi';

/**
 * Bloc SEO : synchronisation du méta-titre et de l'image de partage.
 *
 * Tant que « Méta-titre identique au titre » (titreAuto) ou « Image de partage
 * identique au média principal » (imageAuto) est activé, le serveur recopie la
 * valeur à chaque enregistrement. L'API renvoie donc toujours un méta-titre et une
 * image prêts à l'emploi : le site n'a aucune règle de repli à réécrire.
 */

/** « 75012 » → « Paris 12e », « 75001 » → « Paris 1er », « 75116 » → « Paris 16e » ; ailleurs, la ville. */
export const villeEtArrondissement = (adresse?: { codePostal?: string | null; ville?: string | null } | null) => {
  const ville = adresse?.ville?.trim() || null;
  const parisien = /^75(\d{3})$/.exec(String(adresse?.codePostal ?? '').trim());
  if (parisien && (!ville || /^paris\b/i.test(ville))) {
    const numero = Number(parisien[1]) === 116 ? 16 : Number(parisien[1]);
    if (numero >= 1 && numero <= 20) return `Paris ${numero}${numero === 1 ? 'er' : 'e'}`;
  }
  return ville;
};

const simplifie = (texte: string) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Méta-titre automatique d'un lieu : « Espace Rapée — Gare de Lyon · Paris 12e ».
 * Le quartier (bloc GEO) et la ville ou l'arrondissement sont ce que l'on tape pour
 * chercher une salle : ils ont leur place dans le titre. Le site ajoute « | Urban Station ».
 */
export const titreAutomatiqueDuLieu = (lieu: any): string | null => {
  const nom = lieu?.nom?.trim();
  if (!nom) return null;
  const precisions: string[] = [];
  for (const precision of [lieu.geo?.quartier?.trim(), villeEtArrondissement(lieu.adresse)]) {
    if (precision && !precisions.some((p) => simplifie(p) === simplifie(precision)) && !simplifie(nom).includes(simplifie(precision))) precisions.push(precision);
  }
  return precisions.length ? `${nom} — ${precisions.join(' · ')}` : nom;
};

/**
 * Méta-titre automatique d'un espace ou d'une offre de bureaux : « Salle Seine — Espace Rapée ».
 * Le nom du lieu n'est pas répété s'il figure déjà dans le nom. Le site ajoute « | Urban Station ».
 */
export const titreAvecLeLieu = (version: any): string | null => {
  const nom = version?.nom?.trim();
  if (!nom) return null;
  const lieu = version.lieu?.nom?.trim();
  return lieu && !simplifie(nom).includes(simplifie(lieu)) ? `${nom} — ${lieu}` : nom;
};

/**
 * Pour chaque type portant un bloc SEO : le champ qui sert de titre et, s'il existe, de visuel.
 * titreAutomatique remplace la simple copie du titre (il lit les champs chargés par populate).
 */
export const SOURCES_SEO: Record<string, { titre: string; media?: string; populate?: Record<string, unknown>; titreAutomatique?: (version: any) => string | null }> = {
  'api::article.article': { titre: 'titre', media: 'mediaPrincipal' },
  'api::lieu.lieu': { titre: 'nom', media: 'mediaPrincipal', populate: { adresse: true, geo: true }, titreAutomatique: titreAutomatiqueDuLieu },
  'api::rubrique.rubrique': { titre: 'nom' },
  'api::espace.espace': { titre: 'nom', media: 'mediaPrincipal', populate: { lieu: true }, titreAutomatique: titreAvecLeLieu },
  'api::offre-bureaux.offre-bureaux': { titre: 'nom', media: 'mediaPrincipal', populate: { lieu: true }, titreAutomatique: titreAvecLeLieu },
  'api::type-evenement.type-evenement': { titre: 'nom', media: 'mediaPrincipal' },
  'api::page-accueil.page-accueil': { titre: 'titre', media: 'mediaPrincipal' },
  'api::page-reunions-evenements.page-reunions-evenements': { titre: 'titre', media: 'mediaPrincipal' },
  'api::page-bureaux.page-bureaux': { titre: 'titre', media: 'mediaPrincipal' },
  'api::page-gestion-de-lieux.page-gestion-de-lieux': { titre: 'titre', media: 'mediaPrincipal' },
};

/**
 * Types dont le méta-titre automatique reprend le nom de leur lieu : un lieu renommé,
 * publié, dépublié ou supprimé fait recalculer celui de ses espaces et de ses offres.
 */
const LIEU = 'api::lieu.lieu';
const TYPES_RATTACHES_AU_LIEU = ['api::espace.espace', 'api::offre-bureaux.offre-bureaux'];
const ACTIONS_DU_LIEU = ['update', 'publish', 'unpublish', 'discardDraft', 'delete'];

/** Les contenus (type et documentId) qui citent un lieu, dans l'une de leurs versions. */
const rattachesAuLieu = async (strapi: Core.Strapi, documentId: string) => {
  const rattaches: [string, string][] = [];
  for (const uid of TYPES_RATTACHES_AU_LIEU) {
    const versions: { documentId: string }[] = await strapi.db.query(uid).findMany({ where: { lieu: { documentId } }, select: ['documentId'] });
    for (const id of new Set(versions.map((version) => version.documentId))) rattaches.push([uid, id]);
  }
  return rattaches;
};

/** Opérations après lesquelles le bloc SEO peut ne plus correspondre au contenu. */
const ACTIONS_SUIVIES = ['create', 'update', 'clone', 'publish', 'discardDraft'];

/** Une vidéo ou un SVG ne peut pas servir d'image de partage sur les réseaux. */
const estUneImageDePartage = (media: any) => /^image\/(?!svg)/.test(media?.mime ?? '');

/**
 * Réaligne le bloc SEO de toutes les versions d'un document (brouillon et publiée).
 * Renvoie, par identifiant de version, les valeurs qui ont été corrigées.
 */
export const synchroniserSeo = async (strapi: Core.Strapi, uid: string, documentId: string) => {
  const source = SOURCES_SEO[uid];
  const versions: any[] = await strapi.db.query(uid).findMany({
    where: { documentId },
    populate: { seo: { populate: { imagePartage: true } }, ...(source.media ? { [source.media]: true } : {}), ...(source.populate ?? {}) },
  });

  const corrections = new Map<number, { metaTitre?: string | null; imagePartage?: any }>();
  for (const version of versions) {
    const seo = version.seo;
    if (!seo) continue;

    const correction: { metaTitre?: string | null; imagePartage?: any } = {};
    if (seo.titreAuto !== false) {
      const titre = (source.titreAutomatique ? source.titreAutomatique(version) : version[source.titre]) ?? null;
      if ((seo.metaTitre ?? null) !== titre) correction.metaTitre = titre;
    }
    // Sans média principal sur le type (rubriques), l'image choisie à la main est conservée.
    if (seo.imageAuto !== false && source.media) {
      const image = estUneImageDePartage(version[source.media]) ? version[source.media] : null;
      if ((seo.imagePartage?.id ?? null) !== (image?.id ?? null)) correction.imagePartage = image;
    }
    if (Object.keys(correction).length === 0) continue;

    const data: Record<string, unknown> = { ...correction };
    if ('imagePartage' in correction) data.imagePartage = correction.imagePartage?.id ?? null;
    await strapi.db.query('seo.seo').update({ where: { id: seo.id }, data });
    corrections.set(version.id, correction);
  }
  return corrections;
};

/** À appeler dans register() : resynchronise le bloc SEO après chaque enregistrement. */
export const brancherSynchronisationSeo = (strapi: Core.Strapi) => {
  strapi.documents.use(async (contexte, suivant) => {
    // Lieu modifié : ses espaces et ses offres sont repérés avant (une suppression efface les liens).
    const lieu = contexte.uid === LIEU && ACTIONS_DU_LIEU.includes(contexte.action) ? (contexte.params as { documentId?: string })?.documentId : undefined;
    const rattaches = lieu ? await rattachesAuLieu(strapi, lieu) : [];

    const resultat: any = await suivant();

    for (const [uid, documentId] of rattaches) {
      try {
        await synchroniserSeo(strapi, uid, documentId);
      } catch (erreur) {
        strapi.log.error(`Synchronisation SEO impossible pour ${uid} ${documentId} : ${(erreur as Error).message}`);
      }
    }
    if (!(contexte.uid in SOURCES_SEO) || !ACTIONS_SUIVIES.includes(contexte.action)) return resultat;
    if (!resultat?.documentId) return resultat;

    try {
      const corrections = await synchroniserSeo(strapi, contexte.uid, resultat.documentId);
      // La réponse a été construite avant la synchronisation : on y reporte les valeurs à jour.
      for (const entree of [resultat, ...(Array.isArray(resultat.entries) ? resultat.entries : [])]) {
        const correction = corrections.get(entree?.id);
        if (!correction || !entree.seo) continue;
        if ('metaTitre' in correction) entree.seo.metaTitre = correction.metaTitre;
        if ('imagePartage' in correction && 'imagePartage' in entree.seo) entree.seo.imagePartage = correction.imagePartage;
      }
    } catch (erreur) {
      // Le contenu est déjà enregistré : on signale l'échec sans faire échouer la sauvegarde.
      strapi.log.error(`Synchronisation SEO impossible pour ${contexte.uid} ${resultat.documentId} : ${(erreur as Error).message}`);
    }
    return resultat;
  });
};

/**
 * Mise en page et textes d'aide des blocs SEO et GEO dans le formulaire d'édition.
 * Posés une seule fois par version : ensuite, tout réglage fait dans l'admin
 * (« Configurer la vue ») est conservé. Augmenter VERSION_DES_VUES pour les réappliquer.
 */
// 2 : blocs GEO du lieu, capacités, points forts, données structurées
// 3 : champ technique « empreintes » des données structurées masqué
// 4 : surface et capacités retirées du bloc GEO du lieu
// 5 : aide du méta-titre automatique complétée (espaces et offres de bureaux)
const VERSION_DES_VUES = 5;

type Vue = { disposition: { name: string; size: number }[][]; aides: Record<string, string>; masques?: string[] };

const VUES: Record<string, Vue> = {
  'seo.seo': {
    disposition: [
      [{ name: 'titreAuto', size: 6 }, { name: 'metaTitre', size: 6 }],
      [{ name: 'metaDescription', size: 12 }],
      [{ name: 'imageAuto', size: 6 }, { name: 'imagePartage', size: 6 }],
    ],
    aides: {
      titreAuto:
        'Activé : le méta-titre est recalculé à chaque enregistrement (le titre ; pour un lieu : nom, quartier et arrondissement ; pour un espace ou une offre de bureaux : nom et nom du lieu). Désactivez pour en rédiger un autre.',
      metaTitre: 'Titre affiché dans les résultats de recherche. 60 caractères conseillés, mot-clé principal au début.',
      metaDescription: 'Texte affiché sous le titre dans les résultats. 120 à 160 caractères, une phrase qui donne envie de cliquer.',
      imageAuto: "Activé : l'image de partage suit le média principal, si c'est une image. Désactivez pour en choisir une autre.",
      imagePartage: 'Image affichée lors d’un partage (LinkedIn, WhatsApp, Slack…). Format conseillé : 1200 × 630 px.',
    },
  },
  'seo.geo': {
    disposition: [
      [{ name: 'resume', size: 12 }],
      [{ name: 'pointsCles', size: 12 }],
      [{ name: 'faq', size: 12 }],
      [{ name: 'sources', size: 12 }],
      [{ name: 'dateMiseAJour', size: 6 }],
    ],
    aides: {
      resume: 'Réponse directe à la question principale de la page, en 2 ou 3 phrases compréhensibles hors contexte. Affichée en tête de page.',
      dateMiseAJour: 'Date de la dernière révision de fond, affichée sur la page. Laisser vide pour utiliser la date de publication.',
    },
  },
  'seo.geo-lieu': {
    disposition: [
      [{ name: 'enBref', size: 12 }],
      [{ name: 'quartier', size: 6 }],
      [{ name: 'pointsForts', size: 12 }],
      [{ name: 'faq', size: 12 }],
      [{ name: 'profils', size: 12 }],
      [{ name: 'dateMiseAJour', size: 6 }],
    ],
    aides: {
      enBref:
        "Le lieu en 2 ou 3 phrases factuelles, compréhensibles hors contexte : type d'espace, quartier, capacité, à quoi il sert. C'est le texte que reprennent les IA ; il sert aussi de description dans les données structurées.",
      quartier: 'Repère connu des visiteurs : « Gare de Lyon », « Marais », « La Défense »… Ajouté au méta-titre automatique.',
      pointsForts: '3 à 5 atouts concrets et vérifiables (lumière naturelle, terrasse, 2 min de la gare…). Évitez les superlatifs.',
      faq: 'Les questions que posent les clients : accès PMR, traiteur imposé ou libre, horaires, parking, son… Une réponse complète par question.',
      profils:
        "Fiches du lieu sur d'autres sites : Google Business Profile, LinkedIn, Instagram, plateformes de réservation. Elles aident les moteurs à reconnaître le lieu (sameAs).",
      dateMiseAJour: 'Date de la dernière vérification des informations (accès, FAQ, points forts).',
    },
  },
  'seo.profil': {
    disposition: [[{ name: 'site', size: 4 }, { name: 'url', size: 8 }]],
    aides: { site: 'Google Business Profile, LinkedIn, Instagram…', url: 'Adresse complète de la fiche, commençant par https://' },
  },
  'seo.point-fort': {
    disposition: [[{ name: 'titre', size: 12 }], [{ name: 'texte', size: 12 }]],
    aides: { titre: 'Court et concret : « Verrière plein sud », « 2 min de la gare de Lyon ».', texte: 'Deux ou trois phrases, avec des chiffres si possible.' },
  },
  'seo.donnees-structurees': {
    disposition: [[{ name: 'auto', size: 12 }], [{ name: 'jsonLd', size: 12 }]],
    masques: ['empreintes'],
    aides: {
      auto: "Activé : recalculées à chaque enregistrement d'après la fiche. Se désactive tout seul si vous modifiez le JSON ; réactivez-le pour revenir à la version calculée.",
      jsonLd:
        'JSON-LD schema.org inséré dans la page par le site. Modifiable : votre version est alors conservée telle quelle. Pour la vérifier, collez-la dans validator.schema.org.',
    },
  },
  'seo.point-cle': {
    disposition: [[{ name: 'texte', size: 12 }]],
    aides: { texte: 'Un fait précis, si possible chiffré, compréhensible seul.' },
  },
  'seo.question-reponse': {
    disposition: [[{ name: 'question', size: 12 }], [{ name: 'reponse', size: 12 }]],
    aides: {
      question: 'Formulée comme la poserait un visiteur.',
      reponse: 'Commencez par la réponse, puis précisez : elle doit se suffire à elle-même.',
    },
  },
  'seo.source': {
    disposition: [[{ name: 'titre', size: 6 }, { name: 'url', size: 6 }]],
    aides: {
      titre: 'Nom de l’étude ou de l’article, avec son éditeur et son année.',
      url: 'Adresse complète, commençant par https://',
    },
  },
};

/** À appeler dans bootstrap(), une fois les configurations de vue créées par Strapi. */
export const installerVuesSeo = async (strapi: Core.Strapi) => {
  const reglages = strapi.store({ type: 'core', name: 'urban-station' });
  if ((await reglages.get({ key: 'vues-referencement' })) === VERSION_DES_VUES) return;

  const composants = strapi.plugin('content-manager').service('components');
  for (const [uid, vue] of Object.entries(VUES)) {
    const composant = composants.findComponent(uid);
    if (!composant) continue;
    const { settings, metadatas, layouts } = await composants.findConfiguration(composant);
    for (const [champ, aide] of Object.entries(vue.aides)) {
      if (metadatas[champ]?.edit) metadatas[champ].edit.description = aide;
    }
    for (const champ of vue.masques ?? []) {
      if (metadatas[champ]?.edit) metadatas[champ].edit.visible = false;
    }
    await composants.updateConfiguration(composant, { settings, metadatas, layouts: { ...layouts, edit: vue.disposition } });
  }
  await reglages.set({ key: 'vues-referencement', value: VERSION_DES_VUES });
  strapi.log.info('Mise en page des blocs SEO et GEO installée.');
};
