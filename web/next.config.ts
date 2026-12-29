import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function configuration(phase: string): NextConfig {
  const strapi = process.env.STRAPI_URL;
  return {
    poweredByHeader: false,
    // Sinon next dev écrit son propre fichier de règles ici ; les nôtres sont dans .agent/rules/
    agentRules: false,
    images: {
      // Seuls les médias de Strapi sont redimensionnés. Sans adresse (vérifications de GitHub), aucun
      remotePatterns: strapi ? [new URL('/uploads/**', strapi)] : [],
      // Next.js refuse les adresses locales, où un tiers pourrait viser le réseau interne : ouvert en développement seulement
      dangerouslyAllowLocalIP: phase === PHASE_DEVELOPMENT_SERVER,
    },
  };
}
