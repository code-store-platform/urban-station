/**
 * Webtools : droits vérifiés sur ses routes d'administration.
 *
 * Le plugin déclare des droits (Paramètres > Rôles > Plugins > Webtools) et masque ses
 * pages à ceux qui ne les ont pas, mais ses routes ne les contrôlent pas : sans ce fichier,
 * tout compte connecté, même Auteur, pourrait modifier ou supprimer les URL et les patterns.
 *
 * Une route inconnue (nouvelle version du plugin) demande par défaut le droit sur la liste des URL.
 */

/** Ouvertes à tout compte connecté : l'URL d'une fiche (panneau « URL »), les noms des types et des langues. */
const LIBRES = /^\/(url-alias\/findFrom$|info\/)/;

const droitPour = (chemin: string) => (chemin.startsWith('/url-pattern/') ? 'plugin::webtools.settings.patterns' : 'plugin::webtools.settings.list');

type Route = { path: string; config?: { policies?: unknown[] } };

export default (plugin: { routes: { admin: { routes: Route[] } } }) => {
  for (const route of plugin.routes.admin.routes) {
    if (LIBRES.test(route.path)) continue;
    route.config = { ...route.config, policies: [{ name: 'admin::hasPermissions', config: { actions: [droitPour(route.path)] } }] };
  }
  return plugin;
};
