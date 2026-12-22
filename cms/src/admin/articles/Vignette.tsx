import { Flex, Typography } from '@strapi/design-system';
import { adresseDuMedia } from '../outils';

type Media = {
  url?: string;
  mime?: string;
  ext?: string;
  name?: string;
  alternativeText?: string | null;
  formats?: { thumbnail?: { url?: string } } | null;
};

const CADRE = { width: 64, height: 44, borderRadius: 4, flexShrink: 0 } as const;

/**
 * Cellule « image » de la liste des articles : une vraie vignette, assez grande pour
 * reconnaître la photo, à la place de la pastille ronde de 26 px que Strapi affiche
 * par défaut. Elle utilise la miniature que la médiathèque a déjà calculée.
 */
export const Vignette = ({ media }: { media?: Media | null }) => {
  if (!media?.url) {
    return <Typography textColor="neutral500">-</Typography>;
  }
  if (media.mime?.startsWith('image/')) {
    return (
      <img
        src={adresseDuMedia(media.formats?.thumbnail?.url ?? media.url)}
        alt={media.alternativeText || media.name || ''}
        loading="lazy"
        style={{ ...CADRE, display: 'block', objectFit: 'cover' }}
      />
    );
  }
  // Vidéo ou autre fichier : pas d'aperçu, on indique son format.
  return (
    <Flex style={CADRE} background="neutral150" justifyContent="center" alignItems="center" title={media.name}>
      <Typography variant="sigma" textColor="neutral600">
        {(media.ext ?? '').replace('.', '') || 'média'}
      </Typography>
    </Flex>
  );
};
