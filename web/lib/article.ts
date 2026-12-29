/** Un article tel que le site l'affiche, lu champ par champ dans la réponse de Strapi. */
import { type Bloc, CHAMPS_IMAGE, champs, type Image, lireLeReferencement, lireUnBloc, lireUneImage, PARAMETRES_COMMUNS, type Referencement } from './contenu';
import { estUnObjet, lireChaque, lireLesNoms, lireUnTexte } from './gardes';

export type Article = Referencement & {
  type: 'article';
  titre: string;
  sousTitre: string | null;
  datePublication: string | null;
  rubriques: string[];
  mediaPrincipal: Image | null;
  blocs: Bloc[];
};

/** Champs demandés à Strapi : seulement ceux que lit lireUnArticle. */
export const PARAMETRES_ARTICLE: [string, string][] = [
  ...champs('fields', ['titre', 'sousTitre', 'datePublication']),
  ...champs('populate[mediaPrincipal][fields]', CHAMPS_IMAGE),
  ...champs('populate[rubriques][fields]', ['nom']),
  ...PARAMETRES_COMMUNS,
];

/** Null si la réponse n'est pas un article : le titre est le seul champ indispensable. */
export function lireUnArticle(brut: unknown, adresseDeStrapi: string): Article | null {
  if (!estUnObjet(brut)) return null;
  const titre = lireUnTexte(brut.titre);
  if (titre === null) return null;
  const date = lireUnTexte(brut.datePublication);
  return {
    type: 'article',
    titre,
    sousTitre: lireUnTexte(brut.sousTitre),
    datePublication: date !== null && !Number.isNaN(Date.parse(date)) ? date : null,
    rubriques: lireLesNoms(brut.rubriques),
    mediaPrincipal: lireUneImage(brut.mediaPrincipal, adresseDeStrapi),
    ...lireLeReferencement(brut.seo, adresseDeStrapi),
    blocs: lireChaque(brut.contenu, (bloc, rang) => lireUnBloc(bloc, rang, adresseDeStrapi)),
  };
}
