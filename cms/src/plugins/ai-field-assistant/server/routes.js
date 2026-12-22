'use strict';

/**
 * Routes d'administration (préfixe /ai-field-assistant), réservées aux utilisateurs
 * connectés à l'admin et contrôlées par les droits du plugin :
 *   settings.read / settings.update  fournisseurs, clés, modèles et limites
 *   regles.read / regles.update      bibliothèque de règles
 *   use                              boutons de génération dans le Content Manager
 */

const droit = (...actions) => ({
  policies: ['admin::isAuthenticatedAdmin', { name: 'admin::hasPermissions', config: { actions: actions.map((a) => `plugin::ai-field-assistant.${a}`) } }],
});

module.exports = {
  admin: {
    type: 'admin',
    routes: [
      { method: 'GET', path: '/reglages', handler: 'reglages.lire', config: droit('settings.read') },
      { method: 'PUT', path: '/reglages', handler: 'reglages.enregistrer', config: droit('settings.update') },
      { method: 'POST', path: '/reglages/tester', handler: 'reglages.tester', config: droit('settings.update') },
      { method: 'POST', path: '/reglages/modeles', handler: 'reglages.modeles', config: droit('settings.update') },
      { method: 'GET', path: '/regles', handler: 'regles.lister', config: droit('regles.read') },
      { method: 'POST', path: '/regles', handler: 'regles.creer', config: droit('regles.update') },
      { method: 'PUT', path: '/regles/:id', handler: 'regles.modifier', config: droit('regles.update') },
      { method: 'DELETE', path: '/regles/:id', handler: 'regles.supprimer', config: droit('regles.update') },
      { method: 'GET', path: '/assistant/regles/:uid', handler: 'assistant.reglesPour', config: droit('use') },
      { method: 'POST', path: '/assistant/generer', handler: 'assistant.generer', config: droit('use') },
    ],
  },
};
