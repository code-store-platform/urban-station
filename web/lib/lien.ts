/** Contrôle des liens saisis dans Strapi, avant leur rendu. */
import { estUnObjet, lireUneListe } from './gardes';

const PROTOCOLES = ['http:', 'https:', 'mailto:', 'tel:'];
/** Pour un lien vers un autre site : il ne reçoit ni notre page, ni son adresse. */
export const REL_EXTERNE = 'noopener noreferrer';
const SITE = 'https://site.invalid';

export type LienSaisi = { href: string; rel?: string };

/** Les attributs d'un lien, ou null si son adresse n'est pas sûre (javascript:, //autre-site...). */
export function lireUnLien(saisie: unknown): LienSaisi | null {
  if (typeof saisie !== 'string') return null;
  // Une espace collée avec l'adresse ne doit pas faire disparaître le lien
  const url = saisie.trim();
  if (url.startsWith('/')) {
    // Résolue comme le ferait un navigateur : « //site » ou « /\site » mènent ailleurs
    return URL.canParse(url, SITE) && new URL(url, SITE).origin === SITE ? { href: url } : null;
  }
  if (!URL.canParse(url)) return null;
  const { protocol } = new URL(url);
  if (!PROTOCOLES.includes(protocol)) return null;
  return protocol.startsWith('http') ? { href: url, rel: REL_EXTERNE } : { href: url };
}

/** Un lien vers une page web d'un autre site, avec le domaine à afficher. Null pour un courriel ou une page du nôtre. */
export function lireUnLienExterne(url: unknown): { lien: LienSaisi; domaine: string } | null {
  const lien = lireUnLien(url);
  if (lien === null || !/^https?:/i.test(lien.href)) return null;
  return { lien, domaine: new URL(lien.href).hostname.replace(/^www\./, '') };
}

const LONGUEUR_MAX = 500;
/** Un chemin simple : ni page d'accueil, ni caractère encodé, ni paramètre. */
const CHEMIN = /^(\/[A-Za-z0-9_-]+)+$/;
export const estUnChemin = (chemin: string) => chemin.length <= LONGUEUR_MAX && CHEMIN.test(chemin);

/** L'adresse d'une page appartient à Webtools : celle de son premier alias. */
export const lireLAlias = (brut: unknown): LienSaisi | null => {
  const [alias] = lireUneListe(brut);
  return estUnObjet(alias) ? lireUnLien(alias.url_path) : null;
};

/** Le chemin d'une page du site, ou null si le site le refuserait et répondrait 404. */
export function lireLeCheminDUnePage(alias: unknown): string | null {
  const chemin = lireLAlias(alias)?.href;
  return chemin !== undefined && estUnChemin(chemin) ? chemin : null;
}
