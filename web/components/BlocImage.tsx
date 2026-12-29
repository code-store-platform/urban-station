import NextImage from 'next/image';
import type { Image } from '@/lib/article';

/** next/image diffère le chargement par défaut. */
export function BlocImage({ image, legende }: { image: Image; legende: string | null }) {
  return (
    <figure className="bloc-image">
      <NextImage
        src={image.url}
        alt={image.alt}
        width={image.largeur}
        height={image.hauteur}
        sizes="(max-width: 760px) 100vw, 640px"
      />
      {legende && <figcaption>{legende}</figcaption>}
    </figure>
  );
}
