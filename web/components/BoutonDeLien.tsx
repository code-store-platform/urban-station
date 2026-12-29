import Link from 'next/link';
import type { Lien } from './liens';

/** Un lien fixe du site (components/liens.ts), présenté en bouton. */
export function BoutonDeLien({ lien }: { lien: Lien }) {
  return (
    <Link className="bouton" href={lien.adresse}>
      {lien.nom}
    </Link>
  );
}
