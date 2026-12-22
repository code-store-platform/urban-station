'use strict';

/**
 * Partie serveur du plugin « ai-field-assistant » (CommonJS, sans étape de compilation).
 */

const ACTIONS = [
  { section: 'plugins', displayName: 'Lire les réglages et les règles', uid: 'settings.read', subCategory: 'Réglages', pluginName: 'ai-field-assistant' },
  { section: 'plugins', displayName: 'Modifier les réglages et les règles', uid: 'settings.update', subCategory: 'Réglages', pluginName: 'ai-field-assistant' },
  { section: 'plugins', displayName: 'Générer des contenus dans le Content Manager', uid: 'use', subCategory: 'Assistant', pluginName: 'ai-field-assistant' },
];

module.exports = {
  register() {},

  async bootstrap({ strapi }) {
    await strapi.service('admin::permission').actionProvider.registerMany(ACTIONS);
    if (!strapi.config.get('admin.secrets.encryptionKey')) {
      strapi.log.warn('[ai-field-assistant] Aucune clé de chiffrement (admin.secrets.encryptionKey) : les clés API ne pourront pas être enregistrées dans les réglages.');
    }
  },

  // Options de config/plugins : providers.anthropic.apiKey, providers.openai.apiKey
  config: {
    default: { providers: { anthropic: { apiKey: undefined }, openai: { apiKey: undefined } } },
    validator(config) {
      for (const cle of ['anthropic', 'openai']) {
        const valeur = config?.providers?.[cle]?.apiKey;
        if (valeur !== undefined && valeur !== null && typeof valeur !== 'string') throw new Error(`ai-field-assistant : providers.${cle}.apiKey doit être une chaîne.`);
      }
    },
  },

  routes: require('./routes'),
  controllers: require('./controllers'),
  services: {
    schema: require('./services/schema'),
    reglages: require('./services/reglages'),
    regles: require('./services/regles'),
    droits: require('./services/droits'),
    contexte: require('./services/contexte'),
    fournisseurs: require('./services/fournisseurs'),
    generation: require('./services/generation'),
  },
};
