import Image from 'next/image';
import type { Article as ContenuDArticle } from '@/lib/article';
import { composerUnTitre, espacesInsecables } from '@/lib/typographie';
import { Bloc } from './Bloc';

// Strapi donne un jour sans heure : en UTC, il ne change pas avec le fuseau du serveur
const DATE_LONGUE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

export function Article({ article }: { article: ContenuDArticle }) {
  const { titre, sousTitre, datePublication, rubriques, mediaPrincipal, blocs } = article;
  return (
    <article className="article">
      <header className="article-tete">
        {rubriques.length > 0 && (
          <ul className="article-rubriques" aria-label="Rubriques">
            {rubriques.map((nom) => (
              <li key={nom}>{nom}</li>
            ))}
          </ul>
        )}
        <h1>{composerUnTitre(titre)}</h1>
        {sousTitre && <p className="article-sous-titre">{espacesInsecables(sousTitre)}</p>}
        {datePublication && (
          <p className="article-date">
            Publié le <time dateTime={datePublication}>{DATE_LONGUE.format(new Date(datePublication))}</time>
          </p>
        )}
      </header>
      {mediaPrincipal && (
        <Image
          className="article-media"
          src={mediaPrincipal.url}
          alt={mediaPrincipal.alt}
          width={mediaPrincipal.largeur}
          height={mediaPrincipal.hauteur}
          sizes="(max-width: 760px) 100vw, 640px"
          preload
        />
      )}
      <div className="article-corps">
        {blocs.map((bloc) => (
          <Bloc key={bloc.cle} bloc={bloc} />
        ))}
      </div>
    </article>
  );
}
