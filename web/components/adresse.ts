import type { Adresse } from '@/lib/lieu';

/** « Paris 12ᵉ » d'après le code postal ; ailleurs qu'à Paris, la ville seule. */
export function villeCourte({ codePostal, ville }: Adresse): string {
  // 75116 est le second code postal du 16e arrondissement
  const arrondissement = Number(/^75[01](0[1-9]|1\d|20)$/.exec(codePostal)?.[1]);
  if (!arrondissement) return ville;
  return `Paris ${arrondissement}${arrondissement === 1 ? 'ᵉʳ' : 'ᵉ'}`;
}

export const adresseCourte = (adresse: Adresse) => `${adresse.rue}, ${villeCourte(adresse)}`;
export const adresseComplete = ({ rue, codePostal, ville }: Adresse) => `${rue}, ${codePostal} ${ville}`;
