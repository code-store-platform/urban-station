/** Un article tel que le site l'affiche, lu champ par champ dans la réponse de Strapi. */
import { type Bloc, CHAMPS_IMAGE, champs, type Image, lireLeReferencement, lireUnBloc, lireUneImage, PARAMETRES_COMMUNS, type Referencement } from './contenu';
import { estUnObjet, lireChaque, lireLesNoms, lireUnTexte } from './gardes';
import { type LienSaisi, lireLeCheminDUnePage, lireUnLienExterne } from './lien';

export type Source = { titre: string; lien: LienSaisi | null; domaine: string | null };

/** Ce qui accompagne le texte : son résumé, puis ce qu'il faut en retenir. Une partie vide ne s'affiche pas. */
export type Geo = {
  resume: string | null;
  pointsCles: string[];
  faq: { question: string; reponse: string }[];
  sources: Source[];
};

export type ArticleLie = Pick<Article, 'titre' | 'sousTitre' | 'rubriques' | 'mediaPrincipal'> & { chemin: string };

export type Article = Referencement & {
  type: 'article';
  titre: string;
  sousTitre: string | null;
  datePublication: string | null;
  /** Null si elle ne suit pas la publication : il n'y a alors rien à annoncer. */
  dateMiseAJour: string | null;
  rubriques: string[];
  mediaPrincipal: Image | null;
  geo: Geo;
  blocs: Bloc[];
  articlesLies: ArticleLie[];
};

/** Champs demandés à Strapi : seulement ceux que lit lireUnArticle. */
export const PARAMETRES_ARTICLE: [string, string][] = [
  ...champs('fields', ['titre', 'sousTitre', 'datePublication']),
  ...champs('populate[mediaPrincipal][fields]', CHAMPS_IMAGE),
  ...champs('populate[rubriques][fields]', ['nom']),
  ...champs('populate[geo][fields]', ['resume', 'dateMiseAJour']),
  ...champs('populate[geo][populate][pointsCles][fields]', ['texte']),
  ...champs('populate[geo][populate][faq][fields]', ['question', 'reponse']),
  ...champs('populate[geo][populate][sources][fields]', ['titre', 'url']),
  ...champs('populate[articlesLies][fields]', ['titre', 'sousTitre']),
  ...champs('populate[articlesLies][populate][mediaPrincipal][fields]', CHAMPS_IMAGE),
  ...champs('populate[articlesLies][populate][rubriques][fields]', ['nom']),
  ...champs('populate[articlesLies][populate][url_alias][fields]', ['url_path']),
  ...PARAMETRES_COMMUNS,
];

function lireUneDate(brut: unknown): string | null {
  const date = lireUnTexte(brut);
  return date !== null && !Number.isNaN(Date.parse(date)) ? date : null;
}

function lireUneSource(brut: Record<string, unknown>): Source | null {
  const titre = lireUnTexte(brut.titre);
  if (titre === null) return null;
  // Une source est une page d'un autre site : un courriel ou une page du nôtre est citée sans lien
  return { titre, ...(lireUnLienExterne(brut.url) ?? { lien: null, domaine: null }) };
}

/** Une saisie répétée n'est affichée qu'une fois : le texte, la question ou le titre sert aussi de clé à la page. */
const sansDoublons = <T>(liste: T[], cle: (element: T) => string) =>
  liste.filter((element, rang) => liste.findIndex((autre) => cle(autre) === cle(element)) === rang);

const lireLeGeo = (geo: Record<string, unknown>): Geo => ({
  resume: lireUnTexte(geo.resume),
  pointsCles: sansDoublons(
    lireChaque(geo.pointsCles, ({ texte }) => lireUnTexte(texte)),
    (texte) => texte,
  ),
  faq: sansDoublons(
    lireChaque(geo.faq, (brut) => {
      const [question, reponse] = [lireUnTexte(brut.question), lireUnTexte(brut.reponse)];
      return question !== null && reponse !== null ? { question, reponse } : null;
    }),
    ({ question }) => question,
  ),
  sources: sansDoublons(lireChaque(geo.sources, lireUneSource), ({ titre }) => titre),
});

/** Null sans titre ou sans adresse : un article lié illisible disparaît, la page reste. */
function lireUnArticleLie(brut: Record<string, unknown>, adresseDeStrapi: string): ArticleLie | null {
  const titre = lireUnTexte(brut.titre);
  const chemin = lireLeCheminDUnePage(brut.url_alias);
  if (titre === null || chemin === null) return null;
  return {
    titre,
    sousTitre: lireUnTexte(brut.sousTitre),
    chemin,
    rubriques: lireLesNoms(brut.rubriques),
    mediaPrincipal: lireUneImage(brut.mediaPrincipal, adresseDeStrapi),
  };
}

/** Null si la réponse n'est pas un article : le titre est le seul champ indispensable. */
export function lireUnArticle(brut: unknown, adresseDeStrapi: string): Article | null {
  if (!estUnObjet(brut)) return null;
  const titre = lireUnTexte(brut.titre);
  if (titre === null) return null;
  const geo = estUnObjet(brut.geo) ? brut.geo : {};
  const datePublication = lireUneDate(brut.datePublication);
  const dateMiseAJour = lireUneDate(geo.dateMiseAJour);
  const misAJour = datePublication !== null && dateMiseAJour !== null && Date.parse(dateMiseAJour) > Date.parse(datePublication);
  return {
    type: 'article',
    titre,
    sousTitre: lireUnTexte(brut.sousTitre),
    datePublication,
    dateMiseAJour: misAJour ? dateMiseAJour : null,
    rubriques: lireLesNoms(brut.rubriques),
    mediaPrincipal: lireUneImage(brut.mediaPrincipal, adresseDeStrapi),
    ...lireLeReferencement(brut.seo, adresseDeStrapi),
    geo: lireLeGeo(geo),
    blocs: lireChaque(brut.contenu, (bloc, rang) => lireUnBloc(bloc, rang, adresseDeStrapi)),
    articlesLies: lireChaque(brut.articlesLies, (article) => lireUnArticleLie(article, adresseDeStrapi)),
  };
}
