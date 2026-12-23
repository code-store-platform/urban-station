/**
 * Variables d'environnement des tests, posées avant le chargement de Strapi.
 * Valeurs factices : la base est jetable et aucun service extérieur n'est appelé.
 */

/** Dossier à part : les sauvegardes s'écrivent à côté de la base et ne doivent pas toucher celles du poste. */
export const DOSSIER_DE_TEST = '.tmp/test';
export const ORIGINE_AUTORISEE = 'https://site.test';

Object.assign(process.env, {
  NODE_ENV: 'test',
  // Fichier absent exprès : le .env du poste n'est jamais lu
  ENV_PATH: `${DOSSIER_DE_TEST}/aucun.env`,
  HOST: '127.0.0.1',
  PORT: '0',
  APP_KEYS: 'cleDeTestUne,cleDeTestDeux',
  API_TOKEN_SALT: 'sel-de-test-api',
  ADMIN_JWT_SECRET: 'secret-de-test-admin',
  TRANSFER_TOKEN_SALT: 'sel-de-test-transfert',
  JWT_SECRET: 'secret-de-test-jwt',
  ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef',
  DATABASE_CLIENT: 'sqlite',
  DATABASE_FILENAME: `${DOSSIER_DE_TEST}/data.db`,
  CORS_ORIGINES: ORIGINE_AUTORISEE,
  ANTHROPIC_API_KEY: 'cle-factice-pour-les-tests-0000',
  STRAPI_TELEMETRY_DISABLED: 'true',
});
// Variables du terminal qui changeraient le résultat
for (const nom of ['OPENAI_API_KEY', 'OVERPASS_URL', 'SITE_URL', 'MEDIAS_URL', 'PUBLIC_URL', 'DOSSIER_PUBLIC', 'RENDER', 'RENDER_EXTERNAL_URL']) {
  delete process.env[nom];
}
