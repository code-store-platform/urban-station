import { composerUnTitre } from '@/lib/typographie';
import { BoutonDeLien } from './BoutonDeLien';
import type { Lien } from './liens';
import { Symbole } from './Symbole';
import { Telephone } from './Telephone';
import commun from './commun.module.css';
import styles from './BandeDeContact.module.css';

type Proprietes = { titre: string | null; texte: string | null; lien: Lien };

/** Conclut un article ou un lieu. Le formulaire lui-même est sur la page de contact : ici, un bouton y mène. */
export function BandeDeContact({ titre, texte, lien }: Proprietes) {
  return (
    <section className={styles.bande}>
      {titre && (
        <h2 className={commun.titreEtSymbole}>
          {composerUnTitre(titre)}
          <Symbole nom="trefle" />
        </h2>
      )}
      <div>
        {texte && <p>{texte}</p>}
        <BoutonDeLien lien={lien} />
        <Telephone />
      </div>
    </section>
  );
}
