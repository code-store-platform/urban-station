import Link from 'next/link';
import type { ArticleLie } from '@/lib/article';
import { composerUnTitre, espacesInsecables } from '@/lib/typographie';
import { Fleche } from './Fleche';
import { Photo } from './Photo';
import commun from './commun.module.css';
import styles from './ArticlesLies.module.css';

// Plus larges que la place : une photo 3/2 est recadrée en 4/3, ou en carré sur un téléphone
const TAILLES_SEUL = '(max-width: 760px) 86vw, (max-width: 960px) 44vw, (max-width: 1742px) 28vw, 434px';
const TAILLES_LISTE = '(max-width: 760px) 156px, (max-width: 960px) 27vw, (max-width: 1742px) 17vw, 262px';

/** Le dernier rang de la fin d'un article. Un seul article lié a une grande photo et son chapô ; plusieurs forment une liste. */
export function ArticlesLies({ articles }: { articles: ArticleLie[] }) {
  if (articles.length === 0) return null;
  const seul = articles.length === 1;
  const fleche = <Fleche className={styles.fleche} />;
  return (
    <section className={styles.rang}>
      <h2 className={commun.grandTitre}>À lire aussi</h2>
      {/* biome-ignore lint/a11y/noRedundantRoles: sans ce rôle, Safari n'annonce pas une liste sans puces */}
      <ul className={styles.liste} role="list">
        {articles.map(({ titre, sousTitre, chemin, rubriques, mediaPrincipal }) => (
          <li key={chemin}>
            {/* Le titre dit déjà où mène la carte : la photo est un décor */}
            {mediaPrincipal && <Photo image={{ ...mediaPrincipal, alt: '' }} sizes={seul ? TAILLES_SEUL : TAILLES_LISTE} />}
            <div>
              {rubriques.length > 0 && <p className={styles.rubriques}>{rubriques.join(', ')}</p>}
              <h3>
                <Link href={chemin}>{composerUnTitre(titre)}</Link>
              </h3>
              {seul && sousTitre && <p className={styles.sousTitre}>{espacesInsecables(sousTitre)}</p>}
              {seul && fleche}
            </div>
            {!seul && fleche}
          </li>
        ))}
      </ul>
    </section>
  );
}
