import Link from 'next/link';
import type { Lieu as ContenuDeLieu, Section } from '@/lib/lieu';
import { espacesInsecables } from '@/lib/typographie';
import { AccesDuLieu } from './AccesDuLieu';
import { adresseCourte } from './adresse';
import { BandeDeContact } from './BandeDeContact';
import { Bloc } from './Bloc';
import { BoutonDeLien } from './BoutonDeLien';
import { DonneesStructurees } from './DonneesStructurees';
import { NOS_LIEUX, NOUVEL_ONGLET, VISITE } from './liens';
import { Photo } from './Photo';
import { SectionArguments } from './SectionArguments';
import { SectionCartes } from './SectionCartes';
import { SectionChiffres } from './SectionChiffres';
import { SectionLieux } from './SectionLieux';
import { SectionTemoignages } from './SectionTemoignages';
import { SectionTexteImage } from './SectionTexteImage';
import { ServicesDuLieu } from './ServicesDuLieu';
import { Symbole } from './Symbole';
import { ZoneDefilante } from './ZoneDefilante';
import commun from './commun.module.css';
import styles from './Lieu.module.css';

/** Les types inconnus sont déjà écartés à la lecture (lib/lieu.ts). */
function SectionDuLieu({ section }: { section: Section }) {
  switch (section.type) {
    case 'texte-image':
      return <SectionTexteImage section={section} />;
    case 'cartes':
      return <SectionCartes section={section} />;
    case 'chiffres-cles':
      return <SectionChiffres section={section} />;
    case 'arguments':
      return <SectionArguments section={section} />;
    case 'temoignages':
      return <SectionTemoignages section={section} />;
    case 'selection-lieux':
      return <SectionLieux section={section} />;
    case 'formulaire':
      return <BandeDeContact titre={section.titre} texte={section.texte} lien={VISITE} />;
    default:
      return (
        <div className={styles.bloc}>
          <Bloc bloc={section} />
        </div>
      );
  }
}

const rendre = (section: Section) => <SectionDuLieu key={section.cle} section={section} />;

export function Lieu({ lieu }: { lieu: ContenuDeLieu }) {
  const { nom, adresse, itineraire, galerie, rubrique, sections, services, donneesStructurees } = lieu;
  // Services et accès ne sont pas des sections du CMS : ils passent avant les sections qui concluent la page
  const conclusion = sections.findIndex(({ type }) => type === 'selection-lieux' || type === 'formulaire');
  const rang = conclusion === -1 ? sections.length : conclusion;
  return (
    <article className={styles.lieu}>
      <header className={styles.tete}>
        <nav className={styles.fil} aria-label="Fil d’Ariane">
          <ol>
            <li>
              <Link className={styles.accueil} href="/">
                <svg viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.36" aria-hidden="true">
                  <path d="M14 7.5H1M7.5 1 1 7.5 7.5 14" />
                </svg>
                Accueil
              </Link>
            </li>
            <li>
              <Link href={NOS_LIEUX.adresse}>{NOS_LIEUX.nom}</Link>
            </li>
            {rubrique && <li>{rubrique.lien ? <Link {...rubrique.lien}>{rubrique.nom}</Link> : rubrique.nom}</li>}
          </ol>
        </nav>
        <div className={styles.titre}>
          <h1 className={commun.titreEtSymbole}>
            {/* Un nom composé (« Nation-Philidor ») peut se couper à son trait d'union */}
            {espacesInsecables(nom)}
            <Symbole nom="tulipe" />
          </h1>
          <div className={styles.adresse}>
            {itineraire ? (
              <a href={itineraire.href} {...NOUVEL_ONGLET}>
                {adresseCourte(adresse)}
              </a>
            ) : (
              <p>{adresseCourte(adresse)}</p>
            )}
            <BoutonDeLien lien={VISITE} />
          </div>
        </div>
      </header>
      {galerie.length > 0 && (
        <ZoneDefilante className={styles.galerie} nom={`Photos : ${nom}`}>
          {galerie.map((image, position) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et une photo peut y être deux fois
            <Photo key={position} image={image} sizes="100vw" preload={position === 0} />
          ))}
        </ZoneDefilante>
      )}
      {sections.slice(0, rang).map(rendre)}
      <ServicesDuLieu services={services} />
      <AccesDuLieu lieu={lieu} />
      {sections.slice(rang).map(rendre)}
      {donneesStructurees && <DonneesStructurees donnees={donneesStructurees} />}
    </article>
  );
}
