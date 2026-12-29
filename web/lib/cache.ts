/** Le cache des lectures de Strapi : allumé par CACHE_SECRET, vidé par `app/cache/route.ts`. */
import 'server-only';

/** Une seule étiquette pour toutes les lectures : un contenu peut apparaître dans la page d'un autre. */
export const ETIQUETTE_STRAPI = 'strapi';

/** Null sans secret, donc sans webhook pour vider le cache : garder une lecture cacherait alors les publications. */
export const lireLeSecretDuCache = () => process.env.CACHE_SECRET?.trim() || null;
