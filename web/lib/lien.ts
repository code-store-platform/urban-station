/** Contrôle des liens saisis dans Strapi, avant leur rendu. */
const PROTOCOLES = ['http:', 'https:', 'mailto:', 'tel:'];
/** Pour un lien vers un autre site : il ne reçoit ni notre page, ni son adresse. */
export const REL_EXTERNE = 'noopener noreferrer';
const SITE = 'https://site.invalid';

export type LienSaisi = { href: string; rel?: string };

/** Les attributs d'un lien, ou null si son adresse n'est pas sûre (javascript:, //autre-site...). */
export function lireUnLien(url: unknown): LienSaisi | null {
  if (typeof url !== 'string') return null;
  if (url.startsWith('/')) {
    // Résolue comme le ferait un navigateur : « //site » ou « /\site » mènent ailleurs
    return URL.canParse(url, SITE) && new URL(url, SITE).origin === SITE ? { href: url } : null;
  }
  if (!URL.canParse(url)) return null;
  const { protocol } = new URL(url);
  if (!PROTOCOLES.includes(protocol)) return null;
  return protocol.startsWith('http') ? { href: url, rel: REL_EXTERNE } : { href: url };
}
