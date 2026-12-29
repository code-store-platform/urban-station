import type { Image } from '@/lib/contenu';
import { Photo } from './Photo';
import commun from './commun.module.css';
import styles from './BlocImage.module.css';

type Proprietes = { image: Image; legende: string | null; sizes?: string };

/** Sans `sizes`, l'image a la largeur du texte d'un lieu. */
export function BlocImage({ image, legende, sizes = '(max-width: 760px) 100vw, 640px' }: Proprietes) {
  return (
    <figure className={`bloc-image ${styles.image}`}>
      <Photo image={image} sizes={sizes} />
      {legende && <figcaption className={commun.legende}>{legende}</figcaption>}
    </figure>
  );
}
