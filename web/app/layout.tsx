import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { EnTete } from '@/components/EnTete';
import { PiedDePage } from '@/components/PiedDePage';
import './globals.css';

const montserrat = localFont({ src: './polices/Montserrat.ttf', weight: '100 900', variable: '--police-titres' });
const inter = localFont({ src: './polices/Inter.ttf', weight: '100 900', variable: '--police-texte' });

export const metadata: Metadata = {
  title: 'Urban Station',
  description: 'Bureaux opérés, salles de réunion et lieux événementiels à Paris.',
  // À retirer à la mise en ligne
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
