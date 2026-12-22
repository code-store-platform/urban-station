import type { Core } from '@strapi/strapi';
import { calculerPositionsEtLiens, installerVuesAcces } from './acces';
import { exposerLaRechercheDesAcces } from './acces-recherche';
import { organiserLeMenu, passerEnFrancais } from './administration';
import { installerVueArticles, suivreRubriquesEtLieux } from './articles';
import { amorcerLeCatalogue, installerVuesCatalogue } from './catalogue';
import { brancherDonneesStructurees } from './donnees-structurees';
import { daterLaPublication, refuserLesTemoignagesSansAccord } from './publication';
import { brancherSynchronisationSeo, installerVuesSeo } from './referencement';
import { ouvrirLeFiltreParAuteur } from './roles';
import { exposerLesSauvegardes, programmerLesSauvegardes } from './sauvegardes';
import { exposerLaRegeneration, figerLesUrl, installerLesPatterns } from './urls';

export default {
  /** Traitements branchés sur l'enregistrement des contenus, et routes de l'administration. */
  register({ strapi }: { strapi: Core.Strapi }) {
    // Lieux : données structurées (JSON-LD) recalculées après tous les autres traitements
    // de l'enregistrement, d'où sa place en tête : le premier branché s'exécute en dernier.
    brancherDonneesStructurees(strapi);
    // Méta-titre et image de partage recopiés depuis le contenu tant que l'option est activée
    brancherSynchronisationSeo(strapi);
    // URL des pages (Webtools) : figées à la création, régénérées seulement à la demande
    figerLesUrl(strapi);
    exposerLaRegeneration(strapi);
    // Articles : date de publication posée à la première publication, puis conservée
    daterLaPublication(strapi);
    // Témoignages : pas de publication sans l'accord de leur auteur
    refuserLesTemoignagesSansAccord(strapi);
    // Articles : rubriques et lieux recopiés en texte, pour la liste de l'administration
    suivreRubriquesEtLieux(strapi);
    // Lieux : position de l'adresse, liens Google Maps et recherche des accès (OpenStreetMap)
    calculerPositionsEtLiens(strapi);
    exposerLaRechercheDesAcces(strapi);
    // Page Paramètres > Sauvegardes : sauvegarder la base, revenir en arrière
    exposerLesSauvegardes(strapi);
  },

  /**
   * Réglages posés au démarrage. Chacun ne s'applique qu'une fois, ou sur une base vide :
   * ce qui est modifié ensuite dans l'administration n'est jamais écrasé.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    // Avant toute création de contenu, pour que les URL suivent les bons patterns.
    await installerLesPatterns(strapi);
    await amorcerLeCatalogue(strapi);

    await installerVuesSeo(strapi);
    await installerVueArticles(strapi);
    await installerVuesAcces(strapi);
    await installerVuesCatalogue(strapi);
    await organiserLeMenu(strapi);

    // Filtre « Auteur » de la liste : les rôles Éditeur et Auteur peuvent lire les utilisateurs
    await ouvrirLeFiltreParAuteur(strapi);
    await passerEnFrancais(strapi);

    // Base sauvegardée chaque nuit : 7 jours, puis 4 semaines
    await programmerLesSauvegardes(strapi);
  },
};
