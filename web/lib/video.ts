/** Reconnaît une vidéo YouTube ou Vimeo dans une adresse saisie, et n'en garde que l'id : nos adresses sont construites à partir de lui. */

export type VideoHebergee = { hebergeur: keyof typeof HEBERGEURS; id: string };

const HEBERGEURS = {
  YouTube: { lecteur: 'https://www.youtube-nocookie.com/embed/', page: 'https://www.youtube.com/watch?v=' },
  Vimeo: { lecteur: 'https://player.vimeo.com/video/', page: 'https://vimeo.com/' },
};

const HOTES_YOUTUBE = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'];
const HOTES_VIMEO = ['vimeo.com', 'www.vimeo.com'];

const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
const ID_VIMEO = /^\d{1,12}$/;

const premier = (texte: string, motif: RegExp) => motif.exec(texte)?.[1] ?? '';

/** Ce qui est à la place de l'id, encore à contrôler. */
function chercherLId({ host, pathname, searchParams }: URL): VideoHebergee | null {
  if (host === 'youtu.be') return { hebergeur: 'YouTube', id: premier(pathname, /^\/([^/]+)\/?$/) };
  if (HOTES_YOUTUBE.includes(host)) {
    const id = pathname === '/watch' ? searchParams.get('v') : premier(pathname, /^\/(?:embed|shorts|live)\/([^/]+)\/?$/);
    return { hebergeur: 'YouTube', id: id ?? '' };
  }
  // Une vidéo Vimeo non répertoriée a une clé (« /id/clé » ou « ?h=clé ») : sans elle, notre lecteur serait refusé
  if (searchParams.has('h')) return null;
  if (HOTES_VIMEO.includes(host)) return { hebergeur: 'Vimeo', id: premier(pathname, /^\/([^/]+)\/?$/) };
  if (host === 'player.vimeo.com') return { hebergeur: 'Vimeo', id: premier(pathname, /^\/video\/([^/]+)\/?$/) };
  return null;
}

/** Null pour un autre site, ou une page de l'hébergeur qui n'est pas une vidéo. */
export function lireUneVideoHebergee(adresse: string): VideoHebergee | null {
  if (!URL.canParse(adresse)) return null;
  const url = new URL(adresse);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const video = chercherLId(url);
  if (video === null) return null;
  return (video.hebergeur === 'YouTube' ? ID_YOUTUBE : ID_VIMEO).test(video.id) ? video : null;
}

/** Le lecteur n'est chargé qu'au clic du visiteur : la lecture démarre aussitôt, sans un second clic. */
export const adresseDuLecteur = ({ hebergeur, id }: VideoHebergee) => `${HEBERGEURS[hebergeur].lecteur}${id}?autoplay=1`;
export const adresseDeLaPage = ({ hebergeur, id }: VideoHebergee) => HEBERGEURS[hebergeur].page + id;
