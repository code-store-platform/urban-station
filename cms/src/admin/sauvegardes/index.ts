import type { StrapiApp } from '@strapi/strapi/admin';

/** Droit déclaré par src/sauvegardes.ts. */
export const DROIT = [{ action: 'api::sauvegardes.gerer', subject: null }];

/** Ajoute la page Paramètres > Sauvegardes, visible de ceux qui en ont le droit. */
export const installerPageSauvegardes = (app: StrapiApp) =>
  app.addSettingsLink('global', {
    id: 'sauvegardes',
    to: 'sauvegardes',
    intlLabel: { id: 'urban-station.sauvegardes', defaultMessage: 'Sauvegardes' },
    Component: () => import('./PageSauvegardes'),
    permissions: DROIT,
  });
