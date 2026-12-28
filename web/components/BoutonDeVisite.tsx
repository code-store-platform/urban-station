import Link from 'next/link';
import { VISITE } from './liens';

export function BoutonDeVisite() {
  return (
    <Link className="bouton" href={VISITE.adresse}>
      {VISITE.nom}
    </Link>
  );
}
