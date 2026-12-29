import type { DonneesStructurees as Donnees } from '@/lib/lieu';

/** Le JSON-LD préparé par Strapi. React n'échappe pas le texte d'un script : sans « < », aucune valeur ne peut fermer la balise. */
export function DonneesStructurees({ donnees }: { donnees: Donnees }) {
  return <script type="application/ld+json">{JSON.stringify(donnees).replace(/</g, '\\u003c')}</script>;
}
