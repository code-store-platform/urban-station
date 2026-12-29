import type { Article as ContenuDArticle } from '@/lib/article';
import { lireLeSommaire, tempsDeLecture } from '@/lib/sommaire';
import { composerUnTitre, espacesInsecables } from '@/lib/typographie';
import { BandeDeContact } from './BandeDeContact';
import { Bloc } from './Bloc';
import { BoutonDeLien } from './BoutonDeLien';
import { CONTACT } from './liens';
import { Photo } from './Photo';
import { SommaireDArticle } from './SommaireDArticle';
import { Telephone } from './Telephone';

// Strapi donne un jour sans heure : en UTC, il ne change pas avec le fuseau du serveur
const DATE_LONGUE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

export function Article({ article }: { article: ContenuDArticle }) {
  const { titre, sousTitre, datePublication, rubriques, mediaPrincipal, blocs } = article;
  const sommaire = lireLeSommaire(blocs);
  const minutes = tempsDeLecture(blocs);
  const dateOuDuree = datePublication !== null || minutes !== null;
  return (
    <>
      <article className="article">
        <header className="article-tete">
          <div>
            {rubriques.length > 0 && (
              <ul className="article-rubriques" aria-label="Rubriques">
                {rubriques.map((nom) => (
                  <li key={nom}>{nom}</li>
                ))}
              </ul>
            )}
            <h1>{composerUnTitre(titre)}</h1>
          </div>
          {(sousTitre || dateOuDuree) && (
            <div>
              {sousTitre && <p className="article-sous-titre">{espacesInsecables(sousTitre)}</p>}
              {dateOuDuree && (
                <p className="article-date">
                  {datePublication && (
                    <span>
                      Publié le <time dateTime={datePublication}>{DATE_LONGUE.format(new Date(datePublication))}</time>
                    </span>
                  )}{' '}
                  {minutes && <span>{minutes} min de lecture</span>}
                </p>
              )}
            </div>
          )}
        </header>
        {mediaPrincipal && (
          <Photo className="article-media" image={mediaPrincipal} sizes="(max-width: 760px) 86vw, (max-width: 1120px) 88vw, 85vw" preload />
        )}
        <div className="article-grille">
          <div className="article-cote">
            <SommaireDArticle sommaire={sommaire} />
            <div className="article-contact">
              <p>{espacesInsecables('Une visite, un devis ?')}</p>
              <BoutonDeLien lien={CONTACT} />
              <Telephone />
            </div>
          </div>
          <SommaireDArticle sommaire={sommaire} replie />
          <div className="article-corps">
            {blocs.map((bloc) => (
              <Bloc key={bloc.cle} bloc={bloc} sommaire={sommaire} sizes="(max-width: 760px) 86vw, (max-width: 820px) 88vw, (max-width: 1288px) 646px, (max-width: 1742px) 50.2vw, 874px" />
            ))}
          </div>
        </div>
      </article>
      <BandeDeContact
        titre="On en parle ?"
        texte={espacesInsecables('Une visite, un devis ou une question sur nos lieux ? Dites-nous ce que vous avez en tête.')}
        lien={CONTACT}
      />
    </>
  );
}
