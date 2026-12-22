import type { StrapiApp } from '@strapi/strapi/admin';
import { installerPanneauAcces } from './acces';
import { installerListeDesArticles } from './articles';
import { installerPageSauvegardes } from './sauvegardes';
import { libellesDesChamps, traductionsStrapi, traductionsWebtools } from './traductions';
import { installerPanneauUrl } from './url';

// Strapi ouvre l'admin en anglais tant qu'aucune langue n'est mémorisée dans le
// navigateur. On mémorise donc le français à la première visite : la page de
// connexion et tout nouveau compte arrivent directement en français. Un choix
// fait ensuite dans Profil > Langue de l'interface reste prioritaire.
const CLE_LANGUE = 'strapi-admin-language';
try {
  if (!window.localStorage.getItem(CLE_LANGUE)) {
    window.localStorage.setItem(CLE_LANGUE, 'fr');
  }
} catch {
  // Stockage local indisponible (navigation privée stricte) : Strapi garde son comportement par défaut.
}

export default {
  config: {
    locales: ['fr'],
    translations: {
      fr: { ...traductionsStrapi, ...traductionsWebtools, ...libellesDesChamps },
      // Les libellés des champs restent en français même si quelqu'un passe
      // son interface en anglais : ils décrivent le contenu, pas l'outil.
      en: { ...libellesDesChamps },
    },
  },
  bootstrap(app: StrapiApp) {
    // Fiche d'un contenu : URL en lecture seule et bouton « Régénérer l'URL »
    installerPanneauUrl(app);
    // Liste des articles : vignettes, filtres par rubrique et par lieu
    installerListeDesArticles(app);
    // Fiche d'un lieu : « Comment s'y rendre », recherche des accès autour de l'adresse
    installerPanneauAcces(app);
    // Paramètres > Sauvegardes : sauvegarder la base, revenir en arrière
    installerPageSauvegardes(app);
  },
};
