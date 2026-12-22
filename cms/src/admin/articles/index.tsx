import type { StrapiApp } from '@strapi/strapi/admin';
import { FiltreRelation } from './FiltreRelation';
import { Vignette } from './Vignette';

/**
 * Liste des articles, côté administration. La vue elle-même (colonnes, tri par défaut,
 * ordre des champs de la fiche) est une configuration du Content Manager, posée par
 * src/articles.ts et modifiable dans « Configurer la vue ». Ce fichier n'ajoute que ce
 * que cette configuration ne sait pas faire :
 *  1. une vraie vignette dans la colonne du média principal ;
 *  2. des filtres lisibles : libellés français, rubrique et lieu choisis dans une liste ;
 *  3. la remise à zéro, une fois, des colonnes et du tri que chaque navigateur mémorise,
 *     sans quoi la nouvelle vue par défaut n'apparaîtrait pas chez ceux qui ont déjà
 *     ouvert la liste.
 *
 * Tout cela ne s'applique qu'aux types de contenu qui portent, dans leur schéma,
 * pluginOptions["urban-station"].listeEditoriale = true (les articles).
 */

const ARTICLE = 'api::article.article';

type Options = { 'urban-station'?: { listeEditoriale?: boolean } };
const estEditoriale = (layout: { options?: Options }) => layout.options?.['urban-station']?.listeEditoriale === true;

type Colonne = { name: string; attribute?: { type?: string; multiple?: boolean }; cellFormatter?: unknown };
type Filtre = { name: string; label: unknown; type?: string; mainField?: { name: string; type: string } };

/** Filtres sur une relation : le type de contenu visé et le champ qui porte son nom. */
const RELATIONS: Record<string, { cible: string; champ: string }> = {
  rubriques: { cible: 'api::rubrique.rubrique', champ: 'nom' },
  lieux: { cible: 'api::lieu.lieu', champ: 'nom' },
};
const FiltreRubrique = (props: { name: string }) => <FiltreRelation {...props} {...RELATIONS.rubriques} />;
const FiltreLieu = (props: { name: string }) => <FiltreRelation {...props} {...RELATIONS.lieux} />;
const SAISIES: Record<string, unknown> = { rubriques: FiltreRubrique, lieux: FiltreLieu };

/**
 * Filtres retirés de la liste : les deux champs texte recopiés (le filtre porte sur la
 * relation elle-même) et les identifiants techniques, inutiles à un journaliste.
 */
const FILTRES_MASQUES = new Set(['rubriquesTexte', 'lieuxTexte', 'id', 'documentId', 'slug']);

/**
 * Version de la vue par défaut : la même que VERSION_DE_LA_VUE dans src/articles.ts.
 * Quand elle change, les colonnes et le tri mémorisés par le navigateur sont oubliés.
 */
const VERSION_DE_LA_VUE = '2';
const CLE_VERSION = 'urban-station:vue-articles';

const oublierLaVueMemorisee = () => {
  try {
    if (window.localStorage.getItem(CLE_VERSION) === VERSION_DE_LA_VUE) return;
    Object.keys(window.localStorage)
      .filter((cle) => cle.startsWith('STRAPI_LIST_VIEW_') && (cle.endsWith(`:${ARTICLE}`) || cle.includes(`:${ARTICLE}:`)))
      .forEach((cle) => window.localStorage.removeItem(cle));
    window.localStorage.setItem(CLE_VERSION, VERSION_DE_LA_VUE);
  } catch {
    // Stockage local indisponible : la vue mémorisée, s'il y en a une, reste telle quelle.
  }
};

export const installerListeDesArticles = (app: StrapiApp) => {
  oublierLaVueMemorisee();

  // 1. Colonne du média principal : une vignette
  app.registerHook('Admin/CM/pages/ListView/inject-column-in-table', ({ displayedHeaders, layout }) => {
    if (!estEditoriale(layout)) return { displayedHeaders, layout };
    return {
      layout,
      displayedHeaders: (displayedHeaders as Colonne[]).map((colonne) =>
        colonne.attribute?.type === 'media' && !colonne.attribute.multiple
          ? { ...colonne, cellFormatter: (ligne: Record<string, any>) => <Vignette media={ligne[colonne.name]} /> }
          : colonne
      ),
    };
  });

  // 2. Filtres : libellés français, rubrique et lieu dans une liste déroulante
  app.registerHook('Admin/CM/pages/ListView/inject-in-filters', ({ displayedFilters, layout }) => {
    if (!estEditoriale(layout)) return { displayedFilters, layout };
    return {
      layout,
      displayedFilters: (displayedFilters as Filtre[])
        .filter((filtre) => !FILTRES_MASQUES.has(filtre.name))
        .map((filtre) => ({
          ...filtre,
          // Même libellé que dans la fiche et les colonnes (traductions/champs.json)
          ...(typeof filtre.label === 'string' && filtre.name !== '__status'
            ? { label: { id: `content-manager.content-types.${ARTICLE}.${filtre.name}`, defaultMessage: filtre.label } }
            : {}),
          ...(filtre.name in SAISIES
            ? {
                input: SAISIES[filtre.name],
                operators: [{ label: { id: 'components.FilterOptions.FILTER_TYPES.$eq', defaultMessage: 'est' }, value: '$eq' }],
              }
            : {}),
        })),
    };
  });
};
