import type { SectionDeType } from '@/lib/lieu';
import { composerUnTitre } from '@/lib/typographie';
import { BoutonSaisi } from './BoutonSaisi';
import { Photo } from './Photo';
import { Symbole } from './Symbole';

export function SectionCartes({ section: { titre, fond, colonnes, cartes } }: { section: SectionDeType<'cartes'> }) {
  return (
    <section className={`lieu-cartes fond-${fond}`}>
      {titre && (
        <h2>
          {composerUnTitre(titre)}
          <Symbole nom="tulipe" />
        </h2>
      )}
      <ul className={`colonnes-${colonnes}`}>
        {cartes.map((carte, rang) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et deux cartes peuvent porter le même titre
          <li key={rang}>
            {carte.image && <Photo image={carte.image} sizes="(max-width: 760px) 100vw, 45vw" />}
            <h3>{composerUnTitre(carte.titre)}</h3>
            {carte.texte && <p>{carte.texte}</p>}
            <BoutonSaisi bouton={carte.bouton} />
          </li>
        ))}
      </ul>
    </section>
  );
}
