import Link from 'next/link';
import type { Bouton } from '@/lib/contenu';

/** Un bouton saisi dans Strapi : libellé et lien sont facultatifs, son lien est déjà contrôlé (lib/lien.ts). */
export function BoutonSaisi({ bouton }: { bouton: Bouton | null }) {
  return (
    bouton && (
      <Link className="bouton" {...bouton.lien}>
        {bouton.libelle}
      </Link>
    )
  );
}
