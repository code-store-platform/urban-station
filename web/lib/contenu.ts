/** Ce que plusieurs types de page ont en commun : images, blocs de texte et référencement. */
import { estUnObjet, lireChaque, lireUneListe, lireUnTexte } from './gardes';
import { type LienSaisi, lireUnLien, lireUnLienExterne } from './lien';
import { lireUneVideoHebergee, type VideoHebergee } from './video';

export type Image = { url: string; alt: string; largeur: number; hauteur: number };

export type Bouton = { libelle: string; lien: LienSaisi };

export type Video =
  | { type: 'fichier'; url: string }
  | ({ type: 'hebergee' } & VideoHebergee)
  | { type: 'lien'; lien: LienSaisi; domaine: string };

export type Bloc =
  | { type: 'texte-riche'; cle: string; noeuds: unknown[] }
  | { type: 'image'; cle: string; image: Image; legende: string | null }
  | { type: 'citation'; cle: string; texte: string; auteur: string | null; fonction: string | null }
  | { type: 'appel'; cle: string; titre: string | null; texte: string | null; bouton: Bouton | null }
  | { type: 'video'; cle: string; video: Video; legende: string | null }
  | { type: 'galerie'; cle: string; images: Image[]; legende: string | null };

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
  ...champs('populate[contenu][on][blocs.appel-a-l-action][fields]', ['titre', 'texte', 'libelleBouton', 'lien']),
  ...champs('populate[contenu][on][blocs.video][fields]', ['url', 'legende']),
  ...champs('populate[contenu][on][blocs.video][populate][fichier][fields]', ['url', 'mime']),
  ...champs('populate[contenu][on][blocs.galerie][fields]', ['legende']),
  ...champs('populate[contenu][on][blocs.galerie][populate][medias][fields]', CHAMPS_IMAGE),
];

/** L'adresse complète d'un média du type demandé, ou null s'il ne vient pas du dossier des médias de Strapi. */
function lireLAdresseDUnMedia({ url, mime }: Record<string, unknown>, type: 'image' | 'video', adresseDeStrapi: string): string | null {
  if (typeof mime !== 'string' || !mime.startsWith(`${type}/`)) return null;
  if (typeof url !== 'string' || !URL.canParse(url, adresseDeStrapi)) return null;
  const { href, origin, pathname } = new URL(url, adresseDeStrapi);
  return origin === new URL(adresseDeStrapi).origin && pathname.startsWith('/uploads/') ? href : null;
}

/** Null pour une vidéo, ou sans dimensions : next/image en a besoin pour réserver la place. */
export function lireUneImage(brut: unknown, adresseDeStrapi: string): Image | null {
  if (!estUnObjet(brut)) return null;
  const { alternativeText, width, height } = brut;
  const url = lireLAdresseDUnMedia(brut, 'image', adresseDeStrapi);
  if (url === null) return null;
  if (typeof width !== 'number' || typeof height !== 'number') return null;
  return {
    url,
    alt: lireUnTexte(alternativeText) ?? '',
    largeur: width,
    hauteur: height,
  };
}

/** Null s'il manque le libellé ou le lien, ou si le lien n'est pas sûr. */
export function lireUnBouton({ libelleBouton, lien: url }: Record<string, unknown>): Bouton | null {
  const libelle = lireUnTexte(libelleBouton);
  const lien = lireUnLien(url);
  return libelle !== null && lien !== null ? { libelle, lien } : null;
}

/** Le fichier passe avant l'adresse : il est à nous, sans tiers. */
function lireUneVideo({ fichier, url }: Record<string, unknown>, adresseDeStrapi: string): Video | null {
  const adresse = estUnObjet(fichier) ? lireLAdresseDUnMedia(fichier, 'video', adresseDeStrapi) : null;
  if (adresse !== null) return { type: 'fichier', url: adresse };
  const externe = lireUnLienExterne(url);
  if (externe === null) return null;
  const hebergee = lireUneVideoHebergee(externe.lien.href);
  return hebergee ? { type: 'hebergee', ...hebergee } : { type: 'lien', ...externe };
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
    case 'blocs.appel-a-l-action': {
      const [titre, texte, bouton] = [lireUnTexte(brut.titre), lireUnTexte(brut.texte), lireUnBouton(brut)];
      return titre === null && texte === null && bouton === null ? null : { type: 'appel', cle, titre, texte, bouton };
    }
    case 'blocs.video': {
      const video = lireUneVideo(brut, adresseDeStrapi);
      return video && { type: 'video', cle, video, legende: lireUnTexte(brut.legende) };
    }
    case 'blocs.galerie': {
      const images = lireChaque(brut.medias, (media) => lireUneImage(media, adresseDeStrapi));
      return images.length === 0 ? null : { type: 'galerie', cle, images, legende: lireUnTexte(brut.legende) };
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
