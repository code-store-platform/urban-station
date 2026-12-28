import type { Image } from '@/lib/contenu';
import { Photo } from './Photo';

export function BlocImage({ image, legende }: { image: Image; legende: string | null }) {
  return (
    <figure className="bloc-image">
      <Photo image={image} sizes="(max-width: 760px) 100vw, 640px" />
      {legende && <figcaption>{legende}</figcaption>}
    </figure>
  );
}
