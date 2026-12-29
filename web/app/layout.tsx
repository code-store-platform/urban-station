import './globals.css';
import './texte-riche.css';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { EnTete } from '@/components/EnTete';
import { PiedDePage } from '@/components/PiedDePage';
import { NOM_DU_SITE } from '@/lib/site';

const montserrat = localFont({ src: './polices/Montserrat.ttf', weight: '100 900', variable: '--police-titres' });
const inter = localFont({ src: './polices/Inter.ttf', weight: '100 900', variable: '--police-texte' });

export const metadata: Metadata = {
  title: { default: NOM_DU_SITE, template: `%s | ${NOM_DU_SITE}` },
  description: 'Bureaux opérés, salles de réunion et lieux événementiels à Paris.',
  // Vaut pour les pages introuvables ; une page trouvée suit INDEXATION (lib/site.ts)
  robots: { index: false, follow: false },
};

export default function MiseEnPage({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${montserrat.variable} ${inter.variable}`}>
      <body>
        <a className="evitement" href="#contenu">
          Aller au contenu
        </a>
        <EnTete />
        <main id="contenu" tabIndex={-1}>
          {children}
        </main>
        <PiedDePage />
      </body>
    </html>
  );
}
