import type { Core } from '@strapi/strapi';

const allowedMediaTypes = [
  'image/*',
  'video/*',
  'audio/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.*',
  'text/plain',
  'text/csv',
];

// Le SVG est volontairement autorisé (il est couvert par 'image/*' ci-dessus)
// pour les icônes des lignes de métro et des services. Strapi le bloque par
// défaut car un SVG peut embarquer du script : n'importer que des fichiers de
// source sûre, et ne pas ouvrir l'import de médias à des utilisateurs publics.
const deniedTypes = [
  'application/vnd.microsoft.portable-executable',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-executable',
  'application/x-dosexec',
  'application/x-sh',
  'text/x-shellscript',
  'application/x-mach-binary',
];

/**
 * Nettoyage des textes repris dans les URL (Webtools) : minuscules, sans accents,
 * tout autre caractère remplacé par un tiret. « L'Été à Paris 12e » → l-ete-a-paris-12e.
 * Remplace le nettoyage par défaut de Webtools, qui coupe « 12e » en « 12-e ».
 */
const nettoyerPourUrl = (texte: string) =>
  texte
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  // Assistant IA des champs (plugin local, voir src/plugins/ai-field-assistant/README.md).
  // Les clés API se saisissent dans Réglages › Assistant IA ; à défaut, celles-ci sont utilisées.
  'ai-field-assistant': {
    enabled: true,
    resolve: './src/plugins/ai-field-assistant',
    config: {
      providers: {
        anthropic: { apiKey: env('ANTHROPIC_API_KEY') },
        openai: { apiKey: env('OPENAI_API_KEY') },
      },
    },
  },
  // URL des pages : voir src/urls.ts
  webtools: {
    config: {
      slugify: nettoyerPourUrl,
    },
  },
  'users-permissions': {
    config: {
      jwtManagement: 'refresh',
      sessions: {
        httpOnly: true,
      },
    },
  },
  upload: {
    config: {
      security: {
        allowedTypes: allowedMediaTypes,
        deniedTypes,
      },
    },
  },
});

export default config;
