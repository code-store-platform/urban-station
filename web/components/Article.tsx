import type { Article as ContenuDArticle } from '@/lib/article';
import { A_RETENIR, lireLeSommaire, QUESTIONS, tempsDeLecture } from '@/lib/sommaire';
import { composerUnTitre, espacesInsecables } from '@/lib/typographie';
import { BandeDeContact } from './BandeDeContact';
import { Bloc } from './Bloc';
import { BoutonDeLien } from './BoutonDeLien';
import { EnBref, FinDArticle } from './Geo';
import { CONTACT } from './liens';
import { Photo } from './Photo';
import { SommaireDArticle } from './SommaireDArticle';
import { Telephone } from './Telephone';

// Strapi donne un jour sans heure : en UTC, il ne change pas avec le fuseau du serveur
const DATE_LONGUE = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' });

const Jour = ({ date }: { date: string }) => <time dateTime={date}>{DATE_LONGUE.format(new Date(date))}</time>;

export function Article({ article }: { article: ContenuDArticle }) {
  const { titre, sousTitre, datePublication, dateMiseAJour, rubriques, mediaPrincipal, geo, blocs } = article;
  const parties = [...(geo.pointsCles.length > 0 ? [A_RETENIR] : []), ...(geo.faq.length > 0 ? [QUESTIONS] : [])];
  const sommaire = lireLeSommaire(blocs, parties);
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
                      Publié le <Jour date={datePublication} />
                    </span>
                  )}{' '}
                  {dateMiseAJour && (
                    <span>
                      Mis à jour le <Jour date={dateMiseAJour} />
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
          <div>
            <EnBref resume={geo.resume} />
            <SommaireDArticle sommaire={sommaire} replie />
            <div className="article-corps">
              {blocs.map((bloc) => (
                <Bloc key={bloc.cle} bloc={bloc} sommaire={sommaire} sizes="(max-width: 760px) 86vw, (max-width: 820px) 88vw, (max-width: 1288px) 646px, (max-width: 1742px) 50.2vw, 874px" />
              ))}
            </div>
          </div>
        </div>
        <FinDArticle geo={geo} />
      </article>
      <BandeDeContact
        titre="On en parle ?"
        texte={espacesInsecables('Une visite, un devis ou une question sur nos lieux ? Dites-nous ce que vous avez en tête.')}
        lien={CONTACT}
      />
    </>
  );
}
