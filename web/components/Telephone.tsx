import { TELEPHONE } from './liens';

export function Telephone() {
  return (
    <a className="telephone" href={TELEPHONE.adresse}>
      {TELEPHONE.nom}
    </a>
  );
}
