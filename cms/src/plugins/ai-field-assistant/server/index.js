'use strict';

/**
 * Partie serveur du plugin « ai-field-assistant » (CommonJS, sans étape de compilation).
 */

// Les fournisseurs (clés, adresses, limites) et les règles ont des droits séparés : on peut
// confier les règles sans donner la main sur les clés.
const ACTIONS = [
  { section: 'plugins', displayName: 'Lire les fournisseurs et les limites', uid: 'settings.read', subCategory: 'Fournisseurs', pluginName: 'ai-field-assistant' },
  { section: 'plugins', displayName: 'Modifier les fournisseurs, les clés et les limites', uid: 'settings.update', subCategory: 'Fournisseurs', pluginName: 'ai-field-assistant' },
  { section: 'plugins', displayName: 'Lire les règles de génération', uid: 'regles.read', subCategory: 'Règles', pluginName: 'ai-field-assistant' },
  { section: 'plugins', displayName: 'Modifier les règles de génération', uid: 'regles.update', subCategory: 'Règles', pluginName: 'ai-field-assistant' },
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
