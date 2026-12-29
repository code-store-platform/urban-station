import type { SectionDeType } from '@/lib/lieu';
import { espacesInsecables } from '@/lib/typographie';
import { TitreDeSection } from './TitreDeSection';
import commun from './commun.module.css';
import styles from './SectionChiffres.module.css';

/** « 2 400 » ne se coupe pas. */
const garderLesNombres = (texte: string) => espacesInsecables(texte).replace(/(?<=\d) (?=\d)/g, '\u00a0');

export function SectionChiffres({ section: { titre, fond, chiffres } }: { section: SectionDeType<'chiffres-cles'> }) {
  return (
    <section className={`${styles.chiffres} ${commun[`fond-${fond}`]}`}>
      <TitreDeSection titre={titre} symbole="tulipe" />
      {/* biome-ignore lint/a11y/noRedundantRoles: sans ce rôle, Safari n'annonce pas une liste sans puces */}
      <ul role="list" data-nombre={chiffres.length}>
        {chiffres.map(({ valeur, unite, libelle }, rang) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et un chiffre peut y être deux fois
          <li key={rang}>
            <p className={styles.valeur}>
              {garderLesNombres(valeur)}
              {unite && (
                <>
                  {' '}
                  <span className={styles.unite}>{unite}</span>
                </>
              )}
            </p>
            <p className={styles.libelle}>{garderLesNombres(libelle)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
