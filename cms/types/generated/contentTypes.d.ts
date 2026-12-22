import type { Schema, Struct } from '@strapi/strapi';

export interface AdminApiToken extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_api_tokens';
  info: {
    description: '';
    displayName: 'Api Token';
    name: 'Api Token';
    pluralName: 'api-tokens';
    singularName: 'api-token';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    accessKey: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    adminPermissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::permission'
    >;
    adminUserOwner: Schema.Attribute.Relation<'manyToOne', 'admin::user'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }> &
      Schema.Attribute.DefaultTo<''>;
    encryptedKey: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    expiresAt: Schema.Attribute.DateTime;
    kind: Schema.Attribute.Enumeration<['content-api', 'admin']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'content-api'>;
    lastUsedAt: Schema.Attribute.DateTime;
    lifespan: Schema.Attribute.BigInteger;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::api-token'> &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::api-token-permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    type: Schema.Attribute.Enumeration<['read-only', 'full-access', 'custom']> &
      Schema.Attribute.DefaultTo<'read-only'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminApiTokenPermission extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_api_token_permissions';
  info: {
    description: '';
    displayName: 'API Token Permission';
    name: 'API Token Permission';
    pluralName: 'api-token-permissions';
    singularName: 'api-token-permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::api-token-permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    token: Schema.Attribute.Relation<'manyToOne', 'admin::api-token'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminAuditLog extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_audit_logs';
  info: {
    displayName: 'Audit Log';
    pluralName: 'audit-logs';
    singularName: 'audit-log';
  };
  options: {
    draftAndPublish: false;
    timestamps: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date: Schema.Attribute.DateTime & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::audit-log'> &
      Schema.Attribute.Private;
    payload: Schema.Attribute.JSON;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user: Schema.Attribute.Relation<'oneToOne', 'admin::user'>;
  };
}

export interface AdminPermission extends Struct.CollectionTypeSchema {
  collectionName: 'admin_permissions';
  info: {
    description: '';
    displayName: 'Permission';
    name: 'Permission';
    pluralName: 'permissions';
    singularName: 'permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    actionParameters: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<{}>;
    apiToken: Schema.Attribute.Relation<'manyToOne', 'admin::api-token'>;
    conditions: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<[]>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::permission'> &
      Schema.Attribute.Private;
    properties: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<{}>;
    publishedAt: Schema.Attribute.DateTime;
    role: Schema.Attribute.Relation<'manyToOne', 'admin::role'>;
    subject: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminRole extends Struct.CollectionTypeSchema {
  collectionName: 'admin_roles';
  info: {
    description: '';
    displayName: 'Role';
    name: 'Role';
    pluralName: 'roles';
    singularName: 'role';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    code: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::role'> &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<'oneToMany', 'admin::permission'>;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users: Schema.Attribute.Relation<'manyToMany', 'admin::user'>;
  };
}

export interface AdminSession extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_sessions';
  info: {
    description: 'Session Manager storage';
    displayName: 'Session';
    name: 'Session';
    pluralName: 'sessions';
    singularName: 'session';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
    i18n: {
      localized: false;
    };
  };
  attributes: {
    absoluteExpiresAt: Schema.Attribute.DateTime & Schema.Attribute.Private;
    childId: Schema.Attribute.String & Schema.Attribute.Private;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    deviceId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    expiresAt: Schema.Attribute.DateTime &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::session'> &
      Schema.Attribute.Private;
    metadata: Schema.Attribute.JSON & Schema.Attribute.Private;
    origin: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    sessionId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.Unique;
    status: Schema.Attribute.String & Schema.Attribute.Private;
    type: Schema.Attribute.String & Schema.Attribute.Private;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    userId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
  };
}

export interface AdminTransferToken extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_transfer_tokens';
  info: {
    description: '';
    displayName: 'Transfer Token';
    name: 'Transfer Token';
    pluralName: 'transfer-tokens';
    singularName: 'transfer-token';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    accessKey: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }> &
      Schema.Attribute.DefaultTo<''>;
    expiresAt: Schema.Attribute.DateTime;
    lastUsedAt: Schema.Attribute.DateTime;
    lifespan: Schema.Attribute.BigInteger;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token-permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminTransferTokenPermission
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_transfer_token_permissions';
  info: {
    description: '';
    displayName: 'Transfer Token Permission';
    name: 'Transfer Token Permission';
    pluralName: 'transfer-token-permissions';
    singularName: 'transfer-token-permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token-permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    token: Schema.Attribute.Relation<'manyToOne', 'admin::transfer-token'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminUser extends Struct.CollectionTypeSchema {
  collectionName: 'admin_users';
  info: {
    description: '';
    displayName: 'User';
    name: 'User';
    pluralName: 'users';
    singularName: 'user';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    apiTokens: Schema.Attribute.Relation<'oneToMany', 'admin::api-token'> &
      Schema.Attribute.Private;
    blocked: Schema.Attribute.Boolean &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<false>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    email: Schema.Attribute.Email &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    firstname: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    isActive: Schema.Attribute.Boolean &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<false>;
    lastname: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::user'> &
      Schema.Attribute.Private;
    password: Schema.Attribute.Password &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    preferedLanguage: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    registrationToken: Schema.Attribute.String & Schema.Attribute.Private;
    resetPasswordToken: Schema.Attribute.String & Schema.Attribute.Private;
    resetPasswordTokenExpiresAt: Schema.Attribute.DateTime &
      Schema.Attribute.Private;
    roles: Schema.Attribute.Relation<'manyToMany', 'admin::role'> &
      Schema.Attribute.Private;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    username: Schema.Attribute.String;
  };
}

export interface ApiArticleArticle extends Struct.CollectionTypeSchema {
  collectionName: 'articles';
  info: {
    description: "Article \u00E9ditorial complet : m\u00E9dia principal, titre, sous-titre, corps compos\u00E9 de blocs (zone dynamique), SEO et GEO. Peut \u00EAtre li\u00E9 \u00E0 des rubriques, des lieux et d'autres articles.";
    displayName: 'Article';
    pluralName: 'articles';
    singularName: 'article';
  };
  options: {
    draftAndPublish: true;
  };
  pluginOptions: {
    'urban-station': {
      listeEditoriale: true;
    };
    webtools: {
      enabled: true;
    };
  };
  attributes: {
    articlesLies: Schema.Attribute.Relation<
      'oneToMany',
      'api::article.article'
    >;
    contenu: Schema.Attribute.DynamicZone<
      [
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    datePublication: Schema.Attribute.Date;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    lieux: Schema.Attribute.Relation<'oneToMany', 'api::lieu.lieu'>;
    lieuxTexte: Schema.Attribute.String & Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::article.article'
    > &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    publishedAt: Schema.Attribute.DateTime;
    rubriques: Schema.Attribute.Relation<'oneToMany', 'api::rubrique.rubrique'>;
    rubriquesTexte: Schema.Attribute.String & Schema.Attribute.Private;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    slug: Schema.Attribute.UID<'titre'> & Schema.Attribute.Required;
    sousTitre: Schema.Attribute.String;
    titre: Schema.Attribute.String & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url_alias: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::webtools.url-alias'
    > &
      Schema.Attribute.Unique;
  };
}

export interface ApiDispositionDisposition extends Struct.CollectionTypeSchema {
  collectionName: 'dispositions';
  info: {
    description: 'Taxonomie des dispositions de salle (th\u00E9\u00E2tre, U, cocktail\u2026), avec un nom et une ic\u00F4ne. Ce sont les espaces et les types d\u2019\u00E9v\u00E9nement qui r\u00E9f\u00E9rencent leurs dispositions.';
    displayName: 'Disposition';
    pluralName: 'dispositions';
    singularName: 'disposition';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    icone: Schema.Attribute.Media<'images'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::disposition.disposition'
    > &
      Schema.Attribute.Private;
    nom: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    slug: Schema.Attribute.UID<'nom'> & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiEquipementEquipement extends Struct.CollectionTypeSchema {
  collectionName: 'equipements';
  info: {
    description: 'Taxonomie des \u00E9quipements (Wi-Fi, vid\u00E9oprojecteur, vestiaire\u2026), avec un nom et une ic\u00F4ne.';
    displayName: '\u00C9quipement';
    pluralName: 'equipements';
    singularName: 'equipement';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    icone: Schema.Attribute.Media<'images'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::equipement.equipement'
    > &
      Schema.Attribute.Private;
    nom: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiEspaceEspace extends Struct.CollectionTypeSchema {
  collectionName: 'espaces';
  info: {
    description: 'Salle de r\u00E9union, espace \u00E9v\u00E9nementiel ou auditorium d\u2019un lieu, avec ses capacit\u00E9s par disposition, ses \u00E9quipements et ses services.';
    displayName: 'Espace';
    pluralName: 'espaces';
    singularName: 'espace';
  };
  options: {
    draftAndPublish: true;
  };
  pluginOptions: {
    webtools: {
      enabled: true;
    };
  };
  attributes: {
    accroche: Schema.Attribute.String;
    capaciteMax: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    contenu: Schema.Attribute.DynamicZone<
      [
        'sections.chiffres-cles',
        'sections.temoignages',
        'sections.selection-espaces',
        'sections.selection-lieux',
        'sections.cartes',
        'sections.arguments',
        'sections.texte-image',
        'sections.module',
        'sections.formulaire',
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Blocks;
    digifactoryVenueNr: Schema.Attribute.Integer & Schema.Attribute.Unique;
    dispositions: Schema.Attribute.Component<'espace.capacite', true>;
    equipements: Schema.Attribute.Relation<
      'oneToMany',
      'api::equipement.equipement'
    >;
    galerie: Schema.Attribute.Media<'images' | 'videos', true>;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    lieu: Schema.Attribute.Relation<'oneToOne', 'api::lieu.lieu'> &
      Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::espace.espace'
    > &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    nom: Schema.Attribute.String & Schema.Attribute.Required;
    prixAPartirDeHT: Schema.Attribute.Decimal &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    publishedAt: Schema.Attribute.DateTime;
    reservableEnLigne: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    servicesEnOption: Schema.Attribute.Relation<
      'oneToMany',
      'api::service.service'
    >;
    servicesInclus: Schema.Attribute.Relation<
      'oneToMany',
      'api::service.service'
    >;
    slug: Schema.Attribute.UID<'nom'> & Schema.Attribute.Required;
    surface: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    typeEspace: Schema.Attribute.Enumeration<
      ['salleDeReunion', 'espaceEvenementiel', 'auditorium']
    > &
      Schema.Attribute.Required;
    typesEvenement: Schema.Attribute.Relation<
      'oneToMany',
      'api::type-evenement.type-evenement'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url_alias: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::webtools.url-alias'
    > &
      Schema.Attribute.Unique;
  };
}

export interface ApiLieuLieu extends Struct.CollectionTypeSchema {
  collectionName: 'lieux';
  info: {
    description: 'B\u00E2timent Urban Station dans lequel on trouve des bureaux, des salles de r\u00E9union ou des espaces \u00E9v\u00E9nementiels.';
    displayName: 'Lieu';
    pluralName: 'lieux';
    singularName: 'lieu';
  };
  options: {
    draftAndPublish: true;
  };
  pluginOptions: {
    webtools: {
      enabled: true;
    };
  };
  attributes: {
    adresse: Schema.Attribute.Component<'commun.adresse', false> &
      Schema.Attribute.Required;
    arretsBus: Schema.Attribute.Component<'acces.arret-bus', true>;
    contenu: Schema.Attribute.DynamicZone<
      [
        'sections.chiffres-cles',
        'sections.temoignages',
        'sections.selection-espaces',
        'sections.selection-lieux',
        'sections.cartes',
        'sections.arguments',
        'sections.texte-image',
        'sections.module',
        'sections.formulaire',
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    dateOuverture: Schema.Attribute.Date;
    description: Schema.Attribute.Blocks;
    digifactoryVenueNr: Schema.Attribute.Integer & Schema.Attribute.Unique;
    donneesStructurees: Schema.Attribute.Component<
      'seo.donnees-structurees',
      false
    > &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    equipements: Schema.Attribute.Relation<
      'oneToMany',
      'api::equipement.equipement'
    >;
    galerie: Schema.Attribute.Media<'images' | 'videos', true>;
    geo: Schema.Attribute.Component<'seo.geo-lieu', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'api::lieu.lieu'> &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    nom: Schema.Attribute.String & Schema.Attribute.Required;
    parkings: Schema.Attribute.Component<'acces.parking', true>;
    publishedAt: Schema.Attribute.DateTime;
    rubriques: Schema.Attribute.Relation<'oneToMany', 'api::rubrique.rubrique'>;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    services: Schema.Attribute.Relation<'oneToMany', 'api::service.service'>;
    slug: Schema.Attribute.UID<'nom'> & Schema.Attribute.Required;
    stations: Schema.Attribute.Relation<'oneToMany', 'api::station.station'>;
    stationsVelib: Schema.Attribute.Component<'acces.station-velib', true>;
    statut: Schema.Attribute.Enumeration<
      ['ouvert', 'ouvertureProchaine', 'ferme']
    > &
      Schema.Attribute.DefaultTo<'ouvert'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url_alias: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::webtools.url-alias'
    > &
      Schema.Attribute.Unique;
  };
}

export interface ApiLigneMetroLigneMetro extends Struct.CollectionTypeSchema {
  collectionName: 'lignes_metro';
  info: {
    description: 'Ligne de transport (m\u00E9tro, RER, tramway, bus) avec son nom, sa couleur et son ic\u00F4ne.';
    displayName: 'Ligne de m\u00E9tro';
    pluralName: 'lignes-metro';
    singularName: 'ligne-metro';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    couleur: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<'plugin::color-picker.color'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    icone: Schema.Attribute.Media<'images'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::ligne-metro.ligne-metro'
    > &
      Schema.Attribute.Private;
    nom: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    numero: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 8;
      }>;
    publishedAt: Schema.Attribute.DateTime;
    stations: Schema.Attribute.Relation<'manyToMany', 'api::station.station'>;
    typeTransport: Schema.Attribute.Enumeration<
      ['metro', 'rer', 'tramway', 'bus']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'metro'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiOffreBureauxOffreBureaux
  extends Struct.CollectionTypeSchema {
  collectionName: 'offres_bureaux';
  info: {
    description: 'Offre de bureaux d\u2019un lieu (bureau privatif, coworking, plateau, postes de travail), avec ses prix et sa disponibilit\u00E9.';
    displayName: 'Offre de bureaux';
    pluralName: 'offres-bureaux';
    singularName: 'offre-bureaux';
  };
  options: {
    draftAndPublish: true;
  };
  pluginOptions: {
    webtools: {
      enabled: true;
    };
  };
  attributes: {
    accroche: Schema.Attribute.String;
    contenu: Schema.Attribute.DynamicZone<
      [
        'sections.chiffres-cles',
        'sections.temoignages',
        'sections.selection-espaces',
        'sections.selection-lieux',
        'sections.cartes',
        'sections.arguments',
        'sections.texte-image',
        'sections.module',
        'sections.formulaire',
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Blocks;
    disponibilite: Schema.Attribute.Enumeration<
      ['disponible', 'aPartirDu', 'complet']
    > &
      Schema.Attribute.DefaultTo<'disponible'>;
    disponibleAPartirDu: Schema.Attribute.Date;
    equipements: Schema.Attribute.Relation<
      'oneToMany',
      'api::equipement.equipement'
    >;
    galerie: Schema.Attribute.Media<'images' | 'videos', true>;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    lieu: Schema.Attribute.Relation<'oneToOne', 'api::lieu.lieu'> &
      Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::offre-bureaux.offre-bureaux'
    > &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    nom: Schema.Attribute.String & Schema.Attribute.Required;
    postesDisponibles: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    postesMax: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    postesMin: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    prixAPartirDeHT: Schema.Attribute.Decimal &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    prixJusquaHT: Schema.Attribute.Decimal &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    publishedAt: Schema.Attribute.DateTime;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    servicesInclus: Schema.Attribute.Relation<
      'oneToMany',
      'api::service.service'
    >;
    surface: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    typeOffre: Schema.Attribute.Enumeration<
      ['bureauPrivatif', 'coworking', 'plateau', 'postesDeTravail']
    > &
      Schema.Attribute.Required;
    unitePrix: Schema.Attribute.Enumeration<['parPosteParMois', 'parMois']> &
      Schema.Attribute.DefaultTo<'parPosteParMois'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url_alias: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::webtools.url-alias'
    > &
      Schema.Attribute.Unique;
  };
}

export interface ApiPageAccueilPageAccueil extends Struct.SingleTypeSchema {
  collectionName: 'page_accueil';
  info: {
    description: 'Page d\u2019accueil du site. Compos\u00E9e de sections ; son adresse est fix\u00E9e par le site.';
    displayName: 'Page d\u2019accueil';
    pluralName: 'pages-accueil';
    singularName: 'page-accueil';
  };
  options: {
    draftAndPublish: true;
  };
  attributes: {
    chapo: Schema.Attribute.Text;
    contenu: Schema.Attribute.DynamicZone<
      [
        'sections.chiffres-cles',
        'sections.temoignages',
        'sections.selection-espaces',
        'sections.selection-lieux',
        'sections.cartes',
        'sections.arguments',
        'sections.texte-image',
        'sections.module',
        'sections.formulaire',
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    libelleBouton: Schema.Attribute.String;
    libelleBoutonSecondaire: Schema.Attribute.String;
    lien: Schema.Attribute.String;
    lienSecondaire: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::page-accueil.page-accueil'
    > &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    publishedAt: Schema.Attribute.DateTime;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    surtitre: Schema.Attribute.String;
    titre: Schema.Attribute.String & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    video: Schema.Attribute.Media<'videos'>;
  };
}

export interface ApiPageBureauxPageBureaux extends Struct.SingleTypeSchema {
  collectionName: 'page_bureaux';
  info: {
    description: 'Page d\u2019entr\u00E9e \u00AB Bureaux \u00BB. Compos\u00E9e de sections ; son adresse est fix\u00E9e par le site.';
    displayName: 'Page Bureaux';
    pluralName: 'pages-bureaux';
    singularName: 'page-bureaux';
  };
  options: {
    draftAndPublish: true;
  };
  attributes: {
    chapo: Schema.Attribute.Text;
    contenu: Schema.Attribute.DynamicZone<
      [
        'sections.chiffres-cles',
        'sections.temoignages',
        'sections.selection-espaces',
        'sections.selection-lieux',
        'sections.cartes',
        'sections.arguments',
        'sections.texte-image',
        'sections.module',
        'sections.formulaire',
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    libelleBouton: Schema.Attribute.String;
    libelleBoutonSecondaire: Schema.Attribute.String;
    lien: Schema.Attribute.String;
    lienSecondaire: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::page-bureaux.page-bureaux'
    > &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    publishedAt: Schema.Attribute.DateTime;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    surtitre: Schema.Attribute.String;
    titre: Schema.Attribute.String & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    video: Schema.Attribute.Media<'videos'>;
  };
}

export interface ApiPageGestionDeLieuxPageGestionDeLieux
  extends Struct.SingleTypeSchema {
  collectionName: 'page_gestion_de_lieux';
  info: {
    description: 'Page d\u2019entr\u00E9e \u00AB Gestion de lieux \u00BB (hospitality). Compos\u00E9e de sections ; son adresse est fix\u00E9e par le site.';
    displayName: 'Page Gestion de lieux';
    pluralName: 'pages-gestion-de-lieux';
    singularName: 'page-gestion-de-lieux';
  };
  options: {
    draftAndPublish: true;
  };
  attributes: {
    chapo: Schema.Attribute.Text;
    contenu: Schema.Attribute.DynamicZone<
      [
        'sections.chiffres-cles',
        'sections.temoignages',
        'sections.selection-espaces',
        'sections.selection-lieux',
        'sections.cartes',
        'sections.arguments',
        'sections.texte-image',
        'sections.module',
        'sections.formulaire',
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    libelleBouton: Schema.Attribute.String;
    libelleBoutonSecondaire: Schema.Attribute.String;
    lien: Schema.Attribute.String;
    lienSecondaire: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::page-gestion-de-lieux.page-gestion-de-lieux'
    > &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    publishedAt: Schema.Attribute.DateTime;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    surtitre: Schema.Attribute.String;
    titre: Schema.Attribute.String & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    video: Schema.Attribute.Media<'videos'>;
  };
}

export interface ApiPageReunionsEvenementsPageReunionsEvenements
  extends Struct.SingleTypeSchema {
  collectionName: 'page_reunions_evenements';
  info: {
    description: 'Page d\u2019entr\u00E9e \u00AB R\u00E9unions et \u00E9v\u00E9nements \u00BB. Compos\u00E9e de sections ; son adresse est fix\u00E9e par le site.';
    displayName: 'Page R\u00E9unions et \u00E9v\u00E9nements';
    pluralName: 'pages-reunions-evenements';
    singularName: 'page-reunions-evenements';
  };
  options: {
    draftAndPublish: true;
  };
  attributes: {
    chapo: Schema.Attribute.Text;
    contenu: Schema.Attribute.DynamicZone<
      [
        'sections.chiffres-cles',
        'sections.temoignages',
        'sections.selection-espaces',
        'sections.selection-lieux',
        'sections.cartes',
        'sections.arguments',
        'sections.texte-image',
        'sections.module',
        'sections.formulaire',
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    libelleBouton: Schema.Attribute.String;
    libelleBoutonSecondaire: Schema.Attribute.String;
    lien: Schema.Attribute.String;
    lienSecondaire: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::page-reunions-evenements.page-reunions-evenements'
    > &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    publishedAt: Schema.Attribute.DateTime;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    surtitre: Schema.Attribute.String;
    titre: Schema.Attribute.String & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    video: Schema.Attribute.Media<'videos'>;
  };
}

export interface ApiPlagePlage extends Struct.CollectionTypeSchema {
  collectionName: 'plages';
  info: {
    description: 'Cr\u00E9neaux de r\u00E9servation (matin\u00E9e, apr\u00E8s-midi, journ\u00E9e, soir\u00E9e), avec leurs heures de d\u00E9but et de fin.';
    displayName: 'Plage horaire';
    pluralName: 'plages';
    singularName: 'plage';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    code: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    heureDebut: Schema.Attribute.Time & Schema.Attribute.Required;
    heureFin: Schema.Attribute.Time & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'api::plage.plage'> &
      Schema.Attribute.Private;
    nom: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    ordre: Schema.Attribute.Integer;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiRubriqueRubrique extends Struct.CollectionTypeSchema {
  collectionName: 'rubriques';
  info: {
    description: "Taxonomie principale du site (\u00C9v\u00E9nement, Salle de r\u00E9union, Bureau, Hospitality). Ce sont les contenus (articles, lieux, services) qui r\u00E9f\u00E9rencent leurs rubriques, jamais l'inverse.";
    displayName: 'Rubrique';
    pluralName: 'rubriques';
    singularName: 'rubrique';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    webtools: {
      enabled: true;
    };
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Text;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::rubrique.rubrique'
    > &
      Schema.Attribute.Private;
    nom: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    slug: Schema.Attribute.UID<'nom'> & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url_alias: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::webtools.url-alias'
    > &
      Schema.Attribute.Unique;
  };
}

export interface ApiServiceService extends Struct.CollectionTypeSchema {
  collectionName: 'services';
  info: {
    description: 'Taxonomie des services (r\u00E9gisseur, accueil, traiteur\u2026), avec un nom et une ic\u00F4ne. Ce sont les lieux qui r\u00E9f\u00E9rencent leurs services.';
    displayName: 'Service';
    pluralName: 'services';
    singularName: 'service';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    categorie: Schema.Attribute.Enumeration<
      [
        'restauration',
        'technique',
        'accueilEtPersonnel',
        'captationEtHybride',
        'amenagement',
        'animation',
      ]
    > &
      Schema.Attribute.DefaultTo<'restauration'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    delaiCommandeJours: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      >;
    description: Schema.Attribute.Text;
    digifactoryProductNr: Schema.Attribute.Integer & Schema.Attribute.Unique;
    icone: Schema.Attribute.Media<'images'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::service.service'
    > &
      Schema.Attribute.Private;
    minimumPersonnes: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    nom: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    photo: Schema.Attribute.Media<'images'>;
    publishedAt: Schema.Attribute.DateTime;
    slug: Schema.Attribute.UID<'nom'> & Schema.Attribute.Required;
    surDevis: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiStationStation extends Struct.CollectionTypeSchema {
  collectionName: 'stations';
  info: {
    description: 'Station de transport, rattach\u00E9e \u00E0 une ou plusieurs lignes. Ce sont les lieux qui r\u00E9f\u00E9rencent leurs stations.';
    displayName: 'Station';
    pluralName: 'stations';
    singularName: 'station';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    latitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 90;
          min: -90;
        },
        number
      >;
    lienGoogleMaps: Schema.Attribute.String;
    lignes: Schema.Attribute.Relation<
      'manyToMany',
      'api::ligne-metro.ligne-metro'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::station.station'
    > &
      Schema.Attribute.Private;
    longitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 180;
          min: -180;
        },
        number
      >;
    nom: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    slug: Schema.Attribute.UID<'nom'> & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    ville: Schema.Attribute.String;
  };
}

export interface ApiTemoignageTemoignage extends Struct.CollectionTypeSchema {
  collectionName: 'temoignages';
  info: {
    description: 'Citation d\u2019un client, publiable seulement avec son accord. Affich\u00E9e par les sections \u00AB T\u00E9moignages \u00BB.';
    displayName: 'T\u00E9moignage';
    pluralName: 'temoignages';
    singularName: 'temoignage';
  };
  options: {
    draftAndPublish: true;
  };
  attributes: {
    accordPublication: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    auteur: Schema.Attribute.String & Schema.Attribute.Required;
    citation: Schema.Attribute.Text & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    dateTemoignage: Schema.Attribute.Date;
    entreprise: Schema.Attribute.String;
    espace: Schema.Attribute.Relation<'oneToOne', 'api::espace.espace'>;
    fonction: Schema.Attribute.String;
    lieu: Schema.Attribute.Relation<'oneToOne', 'api::lieu.lieu'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::temoignage.temoignage'
    > &
      Schema.Attribute.Private;
    logoEntreprise: Schema.Attribute.Media<'images'>;
    note: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 5;
          min: 1;
        },
        number
      >;
    noteInterne: Schema.Attribute.Text & Schema.Attribute.Private;
    photo: Schema.Attribute.Media<'images'>;
    publishedAt: Schema.Attribute.DateTime;
    rubriques: Schema.Attribute.Relation<'oneToMany', 'api::rubrique.rubrique'>;
    typeEvenement: Schema.Attribute.Relation<
      'oneToOne',
      'api::type-evenement.type-evenement'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiTypeEvenementTypeEvenement
  extends Struct.CollectionTypeSchema {
  collectionName: 'types_evenement';
  info: {
    description: 'Type d\u2019\u00E9v\u00E9nement (s\u00E9minaire, conf\u00E9rence, cocktail\u2026), avec sa page : jauge, dispositions conseill\u00E9es et services recommand\u00E9s.';
    displayName: 'Type d\u2019\u00E9v\u00E9nement';
    pluralName: 'types-evenement';
    singularName: 'type-evenement';
  };
  options: {
    draftAndPublish: true;
  };
  pluginOptions: {
    webtools: {
      enabled: true;
    };
  };
  attributes: {
    accroche: Schema.Attribute.String;
    contenu: Schema.Attribute.DynamicZone<
      [
        'sections.chiffres-cles',
        'sections.temoignages',
        'sections.selection-espaces',
        'sections.selection-lieux',
        'sections.cartes',
        'sections.arguments',
        'sections.texte-image',
        'sections.module',
        'sections.formulaire',
        'blocs.texte-riche',
        'blocs.image',
        'blocs.galerie',
        'blocs.citation',
        'blocs.video',
        'blocs.appel-a-l-action',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Blocks;
    dispositionsConseillees: Schema.Attribute.Relation<
      'oneToMany',
      'api::disposition.disposition'
    >;
    geo: Schema.Attribute.Component<'seo.geo', false> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    icone: Schema.Attribute.Media<'images'>;
    jaugeMax: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    jaugeMin: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::type-evenement.type-evenement'
    > &
      Schema.Attribute.Private;
    mediaPrincipal: Schema.Attribute.Media<'images' | 'videos'>;
    nom: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    seo: Schema.Attribute.Component<'seo.seo', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    servicesRecommandes: Schema.Attribute.Relation<
      'oneToMany',
      'api::service.service'
    >;
    slug: Schema.Attribute.UID<'nom'> & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url_alias: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::webtools.url-alias'
    > &
      Schema.Attribute.Unique;
  };
}

export interface PluginContentManagerOrganizerContentManagerConfiguration
  extends Struct.CollectionTypeSchema {
  collectionName: 'content_manager_organizer_configurations';
  info: {
    description: 'Stores the Content Manager configuration';
    displayName: 'Content Manager Configuration';
    pluralName: 'content-manager-configurations';
    singularName: 'content-manager-configuration';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    config: Schema.Attribute.JSON & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    key: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-manager-organizer.content-manager-configuration'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginContentReleasesRelease
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_releases';
  info: {
    displayName: 'Release';
    pluralName: 'releases';
    singularName: 'release';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    actions: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release-action'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    failureReason: Schema.Attribute.Enumeration<
      ['missed_schedule', 'failed_before_upgrade']
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    releaseCondition: Schema.Attribute.Enumeration<
      ['all_or_nothing', 'allow_partial']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'all_or_nothing'>;
    releasedAt: Schema.Attribute.DateTime;
    scheduledAt: Schema.Attribute.DateTime;
    status: Schema.Attribute.Enumeration<
      ['ready', 'blocked', 'failed', 'done', 'partial', 'empty']
    > &
      Schema.Attribute.Required;
    timezone: Schema.Attribute.String;
    totalPublishedEntries: Schema.Attribute.Integer;
    totalSkippedEntries: Schema.Attribute.Integer;
    totalUnpublishedEntries: Schema.Attribute.Integer;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginContentReleasesReleaseAction
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_release_actions';
  info: {
    displayName: 'Release Action';
    pluralName: 'release-actions';
    singularName: 'release-action';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    contentType: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    entryDocumentId: Schema.Attribute.String;
    isEntryValid: Schema.Attribute.Boolean;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release-action'
    > &
      Schema.Attribute.Private;
    outcome: Schema.Attribute.Enumeration<
      [
        'published',
        'unpublished',
        'skipped_invalid',
        'skipped_not_approved',
        'skipped_error',
        'skipped_held',
        'skipped_missed',
      ]
    >;
    publishedAt: Schema.Attribute.DateTime;
    reason: Schema.Attribute.JSON;
    release: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::content-releases.release'
    >;
    type: Schema.Attribute.Enumeration<['publish', 'unpublish']> &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginI18NLocale extends Struct.CollectionTypeSchema {
  collectionName: 'i18n_locale';
  info: {
    collectionName: 'locales';
    description: '';
    displayName: 'Locale';
    pluralName: 'locales';
    singularName: 'locale';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    code: Schema.Attribute.String & Schema.Attribute.Unique;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::i18n.locale'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.SetMinMax<
        {
          max: 50;
          min: 1;
        },
        number
      >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginReviewWorkflowsWorkflow
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_workflows';
  info: {
    description: '';
    displayName: 'Workflow';
    name: 'Workflow';
    pluralName: 'workflows';
    singularName: 'workflow';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    contentTypes: Schema.Attribute.JSON &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'[]'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    stageRequiredToPublish: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::review-workflows.workflow-stage'
    >;
    stages: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow-stage'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginReviewWorkflowsWorkflowStage
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_workflows_stages';
  info: {
    description: '';
    displayName: 'Stages';
    name: 'Workflow Stage';
    pluralName: 'workflow-stages';
    singularName: 'workflow-stage';
  };
  options: {
    draftAndPublish: false;
    version: '1.1.0';
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    color: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#4945FF'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow-stage'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String;
    permissions: Schema.Attribute.Relation<'manyToMany', 'admin::permission'>;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    workflow: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::review-workflows.workflow'
    >;
  };
}

export interface PluginUploadFile extends Struct.CollectionTypeSchema {
  collectionName: 'files';
  info: {
    description: '';
    displayName: 'File';
    pluralName: 'files';
    singularName: 'file';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    alternativeText: Schema.Attribute.Text;
    caption: Schema.Attribute.Text;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    ext: Schema.Attribute.String;
    focalPoint: Schema.Attribute.JSON;
    folder: Schema.Attribute.Relation<'manyToOne', 'plugin::upload.folder'> &
      Schema.Attribute.Private;
    folderPath: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    formats: Schema.Attribute.JSON;
    hash: Schema.Attribute.String & Schema.Attribute.Required;
    height: Schema.Attribute.Integer;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::upload.file'
    > &
      Schema.Attribute.Private;
    mime: Schema.Attribute.String & Schema.Attribute.Required;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    previewUrl: Schema.Attribute.Text;
    provider: Schema.Attribute.String & Schema.Attribute.Required;
    provider_metadata: Schema.Attribute.JSON;
    publishedAt: Schema.Attribute.DateTime;
    related: Schema.Attribute.Relation<'morphToMany'>;
    size: Schema.Attribute.Decimal & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url: Schema.Attribute.Text & Schema.Attribute.Required;
    width: Schema.Attribute.Integer;
  };
}

export interface PluginUploadFolder extends Struct.CollectionTypeSchema {
  collectionName: 'upload_folders';
  info: {
    displayName: 'Folder';
    pluralName: 'folders';
    singularName: 'folder';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    children: Schema.Attribute.Relation<'oneToMany', 'plugin::upload.folder'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    files: Schema.Attribute.Relation<'oneToMany', 'plugin::upload.file'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::upload.folder'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    parent: Schema.Attribute.Relation<'manyToOne', 'plugin::upload.folder'>;
    path: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    pathId: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginUsersPermissionsPermission
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_permissions';
  info: {
    description: '';
    displayName: 'Permission';
    name: 'permission';
    pluralName: 'permissions';
    singularName: 'permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    role: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.role'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginUsersPermissionsRole
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_roles';
  info: {
    description: '';
    displayName: 'Role';
    name: 'role';
    pluralName: 'roles';
    singularName: 'role';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.role'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 3;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    type: Schema.Attribute.String & Schema.Attribute.Unique;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.user'
    >;
  };
}

export interface PluginUsersPermissionsUser
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_users';
  info: {
    description: '';
    displayName: 'User';
    name: 'user';
    pluralName: 'users';
    singularName: 'user';
  };
  options: {
    draftAndPublish: false;
    timestamps: true;
  };
  attributes: {
    blocked: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    confirmationToken: Schema.Attribute.String & Schema.Attribute.Private;
    confirmed: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    email: Schema.Attribute.Email &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.user'
    > &
      Schema.Attribute.Private;
    password: Schema.Attribute.Password &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    provider: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    resetPasswordToken: Schema.Attribute.String & Schema.Attribute.Private;
    role: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.role'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    username: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 3;
      }>;
  };
}

export interface PluginWebtoolsUrlAlias extends Struct.CollectionTypeSchema {
  collectionName: 'wt_url_alias';
  info: {
    displayName: 'url-alias';
    pluralName: 'url-alias';
    singularName: 'url-alias';
  };
  options: {
    comment: '';
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
    i18n: {
      localized: true;
    };
  };
  attributes: {
    contenttype: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    generated: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }> &
      Schema.Attribute.DefaultTo<true>;
    locale: Schema.Attribute.String;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::webtools.url-alias'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url_path: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }>;
  };
}

export interface PluginWebtoolsUrlPattern extends Struct.CollectionTypeSchema {
  collectionName: 'wt_url_patterns';
  info: {
    displayName: 'url-pattern';
    pluralName: 'url-patterns';
    singularName: 'url-pattern';
  };
  options: {
    comment: '';
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    contenttype: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    languages: Schema.Attribute.JSON & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::webtools.url-pattern'
    > &
      Schema.Attribute.Private;
    pattern: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ContentTypeSchemas {
      'admin::api-token': AdminApiToken;
      'admin::api-token-permission': AdminApiTokenPermission;
      'admin::audit-log': AdminAuditLog;
      'admin::permission': AdminPermission;
      'admin::role': AdminRole;
      'admin::session': AdminSession;
      'admin::transfer-token': AdminTransferToken;
      'admin::transfer-token-permission': AdminTransferTokenPermission;
      'admin::user': AdminUser;
      'api::article.article': ApiArticleArticle;
      'api::disposition.disposition': ApiDispositionDisposition;
      'api::equipement.equipement': ApiEquipementEquipement;
      'api::espace.espace': ApiEspaceEspace;
      'api::lieu.lieu': ApiLieuLieu;
      'api::ligne-metro.ligne-metro': ApiLigneMetroLigneMetro;
      'api::offre-bureaux.offre-bureaux': ApiOffreBureauxOffreBureaux;
      'api::page-accueil.page-accueil': ApiPageAccueilPageAccueil;
      'api::page-bureaux.page-bureaux': ApiPageBureauxPageBureaux;
      'api::page-gestion-de-lieux.page-gestion-de-lieux': ApiPageGestionDeLieuxPageGestionDeLieux;
      'api::page-reunions-evenements.page-reunions-evenements': ApiPageReunionsEvenementsPageReunionsEvenements;
      'api::plage.plage': ApiPlagePlage;
      'api::rubrique.rubrique': ApiRubriqueRubrique;
      'api::service.service': ApiServiceService;
      'api::station.station': ApiStationStation;
      'api::temoignage.temoignage': ApiTemoignageTemoignage;
      'api::type-evenement.type-evenement': ApiTypeEvenementTypeEvenement;
      'plugin::content-manager-organizer.content-manager-configuration': PluginContentManagerOrganizerContentManagerConfiguration;
      'plugin::content-releases.release': PluginContentReleasesRelease;
      'plugin::content-releases.release-action': PluginContentReleasesReleaseAction;
      'plugin::i18n.locale': PluginI18NLocale;
      'plugin::review-workflows.workflow': PluginReviewWorkflowsWorkflow;
      'plugin::review-workflows.workflow-stage': PluginReviewWorkflowsWorkflowStage;
      'plugin::upload.file': PluginUploadFile;
      'plugin::upload.folder': PluginUploadFolder;
      'plugin::users-permissions.permission': PluginUsersPermissionsPermission;
      'plugin::users-permissions.role': PluginUsersPermissionsRole;
      'plugin::users-permissions.user': PluginUsersPermissionsUser;
      'plugin::webtools.url-alias': PluginWebtoolsUrlAlias;
      'plugin::webtools.url-pattern': PluginWebtoolsUrlPattern;
    }
  }
}
