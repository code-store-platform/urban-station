import type { ReactNode } from 'react';
import commun from './commun.module.css';
import styles from './LegendeDeBloc.module.css';

type Proprietes = { legende: string | null; children?: ReactNode };

/** Sous une vidéo ou une galerie : la légende à gauche, un lien ou un nombre à droite. Rien si les deux manquent. */
export function LegendeDeBloc({ legende, children }: Proprietes) {
  return (
    (legende || children) && (
      <figcaption className={`${commun.legende} ${styles.legende}`}>
        {legende && <span>{legende}</span>}
        {children}
      </figcaption>
    )
  );
}
