import type { SectionDeType } from '@/lib/lieu';
import { composerUnTitre } from '@/lib/typographie';
import { BoutonDeVisite } from './BoutonDeVisite';
import { TELEPHONE } from './liens';
import { Symbole } from './Symbole';

/** Le formulaire lui-même est sur la page de contact : ici, un bouton y mène. */
export function SectionFormulaire({ section: { titre, texte } }: { section: SectionDeType<'formulaire'> }) {
  return (
    <section className="lieu-visite">
      {titre && (
        <h2>
          {composerUnTitre(titre)}
          <Symbole nom="trefle" />
        </h2>
      )}
      <div>
        {texte && <p>{texte}</p>}
        <BoutonDeVisite />
        <a className="lieu-telephone" href={TELEPHONE.adresse}>
          {TELEPHONE.nom}
        </a>
      </div>
    </section>
  );
}
