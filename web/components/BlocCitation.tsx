import commun from './commun.module.css';
import styles from './BlocCitation.module.css';

type Proprietes = { texte: string; auteur: string | null; fonction: string | null };

export function BlocCitation({ texte, auteur, fonction }: Proprietes) {
  const signature = [auteur, fonction].filter((partie) => partie !== null).join(', ');
  return (
    <figure className={`bloc-citation ${styles.citation}`}>
      <blockquote>{texte}</blockquote>
      {signature && <figcaption className={commun.legende}>{signature}</figcaption>}
    </figure>
  );
}
