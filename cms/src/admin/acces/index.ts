import type { StrapiApp } from '@strapi/strapi/admin';
import { modifierLesPanneaux } from '../outils';
import { PanneauAcces } from './PanneauAcces';

/** Ajoute le panneau « Comment s'y rendre » dans la colonne de droite de la fiche d'un lieu. */
export const installerPanneauAcces = (app: StrapiApp) => modifierLesPanneaux(app, (panneaux) => [...panneaux, PanneauAcces]);
