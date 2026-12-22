import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Middlewares => [
  'strapi::logger',
  'strapi::errors',
  'strapi::security',
  // Sites autorisés à appeler l'API depuis un navigateur : à limiter à l'adresse du site à la mise en ligne.
  { name: 'strapi::cors', config: { origin: env.array('CORS_ORIGINES', ['*']) } },
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];

export default config;
