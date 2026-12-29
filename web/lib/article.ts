/** Un article tel que le site l'affiche, lu champ par champ dans la réponse de Strapi. */
import { estUnObjet, lireUneListe, lireUnTexte } from './gardes';

export type Image = { url: string; alt: string; largeur: number; hauteur: number };

export type Bloc =
  | { type: 'texte-riche'; cle: string; noeuds: unknown[] }
  | { type: 'image'; cle: string; image: Image; legende: string | null }
  | { type: 'citation'; cle: string; texte: string; auteur: string | null; fonction: string | null };

export type Article = {
  titre: string;
  sousTitre: string | null;
  datePublication: string | null;
  rubriques: string[];
  mediaPrincipal: Image | null;
  metaTitre: string | null;
  metaDescription: string | null;
  blocs: Bloc[];
};

const CHAMPS_IMAGE = ['url', 'alternativeText', 'width', 'height', 'mime'];

const champs = (prefixe: string, noms: string[]): [string, string][] =>
  noms.map((nom, rang) => [`${prefixe}[${rang}]`, nom]);

/** Champs demandés à Strapi : seulement ceux que lit lireUnArticle. */
export const PARAMETRES_ARTICLE: [string, string][] = [
  ...champs('fields', ['titre', 'sousTitre', 'datePublication']),
  ...champs('populate[mediaPrincipal][fields]', CHAMPS_IMAGE),
  ...champs('populate[rubriques][fields]', ['nom']),
  ...champs('populate[seo][fields]', ['metaTitre', 'metaDescription']),
  ['populate[contenu][on][blocs.texte-riche]', 'true'],
  ['populate[contenu][on][blocs.citation]', 'true'],
  ...champs('populate[contenu][on][blocs.image][populate][image][fields]', CHAMPS_IMAGE),
];

/** Null pour une vidéo, ou sans dimensions : next/image en a besoin pour réserver la place. */
function lireUneImage(brut: unknown, adresseDeStrapi: string): Image | null {
  if (!estUnObjet(brut)) return null;
  const { url, alternativeText, width, height, mime } = brut;
  if (typeof url !== 'string' || !URL.canParse(url, adresseDeStrapi)) return null;
  if (typeof mime !== 'string' || !mime.startsWith('image/')) return null;
  if (typeof width !== 'number' || typeof height !== 'number') return null;
  return {
    url: new URL(url, adresseDeStrapi).href,
    alt: lireUnTexte(alternativeText) ?? '',
    largeur: width,
    hauteur: height,
  };
}

function lireUnBloc(brut: unknown, rang: number, adresseDeStrapi: string): Bloc | null {
  if (!estUnObjet(brut)) return null;
  const cle = String(rang);
  switch (brut.__component) {
    case 'blocs.texte-riche':
      return { type: 'texte-riche', cle, noeuds: lireUneListe(brut.texte) };
    case 'blocs.image': {
      const image = lireUneImage(brut.image, adresseDeStrapi);
      return image && { type: 'image', cle, image, legende: lireUnTexte(brut.legende) };
    }
    case 'blocs.citation': {
      const texte = lireUnTexte(brut.texte);
      return texte === null
        ? null
        : { type: 'citation', cle, texte, auteur: lireUnTexte(brut.auteur), fonction: lireUnTexte(brut.fonction) };
    }
    // Un bloc que le site ne connaît pas encore ne doit pas casser la page
    default:
      return null;
  }
}

/** Null si la réponse n'est pas un article : le titre est le seul champ indispensable. */
export function lireUnArticle(brut: unknown, adresseDeStrapi: string): Article | null {
  if (!estUnObjet(brut)) return null;
  const titre = lireUnTexte(brut.titre);
  if (titre === null) return null;
  const seo = estUnObjet(brut.seo) ? brut.seo : {};
  const date = lireUnTexte(brut.datePublication);
  return {
    titre,
    sousTitre: lireUnTexte(brut.sousTitre),
    datePublication: date !== null && !Number.isNaN(Date.parse(date)) ? date : null,
    rubriques: lireUneListe(brut.rubriques)
      .map((rubrique) => (estUnObjet(rubrique) ? lireUnTexte(rubrique.nom) : null))
      .filter((nom) => nom !== null),
    mediaPrincipal: lireUneImage(brut.mediaPrincipal, adresseDeStrapi),
    metaTitre: lireUnTexte(seo.metaTitre),
    metaDescription: lireUnTexte(seo.metaDescription),
    blocs: lireUneListe(brut.contenu)
      .map((bloc, rang) => lireUnBloc(bloc, rang, adresseDeStrapi))
      .filter((bloc) => bloc !== null),
  };
}
