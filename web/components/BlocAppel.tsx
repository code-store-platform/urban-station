import type { Bouton } from '@/lib/contenu';
import { composerUnTitre, espacesInsecables } from '@/lib/typographie';
import { BoutonSaisi } from './BoutonSaisi';
import styles from './BlocAppel.module.css';

type Proprietes = { titre: string | null; texte: string | null; bouton: Bouton | null };

/** Le titre est un paragraphe : il ne fait pas partie du plan de l'article. Un bouton seul n'a pas de carte. */
export function BlocAppel({ titre, texte, bouton }: Proprietes) {
  return (
    <div className={`bloc-appel ${titre || texte ? styles.carte : styles.seul}`}>
      {titre && <p className={styles.titre}>{composerUnTitre(titre)}</p>}
      {texte && <p className={styles.texte}>{espacesInsecables(texte)}</p>}
      <BoutonSaisi bouton={bouton} />
    </div>
  );
}
