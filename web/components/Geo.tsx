/** Ce qui accompagne le texte d'un article, saisi dans le composant « geo » de Strapi. Le lecteur ne voit jamais ce nom. */
import type { Geo } from '@/lib/article';
import { A_RETENIR, QUESTIONS } from '@/lib/sommaire';
import { composerUnTitre, espacesInsecables } from '@/lib/typographie';

/** Au-dessus du texte. */
export function EnBref({ resume }: Pick<Geo, 'resume'>) {
  if (resume === null) return null;
  return (
    <section className="geo-bref">
      <h2>En bref</h2>
      <p>{espacesInsecables(resume)}</p>
    </section>
  );
}

/** Après le texte : un rang par partie. */
export function FinDArticle({ geo: { pointsCles, faq, sources } }: { geo: Geo }) {
  if (pointsCles.length + faq.length + sources.length === 0) return null;
  return (
    <div className="geo-fin">
      {pointsCles.length > 0 && (
        <section className="geo-rang">
          <h2 id={A_RETENIR.ancre}>{A_RETENIR.titre}</h2>
          <ul className="geo-points">
            {pointsCles.map((texte) => (
              <li key={texte}>{espacesInsecables(texte)}</li>
            ))}
          </ul>
        </section>
      )}
      {faq.length > 0 && (
        <section className="geo-rang">
          <h2 id={QUESTIONS.ancre}>{QUESTIONS.titre}</h2>
          <div className="geo-questions">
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
        <section className="geo-rang geo-sources">
          <h2>Sources</h2>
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
    </div>
  );
}
