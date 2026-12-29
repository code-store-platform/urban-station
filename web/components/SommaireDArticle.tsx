import type { Sommaire } from '@/lib/sommaire';
import { composerUnTitre } from '@/lib/typographie';
import commun from './commun.module.css';
import styles from './SommaireDArticle.module.css';

const TITRE = 'Dans cet article';

/** Affiché deux fois dans la page, à côté du texte et replié au-dessus : la feuille de style n'en montre qu'un. */
export function SommaireDArticle({ sommaire, replie = false }: { sommaire: Sommaire; replie?: boolean }) {
  if (sommaire.size === 0) return null;
  const liens = (
    <ol>
      {[...sommaire.values()].map(({ ancre, titre }) => (
        <li key={ancre}>
          <a href={`#${ancre}`}>{composerUnTitre(titre)}</a>
        </li>
      ))}
    </ol>
  );
  return replie ? (
    <nav className={styles.replie} aria-label={TITRE}>
      <details>
        <summary>{TITRE}</summary>
        {liens}
      </details>
    </nav>
  ) : (
    <nav className={styles.sommaire} aria-label={TITRE}>
      <p className={commun.petitTitre}>{TITRE}</p>
      {liens}
    </nav>
  );
}
