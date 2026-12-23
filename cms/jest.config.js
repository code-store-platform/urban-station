/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  modulePathIgnorePatterns: ['<rootDir>/dist/', '<rootDir>/.strapi/', '<rootDir>/.tmp/'],
  // Avant tout import de Strapi, qui lit le .env dès son chargement
  setupFiles: ['<rootDir>/tests/environnement.ts'],
  setupFilesAfterEnv: ['<rootDir>/tests/reseau.ts'],
  // ts-jest vérifie aussi les types des tests, que tsconfig.json exclut
  transform: { '^.+\\.ts$': 'ts-jest' },
  // En série : tous les fichiers partagent dist/ et la base de test
  maxWorkers: 1,
  // Strapi charge le code compilé : c'est là que se mesure la couverture, en lignes de JavaScript
  collectCoverageFrom: ['dist/src/**/*.js', 'src/plugins/ai-field-assistant/server/**/*.js'],
  coverageReporters: ['text-summary', 'lcov'],
  // Valeur mesurée le 2026-12-23 : elle monte avec les tests, elle ne baisse jamais
  coverageThreshold: { global: { lines: 52 } },
  // Démarrer Strapi compile d'abord le projet
  testTimeout: 60000,
};
