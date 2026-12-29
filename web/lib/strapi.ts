/**
 * Lecture de Strapi. Seul fichier du site qui l'appelle, et seulement côté serveur : le jeton n'en sort pas.
 * L'adresse d'une page appartient au plugin Webtools : on la cherche telle quelle, on ne la recompose pas.
 * Avec le cache, on la cherche dans la liste des pages publiées, celle du plan du site ; sans lui, dans les alias.
 */
import 'server-only';
import { cache } from 'react';
import { type Article, lireUnArticle, PARAMETRES_ARTICLE } from './article';
import { ETIQUETTE_STRAPI, lireLeSecretDuCache } from './cache';
import { champs } from './contenu';
import { estUnObjet, lireChaque, lireUnTexte } from './gardes';
import { lireLAlias } from './lien';
import { type Lieu, lireUnLieu, PARAMETRES_LIEU } from './lieu';

const DELAI_MS = 5000;
/** Le filet si le webhook qui vide le cache n'arrive pas. */
const DUREE_DU_CACHE_S = 3600;
const LONGUEUR_MAX = 500;
/** Un chemin simple : ni page d'accueil, ni caractère encodé, ni paramètre. */
const CHEMIN = /^(\/[A-Za-z0-9_-]+)+$/;
const estUnChemin = (chemin: string) => chemin.length <= LONGUEUR_MAX && CHEMIN.test(chemin);
/** Le plus que Strapi accepte par page (`rest.maxLimit`). */
const TAILLE_DE_PAGE = 100;

/** Le champ `type` dit laquelle c'est. */
export type Page = Article | Lieu;

type TypeDePage = {
  collection: string;
  parametres: [string, string][];
  lire: (brut: unknown, adresseDeStrapi: string) => Page | null;
};

/** Les types de contenu que le site sait afficher. Tout autre type répond 404. */
const TYPES_DE_PAGE = new Map<string, TypeDePage>([
  ['api::article.article', { collection: 'articles', parametres: PARAMETRES_ARTICLE, lire: lireUnArticle }],
  ['api::lieu.lieu', { collection: 'lieux', parametres: PARAMETRES_LIEU, lire: lireUnLieu }],
]);

function lireLaConfiguration() {
  const { STRAPI_URL: adresse, STRAPI_JETON: jeton } = process.env;
  if (!adresse || !URL.canParse(adresse)) throw new Error("Variable d'environnement absente ou invalide : STRAPI_URL");
  if (!jeton) throw new Error("Variable d'environnement absente : STRAPI_JETON");
  return { adresse, jeton };
}

const lireLesOptionsDeCache = (): RequestInit =>
  lireLeSecretDuCache()
    ? { cache: 'force-cache', next: { revalidate: DUREE_DU_CACHE_S, tags: [ETIQUETTE_STRAPI] } }
    : { cache: 'no-store' };

/** La liste `data` d'une réponse de Strapi. Les erreurs ne citent ni le jeton, ni la réponse. */
async function demander(chemin: string, parametres: [string, string][]): Promise<unknown[]> {
  const { adresse, jeton } = lireLaConfiguration();
  const url = new URL(chemin, adresse);
  url.search = new URLSearchParams(parametres).toString();

  let reponse: Response;
  let corps: unknown;
  try {
    reponse = await fetch(url, {
      headers: { Authorization: `Bearer ${jeton}` },
      ...lireLesOptionsDeCache(),
      signal: AbortSignal.timeout(DELAI_MS),
    });
    corps = reponse.ok ? await reponse.json() : null;
  } catch (erreur) {
    // Le message d'origine peut citer l'en-tête refusé, donc le jeton : on ne garde que le nom de l'erreur
    const nom = estUnObjet(erreur) ? lireUnTexte(erreur.name) : null;
    throw new Error(`Strapi ne répond pas correctement à ${chemin} (${nom ?? 'erreur inconnue'})`);
  }
  if (!reponse.ok) throw new Error(`Strapi a répondu ${reponse.status} à ${chemin}`);
  if (!estUnObjet(corps) || !Array.isArray(corps.data)) throw new Error(`Réponse inattendue de Strapi à ${chemin}`);
  return corps.data;
}

/** Le type de la page à cette adresse, ou null si elle est inconnue ou que le site ne sait pas l'afficher. */
async function trouverLeType(chemin: string): Promise<TypeDePage | null> {
  if (lireLeSecretDuCache()) {
    // Une question par adresse laisserait sur le disque une entrée pour chaque adresse inconnue
    const pages = await lireLesPagesPubliees();
    return pages.find((page) => page.chemin === chemin)?.type ?? null;
  }

  const [alias] = await demander('/api/webtools/url-alias', [
    ['filters[url_path][$eq]', chemin],
    ['fields[0]', 'contenttype'],
  ]);
  if (alias === undefined) return null;
  if (!estUnObjet(alias) || typeof alias.contenttype !== 'string') throw new Error("Alias d'URL inattendu dans la réponse de Strapi");
  return TYPES_DE_PAGE.get(alias.contenttype) ?? null;
}

/** La page publiée à cette adresse, ou null. cache() : une seule lecture pour la page et ses métadonnées. */
export const lireLaPage = cache(async (chemin: string): Promise<Page | null> => {
  if (!estUnChemin(chemin)) return null;

  const type = await trouverLeType(chemin);
  if (!type) return null;

  // Vide quand le contenu n'est pas publié : son adresse existe, pas sa page
  const [contenu] = await demander(`/api/${type.collection}`, [['filters[url_alias][url_path][$eq]', chemin], ...type.parametres]);
  if (contenu === undefined) return null;

  const page = type.lire(contenu, lireLaConfiguration().adresse);
  if (page === null) throw new Error(`Contenu inattendu dans la réponse de Strapi (${type.collection})`);
  return page;
});

export type PagePubliee = { chemin: string; modifieLe: string | null; type: TypeDePage };

function lireUnePagePubliee(brut: Record<string, unknown>, type: TypeDePage): PagePubliee | null {
  const chemin = lireLAlias(brut.url_alias)?.href;
  // Une adresse que lireLaPage refuse répondrait 404 : elle n'a pas sa place dans le plan
  return chemin !== undefined && estUnChemin(chemin) ? { chemin, modifieLe: lireUnTexte(brut.updatedAt), type } : null;
}

/** Toutes les pages publiées des types que le site affiche. Une panne est une erreur, jamais une liste incomplète. */
export async function lireLesPagesPubliees(): Promise<PagePubliee[]> {
  const pages: PagePubliee[] = [];
  for (const type of TYPES_DE_PAGE.values()) {
    let lot: unknown[];
    let numero = 1;
    do {
      lot = await demander(`/api/${type.collection}`, [
        ...champs('fields', ['updatedAt']),
        ...champs('populate[url_alias][fields]', ['url_path']),
        // Sans ordre fixe, une entrée pourrait manquer d'une page à l'autre
        ['sort', 'documentId'],
        ['pagination[page]', String(numero++)],
        ['pagination[pageSize]', String(TAILLE_DE_PAGE)],
      ]);
      pages.push(...lireChaque(lot, (brut) => lireUnePagePubliee(brut, type)));
    } while (lot.length === TAILLE_DE_PAGE);
  }
  return pages;
}
