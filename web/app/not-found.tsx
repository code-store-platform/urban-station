import Link from 'next/link';
import commun from '@/components/commun.module.css';
import styles from './message.module.css';

export default function PageIntrouvable() {
  return (
    <div className={styles.message}>
      <h1 className={commun.grandTitre}>Page introuvable</h1>
      <p>Cette adresse ne correspond à aucune page du site.</p>
      <Link className="bouton" href="/">
        Retour à l’accueil
      </Link>
    </div>
  );
}
