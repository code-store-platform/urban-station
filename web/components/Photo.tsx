import NextImage from 'next/image';
import type { CSSProperties } from 'react';
import type { Image } from '@/lib/contenu';

type Proprietes = { image: Image; sizes?: string; className?: string; preload?: boolean };

/** Une image de Strapi. next/image diffère le chargement par défaut. Ses dimensions d'origine servent aux styles de l'article. */
export function Photo({ image, ...reste }: Proprietes) {
  const dimensions: CSSProperties & Record<`--${string}`, number> = { '--largeur': image.largeur, '--hauteur': image.hauteur };
  return <NextImage src={image.url} alt={image.alt} width={image.largeur} height={image.hauteur} style={dimensions} {...reste} />;
}
