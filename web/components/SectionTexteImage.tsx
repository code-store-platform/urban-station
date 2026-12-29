import type { SectionDeType } from '@/lib/lieu';
import { BoutonSaisi } from './BoutonSaisi';
import { Photo } from './Photo';
import { TexteRiche } from './TexteRiche';
import commun from './commun.module.css';
import styles from './SectionTexteImage.module.css';

export function SectionTexteImage({ section: { noeuds, image, bouton } }: { section: SectionDeType<'texte-image'> }) {
  return (
    <section className={styles.texteImage}>
      <div className={commun.colonne}>
        <TexteRiche noeuds={noeuds} />
        <BoutonSaisi bouton={bouton} />
      </div>
      {image && <Photo image={image} sizes="(max-width: 760px) 100vw, 45vw" />}
    </section>
  );
}
