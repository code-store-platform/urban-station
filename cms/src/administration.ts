import type { Core } from '@strapi/strapi';

/**
 * Regroupement des types de contenu dans le menu du Content Manager
 * (plugin Content Manager Organizer). Appliqué uniquement tant qu'aucune
 * organisation n'a été enregistrée : ensuite, tout se règle dans
 * Paramètres > Content Manager Organizer, sans toucher au code.
 */
const ORGANISATION_DU_MENU = {
  stripNumericPrefix: false,
  sortBy: 'custom',
  groups: [
    { id: 'contenus', label: 'Contenus', kind: 'collectionType', defaultExpanded: true, items: ['lieu', 'article', 'espace', 'offre-bureaux', 'temoignage'] },
    { id: 'taxonomies', label: 'Taxonomies', kind: 'collectionType', defaultExpanded: true, items: ['rubrique', 'service', 'equipement', 'type-evenement', 'disposition', 'plage'] },
    { id: 'transports', label: 'Transports', kind: 'collectionType', defaultExpanded: true, items: ['ligne-metro', 'station'] },
  ],
};

const UID_ORGANISATION = 'plugin::content-manager-organizer.content-manager-configuration';

/** À appeler dans bootstrap(). */
export const organiserLeMenu = async (strapi: Core.Strapi) => {
  const organizer = strapi.plugin('content-manager-organizer');
  if (!organizer || (await strapi.db.query(UID_ORGANISATION).findOne({ where: { key: 'main' } }))) return;
  await organizer.service('config').saveConfig(ORGANISATION_DU_MENU);
  strapi.log.info('Organisation par défaut du menu Content Manager enregistrée.');
};

/**
 * Rôles créés par Strapi avec un nom et une description en anglais. Ils ne sont
 * traduits que s'ils portent encore le texte d'origine : un rôle renommé dans
 * l'admin n'est jamais écrasé. Les codes techniques, eux, ne changent pas.
 */
const ROLES_ADMIN = [
  {
    code: 'strapi-super-admin',
    origine: { name: 'Super Admin', description: 'Super Admins can access and manage all features and settings.' },
    francais: { name: 'Super Admin', description: 'Les Super Admins ont accès à toutes les fonctionnalités et à tous les paramètres.' },
  },
  {
    code: 'strapi-editor',
    origine: { name: 'Editor', description: 'Editors can manage and publish contents including those of other users.' },
    francais: { name: 'Éditeur', description: 'Les éditeurs peuvent gérer et publier les contenus, y compris ceux des autres utilisateurs.' },
  },
  {
    code: 'strapi-author',
    origine: { name: 'Author', description: 'Authors can manage the content they have created.' },
    francais: { name: 'Auteur', description: 'Les auteurs peuvent gérer les contenus qu’ils ont créés.' },
  },
];

const ROLES_API = [
  {
    type: 'authenticated',
    origine: { name: 'Authenticated', description: 'Default role given to authenticated user.' },
    francais: { name: 'Authentifié', description: 'Rôle attribué par défaut aux utilisateurs connectés.' },
  },
  {
    type: 'public',
    origine: { name: 'Public', description: 'Default role given to unauthenticated user.' },
    francais: { name: 'Public', description: 'Rôle attribué par défaut aux visiteurs non connectés.' },
  },
];

/** À appeler dans bootstrap(). */
export const passerEnFrancais = async (strapi: Core.Strapi) => {
  // Tout compte administrateur sans langue choisie passe en français. Un compte
  // qui a explicitement choisi une autre langue dans son profil la conserve.
  await strapi.db.query('admin::user').updateMany({ where: { preferedLanguage: null }, data: { preferedLanguage: 'fr' } });

  // Langue de contenu : le site est en français, alors que Strapi crée « English (en) »
  // par défaut. Fait une seule fois, tant que le français n'existe pas : un autre choix
  // fait ensuite dans Paramètres > Internationalisation n'est jamais remis en cause.
  const langues = strapi.plugin('i18n')?.service('locales');
  if (langues && !(await langues.findByCode('fr'))) {
    await langues.create({ code: 'fr', name: 'Français (fr)' });
    await langues.setDefaultLocale({ code: 'fr' });
    const anglais = await langues.findByCode('en');
    if (anglais?.name === 'English (en)') {
      await langues.update({ id: anglais.id }, { name: 'Anglais (en)' });
    }
    strapi.log.info('Langue de contenu par défaut : français.');
  }

  for (const role of ROLES_ADMIN) {
    await strapi.db.query('admin::role').updateMany({ where: { code: role.code, ...role.origine }, data: role.francais });
  }
  for (const role of ROLES_API) {
    await strapi.db
      .query('plugin::users-permissions.role')
      .updateMany({ where: { type: role.type, ...role.origine }, data: role.francais });
  }
};
