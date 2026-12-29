/** Ce que plusieurs types de page ont en commun : images, blocs de texte et référencement. */
import { estUnObjet, lireUneListe, lireUnTexte } from './gardes';

export type Image = { url: string; alt: string; largeur: number; hauteur: number };

export type Bloc =
  | { type: 'texte-riche'; cle: string; noeuds: unknown[] }
  | { type: 'image'; cle: string; image: Image; legende: string | null }
  | { type: 'citation'; cle: string; texte: string; auteur: string | null; fonction: string | null };

export type Referencement = { metaTitre: string | null; metaDescription: string | null; imagePartage: Image | null };

export const CHAMPS_IMAGE = ['url', 'alternativeText', 'width', 'height', 'mime'];

export const champs = (prefixe: string, noms: string[]): [string, string][] =>
  noms.map((nom, rang) => [`${prefixe}[${rang}]`, nom]);

/** Champs que lisent lireLeReferencement et lireUnBloc. */
export const PARAMETRES_COMMUNS: [string, string][] = [
  ...champs('populate[seo][fields]', ['metaTitre', 'metaDescription']),
  ...champs('populate[seo][populate][imagePartage][fields]', CHAMPS_IMAGE),
  ['populate[contenu][on][blocs.texte-riche]', 'true'],
  ['populate[contenu][on][blocs.citation]', 'true'],
  ...champs('populate[contenu][on][blocs.image][populate][image][fields]', CHAMPS_IMAGE),
];

/** Null pour une vidéo, ou sans dimensions : next/image en a besoin pour réserver la place. */
export function lireUneImage(brut: unknown, adresseDeStrapi: string): Image | null {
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

export function lireUnBloc(brut: Record<string, unknown>, rang: number, adresseDeStrapi: string): Bloc | null {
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

export function lireLeReferencement(brut: unknown, adresseDeStrapi: string): Referencement {
  const seo = estUnObjet(brut) ? brut : {};
  return {
    metaTitre: lireUnTexte(seo.metaTitre),
    metaDescription: lireUnTexte(seo.metaDescription),
    imagePartage: lireUneImage(seo.imagePartage, adresseDeStrapi),
  };
}
