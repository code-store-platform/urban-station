import Link from 'next/link';
import type { SectionDeType } from '@/lib/lieu';
import { composerUnTitre } from '@/lib/typographie';
import { villeCourte } from './adresse';
import { Fleche } from './Fleche';
import { Photo } from './Photo';
import commun from './commun.module.css';
import styles from './SectionLieux.module.css';

export function SectionLieux({ section: { titre, fond, lieux } }: { section: SectionDeType<'selection-lieux'> }) {
  return (
    <section className={`${styles.lieux} ${commun[`fond-${fond}`]}`}>
      {lieux.map(({ nom, lien, adresse, image, rubriques }, rang) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et un lieu peut y être deux fois
        <Link key={rang} {...lien}>
          {image && <Photo image={image} sizes="(max-width: 760px) 100vw, 25vw" />}
          <div>
            <span>{[titre, adresse && villeCourte(adresse)].filter(Boolean).join(' / ')}</span>
            <h2>{composerUnTitre(nom)}</h2>
            {rubriques.length > 0 && <p>{rubriques.join(', ')}</p>}
          </div>
          <Fleche className={styles.fleche} />
        </Link>
      ))}
    </section>
  );
}
