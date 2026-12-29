import type { Image } from '@/lib/contenu';
import { Photo } from './Photo';
import commun from './commun.module.css';
import styles from './BlocImage.module.css';

type Proprietes = { image: Image; legende: string | null; sizes?: string };

/** La largeur du texte d'un lieu. */
export const TAILLES_DANS_UN_LIEU = '(max-width: 760px) 100vw, 640px';

export function BlocImage({ image, legende, sizes = TAILLES_DANS_UN_LIEU }: Proprietes) {
  return (
    <figure className={`bloc-image ${styles.image}`}>
      <Photo image={image} sizes={sizes} />
      {legende && <figcaption className={commun.legende}>{legende}</figcaption>}
    </figure>
  );
}
