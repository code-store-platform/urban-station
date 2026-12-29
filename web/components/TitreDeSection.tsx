import type { ComponentProps } from 'react';
import { composerUnTitre } from '@/lib/typographie';
import { Symbole } from './Symbole';
import commun from './commun.module.css';

type Proprietes = { titre: string | null; symbole: ComponentProps<typeof Symbole>['nom'] | null };

/** Le titre d'une section à fond, avec son symbole. Rien sans titre. */
export function TitreDeSection({ titre, symbole }: Proprietes) {
  return (
    titre && (
      <h2 className={commun.titreEtSymbole}>
        {composerUnTitre(titre)}
        {symbole && <Symbole nom={symbole} />}
      </h2>
    )
  );
}
