import NextImage from 'next/image';
import type { Image } from '@/lib/contenu';

type Proprietes = { image: Image; sizes?: string; className?: string; preload?: boolean };

/** Une image de Strapi. next/image diffère le chargement par défaut. */
export function Photo({ image, ...reste }: Proprietes) {
  return <NextImage src={image.url} alt={image.alt} width={image.largeur} height={image.hauteur} {...reste} />;
}
