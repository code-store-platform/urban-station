import Link from 'next/link';
import type { Lien } from './liens';

export function ListeDeLiens({ liens }: { liens: Lien[] }) {
  return liens.map(({ nom, adresse }) => (
    <Link key={adresse} href={adresse}>
      {nom}
    </Link>
  ));
}
