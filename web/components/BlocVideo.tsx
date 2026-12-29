import type { Video } from '@/lib/contenu';
import { REL_EXTERNE } from '@/lib/lien';
import { adresseDeLaPage } from '@/lib/video';
import { IconeLecture } from './IconeLecture';
import { LecteurVideo } from './LecteurVideo';
import { LegendeDeBloc } from './LegendeDeBloc';
import commun from './commun.module.css';
import styles from './BlocVideo.module.css';

type Proprietes = { video: Video; legende: string | null };

function Cadre({ video, legende }: Proprietes) {
  switch (video.type) {
    case 'fichier':
      return (
        // « #t » : sans affiche, le navigateur montre une image du début au lieu d'un cadre vide
        // biome-ignore lint/a11y/useMediaCaption: Strapi n'a pas de champ pour les sous-titres
        <video className={`${commun.cadreVideo} ${styles.fichier}`} src={`${video.url}#t=0.1`} aria-label={legende ?? 'Vidéo'} controls playsInline preload="metadata" />
      );
    case 'hebergee':
      // L'id, pas l'adresse du lecteur : elle serait sinon dans la page avant le clic
      return <LecteurVideo video={{ hebergeur: video.hebergeur, id: video.id }} legende={legende} />;
    case 'lien':
      return (
        <a className={styles.lien} {...video.lien}>
          <IconeLecture />
          <span>
            <strong>Voir la vidéo</strong>
            <small>{video.domaine}</small>
          </span>
        </a>
      );
  }
}

export function BlocVideo({ video, legende }: Proprietes) {
  return (
    <figure className="bloc-video">
      <Cadre video={video} legende={legende} />
      <LegendeDeBloc legende={legende}>
        {video.type === 'hebergee' && (
          <a className={styles.page} href={adresseDeLaPage(video)} rel={REL_EXTERNE}>
            Voir sur {video.hebergeur}
          </a>
        )}
      </LegendeDeBloc>
    </figure>
  );
}
