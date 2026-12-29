import { TELEPHONE } from './liens';
import styles from './Telephone.module.css';

export function Telephone() {
  return (
    <a className={`telephone ${styles.telephone}`} href={TELEPHONE.adresse}>
      {TELEPHONE.nom}
    </a>
  );
}
