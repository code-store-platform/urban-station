import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // Adresse publique de Strapi : celle que donne Render, ou PUBLIC_URL avec un nom de domaine
  url: env('PUBLIC_URL', env('RENDER_EXTERNAL_URL', '')),
  // Chez Render, HTTPS s'arrête devant Strapi : le protocole d'origine se lit dans les en-têtes.
  // Une seule adresse IP retenue, celle du serveur de Render : les autres viennent du visiteur.
  proxy: { koa: env.bool('RENDER', false), maxIpsCount: 1 },
  // Contient uploads/ : à placer sur un disque durable à la mise en ligne
  dirs: { public: env('DOSSIER_PUBLIC', './public') },
  app: {
    keys: env.array('APP_KEYS')!,
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
});

export default config;
