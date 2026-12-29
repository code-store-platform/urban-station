'use client'; // Le lecteur, et les cookies de l'hébergeur, n'arrivent qu'au clic du visiteur

import { useId, useState } from 'react';
import { adresseDuLecteur, type VideoHebergee } from '@/lib/video';
import { IconeLecture } from './IconeLecture';
import commun from './commun.module.css';
import styles from './LecteurVideo.module.css';

type Proprietes = { video: VideoHebergee; legende: string | null };

/** Le bouton cliqué disparaît : sans cela, le clavier repartirait du début de la page. */
const prendreLeFocus = (cadre: HTMLIFrameElement | null) => cadre?.focus();

/** YouTube refuse de lire sans connaître le site d'origine : il reçoit notre domaine, pas l'adresse de la page. */
export function LecteurHeberge({ video, legende }: Proprietes) {
  return (
    <iframe
      ref={prendreLeFocus}
      className={commun.cadreVideo}
      src={adresseDuLecteur(video)}
      title={`Lecteur ${video.hebergeur}${legende ? ` : ${legende}` : ''}`}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      loading="lazy"
      sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
    />
  );
}

export function LecteurVideo({ video, legende }: Proprietes) {
  const [lance, lancer] = useState(false);
  const avis = useId();
  if (lance) return <LecteurHeberge video={video} legende={legende} />;
  return (
    <div className={`${commun.cadreVideo} ${styles.attente}`}>
      <p className={styles.hebergeur}>{video.hebergeur}</p>
      <button type="button" aria-describedby={avis} onClick={() => lancer(true)}>
        <span>
          <IconeLecture />
        </span>
        Lire la vidéo
      </button>
      <p className={styles.avis} id={avis}>
        {`La lecture charge le lecteur de ${video.hebergeur}, qui peut déposer des cookies et recevoir votre adresse IP.`}
      </p>
    </div>
  );
}
