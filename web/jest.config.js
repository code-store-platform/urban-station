/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}'],
  modulePathIgnorePatterns: ['<rootDir>/.next/'],
  moduleNameMapper: {
    // Avant « @/ » : la première règle qui convient l'emporte
    '\\.css$': '<rootDir>/tests/css.js',
    '^@/(.*)$': '<rootDir>/$1',
    // Hors de Next.js, ce paquet lève une erreur dès son import
    '^server-only$': '<rootDir>/node_modules/server-only/empty.js',
  },
  // Jest charge du CommonJS, alors que tsconfig.json vise les modules ES de Next.js.
  // Les types des tests sont vérifiés par npm run typecheck
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { diagnostics: false, tsconfig: { module: 'commonjs', target: 'ES2022', jsx: 'react-jsx', esModuleInterop: true } }],
  },
};
