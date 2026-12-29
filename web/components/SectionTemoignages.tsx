import type { SectionDeType, Temoignage as ContenuDeTemoignage } from '@/lib/lieu';
import { entreGuillemets } from '@/lib/typographie';
import { Photo } from './Photo';
import { Symbole } from './Symbole';
import { TitreDeSection } from './TitreDeSection';
import { ZoneDefilante } from './ZoneDefilante';
import commun from './commun.module.css';
import styles from './SectionTemoignages.module.css';

// Strapi donne un jour sans heure : en UTC, il ne change pas de mois avec le fuseau du serveur
const MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Au-delà, une citation seule passe en plus petit : en grand, elle remplirait l'écran. */
const LONGUEUR_EN_GRAND = 160;

/** Les étoiles sont un décor : le texte « 4/5 » dit la même chose à tous. */
function Note({ note }: { note: number }) {
  return (
    <p className={styles.note}>
      <svg viewBox="0 0 112 20" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((rang) => (
          <path
            key={rang}
            d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z"
            transform={`translate(${(rang - 1) * 23} 0)`}
            fill={rang <= note ? 'currentColor' : 'none'}
          />
        ))}
      </svg>
      {`${note}/5`}
    </p>
  );
}

function Temoignage({ temoignage }: { temoignage: ContenuDeTemoignage }) {
  const { citation, auteur, fonction, entreprise, note, date, photo, logo } = temoignage;
  const role = [fonction, entreprise].filter((partie) => partie !== null).join(', ');
  return (
    <figure>
      {(note || logo) && (
        <div className={styles.haut}>
          {note && <Note note={note} />}
          {/* Le nom de l'entreprise est écrit plus bas ; sans lui, seul le logo la nomme */}
          {logo && <Photo className={styles.logo} image={entreprise ? { ...logo, alt: '' } : logo} sizes="96px" />}
        </div>
      )}
      <blockquote>{entreGuillemets(citation)}</blockquote>
      <figcaption className={photo ? undefined : styles.sansPhoto}>
        {photo && <Photo className={styles.portrait} image={{ ...photo, alt: '' }} sizes="72px" />}
        <div>
          <strong>{auteur}</strong>
          {role && <span>{role}</span>}
          {date && <time dateTime={date.slice(0, 7)}>{MOIS.format(new Date(date))}</time>}
        </div>
      </figcaption>
    </figure>
  );
}

/** Un témoignage s'affiche en grand, deux ou trois en cartes, davantage dans une bande qui défile. */
export function SectionTemoignages({ section: { titre, fond, temoignages } }: { section: SectionDeType<'temoignages'> }) {
  const [seul] = temoignages;
  const enGrand = temoignages.length === 1 && seul;
  const enBande = temoignages.length > 3;
  const classes = [
    commun.cartes,
    enBande ? styles.defilante : styles[`colonnes-${temoignages.length}`],
    temoignages.some(({ logo }) => logo) && styles.avecLogos,
  ];
  const cartes = (
    // biome-ignore lint/a11y/noRedundantRoles: sans ce rôle, Safari n'annonce pas une liste sans puces
    <ul className={classes.filter(Boolean).join(' ')} role="list">
      {temoignages.map((temoignage, rang) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et un témoignage peut y être deux fois
        <li key={rang}>
          <Temoignage temoignage={temoignage} />
        </li>
      ))}
    </ul>
  );
  return (
    <section className={`${styles.temoignages} ${commun[`fond-${fond}`]}`}>
      <TitreDeSection titre={titre} symbole={enGrand ? null : 'quadrilobe'} />
      {enGrand && (
        <div className={enGrand.citation.length > LONGUEUR_EN_GRAND ? `${styles.seul} ${styles.long}` : styles.seul}>
          <Symbole nom="quadrilobe" />
          <Temoignage temoignage={enGrand} />
        </div>
      )}
      {!enGrand && !enBande && cartes}
      {enBande && (
        <ZoneDefilante className={styles.bande} nom={titre ?? 'Témoignages'}>
          {cartes}
        </ZoneDefilante>
      )}
    </section>
  );
}
