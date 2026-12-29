import type { SectionDeType } from '@/lib/lieu';
import { composerUnTitre, espacesInsecables } from '@/lib/typographie';
import { Photo } from './Photo';
import commun from './commun.module.css';
import styles from './SectionArguments.module.css';

export function SectionArguments({ section: { titre, fond, arguments: liste } }: { section: SectionDeType<'arguments'> }) {
  return (
    <section className={`${styles.arguments} ${commun[`fond-${fond}`]}`}>
      {titre && <h2>{composerUnTitre(titre)}</h2>}
      {/* biome-ignore lint/a11y/noRedundantRoles: sans ce rôle, Safari n'annonce pas une liste sans puces */}
      <ul className={liste.some((argument) => argument.icone) ? styles.avecIcones : undefined} role="list">
        {liste.map((argument, rang) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et deux arguments peuvent porter le même titre
          <li key={rang}>
            {/* Le titre suit : l'icône est décorative */}
            {argument.icone && <Photo className={styles.icone} image={{ ...argument.icone, alt: '' }} sizes="64px" />}
            <div>
              <h3>{composerUnTitre(argument.titre)}</h3>
              {argument.texte && <p>{espacesInsecables(argument.texte)}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
