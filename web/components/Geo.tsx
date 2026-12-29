/** Ce qui accompagne le texte d'un article, saisi dans le composant « geo » de Strapi. Le lecteur ne voit jamais ce nom. */
import type { ArticleLie, Geo } from '@/lib/article';
import { A_RETENIR, QUESTIONS } from '@/lib/sommaire';
import { composerUnTitre, espacesInsecables } from '@/lib/typographie';
import { ArticlesLies } from './ArticlesLies';
import commun from './commun.module.css';
import styles from './Geo.module.css';

/** Au-dessus du texte. */
export function EnBref({ resume }: Pick<Geo, 'resume'>) {
  if (resume === null) return null;
  return (
    <section className={styles.bref}>
      <h2>En bref</h2>
      <p>{espacesInsecables(resume)}</p>
    </section>
  );
}

/** Après le texte : un rang par partie, puis les articles liés. */
export function FinDArticle({ geo: { pointsCles, faq, sources }, articlesLies }: { geo: Geo; articlesLies: ArticleLie[] }) {
  if (pointsCles.length + faq.length + sources.length + articlesLies.length === 0) return null;
  return (
    <div className={styles.fin}>
      {pointsCles.length > 0 && (
        <section className={styles.rang}>
          <h2 id={A_RETENIR.ancre} className={commun.grandTitre}>{A_RETENIR.titre}</h2>
          <ul className={styles.points}>
            {pointsCles.map((texte) => (
              <li key={texte}>{espacesInsecables(texte)}</li>
            ))}
          </ul>
        </section>
      )}
      {faq.length > 0 && (
        <section className={styles.rang}>
          <h2 id={QUESTIONS.ancre} className={commun.grandTitre}>{QUESTIONS.titre}</h2>
          <div className={styles.questions}>
            {faq.map(({ question, reponse }) => (
              <div key={question}>
                <h3>{composerUnTitre(question)}</h3>
                <p>{espacesInsecables(reponse)}</p>
              </div>
            ))}
          </div>
        </section>
      )}
      {sources.length > 0 && (
        <section className={`${styles.rang} ${styles.sources}`}>
          <h2 className={`${commun.grandTitre} ${commun.petitTitre}`}>Sources</h2>
          <ol>
            {sources.map(({ titre, lien, domaine }) => (
              <li key={titre}>
                {lien ? <a {...lien}>{espacesInsecables(titre)}</a> : espacesInsecables(titre)}
                {domaine && <span>{domaine}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
      <ArticlesLies articles={articlesLies} />
    </div>
  );
}
