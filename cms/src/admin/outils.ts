import type { StrapiApp } from '@strapi/strapi/admin';

/** Petites fonctions partagées par nos ajouts à l'administration. */

/** Adresse complète d'un fichier de la médiathèque (enregistrée relative au serveur Strapi). */
export const adresseDuMedia = (url: string) =>
  url.startsWith('/') ? `${(window as unknown as { strapi?: { backendURL?: string } }).strapi?.backendURL ?? ''}${url}` : url;

/** Message renvoyé par le serveur, sinon le texte par défaut. */
export const messageDErreur = (erreur: unknown, defaut: string) =>
  (erreur as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || defaut;

type Panneau = (...args: any[]) => unknown;

/** Modifie les panneaux de la colonne de droite des fiches (API du Content Manager, absente de ses types). */
export const modifierLesPanneaux = (app: StrapiApp, modifier: (panneaux: Panneau[]) => Panneau[]) => {
  const contentManager = app.getPlugin('content-manager') as unknown as {
    apis: { addEditViewSidePanel: (modifier: (panneaux: Panneau[]) => Panneau[]) => void };
  };
  contentManager.apis.addEditViewSidePanel(modifier);
};
