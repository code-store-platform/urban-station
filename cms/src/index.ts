import type { Core } from '@strapi/strapi';
import { calculerPositionsEtLiens, exposerLaRechercheDesAcces, installerVuesAcces } from './acces';
import { installerVueArticles, suivreRubriquesEtLieux } from './articles';
import { amorcerLeCatalogue, installerVuesCatalogue } from './catalogue';
import { brancherDonneesStructurees } from './donnees-structurees';
import { daterLaPublication, refuserLesTemoignagesSansAccord } from './publication';
import { brancherSynchronisationSeo, installerVuesSeo } from './referencement';
import { ouvrirLeFiltreParAuteur } from './roles';
import { exposerLaRegeneration, figerLesUrl, installerLesPatterns } from './urls';

/**
 * Les quatre rubriques principales du site, créées au premier démarrage.
 * Le slug donne l'URL de la rubrique (/bureaux-a-paris) et le début de celle
 * de ses articles (/bureaux-a-paris/titre-de-l-article) : voir urls.ts.
 */
const RUBRIQUES_PRINCIPALES = [
  { nom: 'Bureaux', slug: 'bureaux-a-paris' },
  { nom: 'Événements', slug: 'evenements-entreprise-paris' },
  { nom: 'Salles de réunion', slug: 'salle-de-reunion-paris' },
  { nom: 'Hospitality', slug: 'gestion-hospitality-lieux' },
];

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
    { id: 'contenus', label: 'Contenus', kind: 'collectionType', defaultExpanded: true, items: ['lieu', 'article'] },
    { id: 'taxonomies', label: 'Taxonomies', kind: 'collectionType', defaultExpanded: true, items: ['rubrique', 'service', 'equipement'] },
    { id: 'transports', label: 'Transports', kind: 'collectionType', defaultExpanded: true, items: ['ligne-metro', 'station'] },
  ],
};

const UID_ORGANISATION = 'plugin::content-manager-organizer.content-manager-configuration';

/**
 * Types ajoutés au modèle après l'enregistrement de l'organisation du menu :
 * rangés une seule fois dans leur groupe. Déplacés ou retirés ensuite dans
 * Paramètres > Content Manager Organizer, ils ne sont jamais remis en place.
 */
const TYPES_AJOUTES_AU_MENU = [
  { type: 'equipement', groupe: 'taxonomies' },
  { type: 'espace', groupe: 'contenus' },
  { type: 'offre-bureaux', groupe: 'contenus' },
  { type: 'temoignage', groupe: 'contenus' },
  { type: 'type-evenement', groupe: 'taxonomies' },
  { type: 'disposition', groupe: 'taxonomies' },
  { type: 'plage', groupe: 'taxonomies' },
];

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

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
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
  },

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    // Avant toute création de contenu, pour que les URL suivent les bons patterns.
    await installerLesPatterns(strapi);

    // Ne s'exécute que sur une base vide : les rubriques restent ensuite
    // entièrement gérées depuis l'administration (renommage, suppression…).
    const rubriques = strapi.documents('api::rubrique.rubrique');
    if ((await rubriques.count({})) === 0) {
      for (const data of RUBRIQUES_PRINCIPALES) {
        // Le bloc SEO est obligatoire : avec ses options activées, il reprend le nom comme méta-titre.
        await rubriques.create({ data: { ...data, seo: { titreAuto: true, imageAuto: true } } });
      }
      strapi.log.info(`${RUBRIQUES_PRINCIPALES.length} rubriques principales créées.`);
    }
    // Dispositions, plages horaires et types d'événement : même principe, collection par collection.
    await amorcerLeCatalogue(strapi);

    await installerVuesSeo(strapi);
    await installerVueArticles(strapi);
    await installerVuesAcces(strapi);
    await installerVuesCatalogue(strapi);
    // Filtre « Auteur » de la liste : les rôles Éditeur et Auteur peuvent lire les utilisateurs
    await ouvrirLeFiltreParAuteur(strapi);

    // Même principe pour le menu : on ne pose l'organisation par défaut que si
    // le plugin est installé et que personne n'en a encore enregistré une.
    const organizer = strapi.plugin('content-manager-organizer');
    if (organizer) {
      const existante = await strapi.db.query(UID_ORGANISATION as any).findOne({ where: { key: 'main' } });
      if (!existante) {
        await organizer.service('config').saveConfig(ORGANISATION_DU_MENU);
        strapi.log.info('Organisation par défaut du menu Content Manager enregistrée.');
      }
      const reglages = strapi.store({ type: 'core', name: 'urban-station' });
      for (const { type, groupe } of TYPES_AJOUTES_AU_MENU) {
        if (await reglages.get({ key: `menu-${type}` })) continue;
        const menu = await organizer.service('config').getConfig();
        const cible = menu.groups.find((g: { id: string }) => g.id === groupe);
        const dejaRange = menu.groups.some((g: { items: string[] }) => g.items.includes(type));
        if (cible && !dejaRange) {
          cible.items.push(type);
          await organizer.service('config').saveConfig(menu);
          strapi.log.info(`Menu Content Manager : « ${type} » rangé dans le groupe « ${cible.label} ».`);
        }
        await reglages.set({ key: `menu-${type}`, value: true });
      }
    }

    // --- Back-office en français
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
  },
};
