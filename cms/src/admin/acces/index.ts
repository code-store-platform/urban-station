import type { StrapiApp } from '@strapi/strapi/admin';
import { PanneauAcces } from './PanneauAcces';

type Panneau = (...args: any[]) => unknown;

/** Ajoute le panneau « Comment s'y rendre » dans la colonne de droite de la fiche d'un lieu. */
export const installerPanneauAcces = (app: StrapiApp) => {
  const contentManager = app.getPlugin('content-manager') as unknown as {
    apis: { addEditViewSidePanel: (modifier: (panneaux: Panneau[]) => Panneau[]) => void };
  };
  contentManager.apis.addEditViewSidePanel((panneaux) => [...panneaux, PanneauAcces]);
};
