import type { Core } from '@strapi/strapi';
import { ARTICLE, LIEU, type Operation } from './outils';
import { ligne, poserLesVues, type Vue } from './vues';

/**
 * Articles : confort de la rédaction dans l'administration.
 *
 *  1. Rubriques et lieux en texte. Dans une liste, Strapi affiche une relation multiple
 *     sous la forme « 2 éléments » et ne sait pas la trier. Les noms sont donc recopiés,
 *     à chaque enregistrement, dans deux champs texte (rubriquesTexte, lieuxTexte) que la
 *     liste affiche et trie comme n'importe quel texte. Ces champs sont techniques : ils ne
 *     figurent ni dans la fiche ni dans l'API publique, et personne ne les saisit.
 *  2. La vue par défaut de la liste et de la fiche (colonnes, tri, ordre des champs,
 *     textes d'aide), pensée pour des journalistes.
 *
 * Le reste (vignettes, filtres par rubrique et par lieu) est dans src/admin/articles.
 */

/** Relations recopiées en texte : la relation, son champ texte, le type visé et son champ de nom. */
const RELATIONS_EN_TEXTE = [
  { relation: 'rubriques', texte: 'rubriquesTexte', cible: 'api::rubrique.rubrique', nom: 'nom' },
  { relation: 'lieux', texte: 'lieuxTexte', cible: LIEU, nom: 'nom' },
];

const CHAMPS_EN_TEXTE = RELATIONS_EN_TEXTE.map((r) => r.texte);

/** Opérations après lesquelles les noms recopiés peuvent ne plus correspondre aux relations. */
const ACTIONS_ARTICLE = ['create', 'update', 'clone', 'publish', 'unpublish', 'discardDraft'];
const ACTIONS_CIBLE = ['update', 'delete', 'publish', 'unpublish', 'discardDraft'];

/** « Bureaux, Événements » : les noms dans l'ordre des relations, dans la limite d'un champ texte. */
const enTexte = (noms: string[]) => {
  const texte = noms.filter(Boolean).join(', ');
  if (!texte) return null;
  return texte.length > 255 ? `${texte.slice(0, 254)}…` : texte;
};

/**
 * Recopie les noms des rubriques et des lieux dans les champs texte des articles désignés
 * (toutes leurs versions : brouillon et publiée). N'écrit que ce qui a changé.
 */
const recopierRubriquesEtLieux = async (strapi: Core.Strapi, where: Record<string, unknown>) => {
  const versions: any[] = await strapi.db.query(ARTICLE).findMany({
    where,
    select: ['id', ...CHAMPS_EN_TEXTE],
    populate: Object.fromEntries(RELATIONS_EN_TEXTE.map((r) => [r.relation, { select: [r.nom] }])),
  });
  for (const version of versions) {
    const data: Record<string, string | null> = {};
    for (const { relation, texte, nom } of RELATIONS_EN_TEXTE) {
      const valeur = enTexte((version[relation] ?? []).map((cible: any) => cible[nom]));
      if ((version[texte] ?? null) !== valeur) data[texte] = valeur;
    }
    if (Object.keys(data).length === 0) continue;
    // updateMany ne touche pas à « modifié le » : un article publié ne passe pas pour modifié.
    await strapi.db.query(ARTICLE).updateMany({ where: { id: version.id }, data });
  }
};

/** Identifiants des versions d'articles qui citent une rubrique ou un lieu donné. */
const articlesCitant = async (strapi: Core.Strapi, relation: string, documentId: string): Promise<number[]> => {
  const versions = await strapi.db.query(ARTICLE).findMany({ where: { [relation]: { documentId } }, select: ['id'] });
  return versions.map((version: { id: number }) => version.id);
};

/** À appeler dans register() : tient les champs texte à jour, quoi qu'il arrive aux relations. */
export const suivreRubriquesEtLieux = (strapi: Core.Strapi) => {
  strapi.documents.use(async (contexte, suivant) => {
    const { uid, action, params } = contexte as Operation;

    // Article enregistré, publié, dupliqué… : ses relations ont pu changer.
    if (uid === ARTICLE) {
      // Ces champs ne se saisissent pas : ce qu'envoie le formulaire ou l'API est ignoré.
      for (const champ of CHAMPS_EN_TEXTE) delete params.data?.[champ];
      const resultat: any = await suivant();
      const documentId = resultat?.documentId ?? params.documentId;
      if (ACTIONS_ARTICLE.includes(action) && documentId) {
        try {
          await recopierRubriquesEtLieux(strapi, { documentId });
        } catch (erreur) {
          // L'article est déjà enregistré : on signale l'échec sans faire échouer la sauvegarde.
          strapi.log.error(`Rubriques et lieux en texte non mis à jour pour l'article ${documentId} : ${(erreur as Error).message}`);
        }
      }
      return resultat;
    }

    // Rubrique ou lieu renommé, supprimé, publié… : les articles qui le citent sont repris.
    const cible = RELATIONS_EN_TEXTE.find((r) => r.cible === uid);
    if (cible && ACTIONS_CIBLE.includes(action) && params.documentId) {
      const avant = await articlesCitant(strapi, cible.relation, params.documentId);
      const resultat = await suivant();
      try {
        const apres = action === 'delete' ? [] : await articlesCitant(strapi, cible.relation, params.documentId);
        const concernes = [...new Set([...avant, ...apres])];
        if (concernes.length > 0) await recopierRubriquesEtLieux(strapi, { id: { $in: concernes } });
      } catch (erreur) {
        strapi.log.error(`Rubriques et lieux en texte non mis à jour après ${action} sur ${uid} : ${(erreur as Error).message}`);
      }
      return resultat;
    }

    return suivant();
  });
};

/**
 * Vue par défaut de la liste et de la fiche. Pour la réappliquer, augmenter VERSION_DE_LA_VUE
 * ici et dans src/admin/articles/index.tsx : chaque navigateur mémorise ses colonnes et son
 * tri, et l'administration les remet alors à zéro.
 */
const VERSION_DE_LA_VUE = 2;

const VUE: Vue = {
  liste: ['mediaPrincipal', 'titre', 'rubriquesTexte', 'lieuxTexte', 'datePublication', 'createdBy'],
  // Les articles les plus récents d'abord, brouillons en cours compris
  reglages: { defaultSortBy: 'createdAt', defaultSortOrder: 'DESC', pageSize: 20, mainField: 'titre' },
  // Le texte d'abord, puis le classement, la publication, et le référencement en dernier
  fiche: [
    ligne(['titre', 12]),
    ligne(['sousTitre', 12]),
    ligne(['mediaPrincipal', 6], ['rubriques', 6]),
    ligne(['contenu', 12]),
    ligne(['lieux', 6], ['articlesLies', 6]),
    ligne(['datePublication', 6], ['slug', 6]),
    ligne(['seo', 12]),
    ligne(['geo', 12]),
  ],
  horsFiche: CHAMPS_EN_TEXTE,
  lectureSeule: CHAMPS_EN_TEXTE,
  aides: {
    titre: 'Affiché en tête de l’article et dans les listes du site. Concret et précis : 50 à 70 caractères conseillés.',
    sousTitre: 'Le chapô : une ou deux phrases qui résument l’article et donnent envie de le lire.',
    mediaPrincipal: 'Image d’ouverture, reprise dans les listes et lors des partages. Pensez à son texte alternatif (crayon sur l’image).',
    rubriques: 'La première rubrique est la rubrique principale : elle donne le début de l’adresse de l’article.',
    contenu: 'Le corps de l’article, bloc par bloc.',
    lieux: 'Les lieux Urban Station dont parle l’article.',
    articlesLies: 'Articles proposés au lecteur en fin de page.',
    datePublication:
      'Date affichée sur l’article. Laissée vide, elle prend la date de la première publication et ne change plus ensuite, même si l’article est republié.',
    slug: 'Identifiant technique de l’article. La flèche le recalcule à partir du titre. L’adresse de la page, elle, se lit dans le panneau « URL ».',
  },
};

/** À appeler dans bootstrap(), une fois les configurations de vue créées par Strapi. */
export const installerVueArticles = (strapi: Core.Strapi) =>
  poserLesVues(strapi, { cle: 'vue-articles', version: VERSION_DE_LA_VUE, vues: { [ARTICLE]: VUE }, titre: 'articles (liste et fiche)' });
