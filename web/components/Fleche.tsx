import styles from './Fleche.module.css';

/** Flèche décorative d'un lien. Le parent donne sa largeur. */
export const Fleche = ({ className }: { className: string | undefined }) => (
  <svg className={`${styles.fleche} ${className}`} viewBox="0 0 71 71" fill="none" stroke="currentColor" strokeWidth="6.5" aria-hidden="true">
    <path d="M3.55 35.5h63.9M41.89 61.06 67.45 35.5 41.89 9.94" />
  </svg>
);
