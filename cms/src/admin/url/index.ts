import type { StrapiApp } from '@strapi/strapi/admin';
import { PanneauUrl } from './PanneauUrl';

type Panneau = (...args: any[]) => unknown;

/**
 * Remplace, dans la fiche d'un contenu, le panneau d'origine de Webtools (URL
 * modifiable à la main) par le nôtre (URL en lecture seule + « Régénérer l'URL »).
 *
 * Webtools n'exporte pas son panneau : on le reconnaît à l'adresse de son API,
 * présente dans son code source. Si une future version de Webtools n'était plus
 * reconnue, son panneau réapparaîtrait à côté du nôtre et un avertissement
 * s'afficherait dans la console du navigateur.
 */
export const installerPanneauUrl = (app: StrapiApp) => {
  const contentManager = app.getPlugin('content-manager') as unknown as {
    apis: { addEditViewSidePanel: (modifier: (panneaux: Panneau[]) => Panneau[]) => void };
  };
  contentManager.apis.addEditViewSidePanel((panneaux) => {
    const autres = panneaux.filter((panneau) => !/webtools\/url-alias|webtoolsSidePanel/.test(String(panneau)));
    if (autres.length === panneaux.length) {
      console.warn("Urban Station : le panneau d'URL de Webtools n'a pas été reconnu, il reste affiché.");
    }
    return [...autres, PanneauUrl];
  });
};
