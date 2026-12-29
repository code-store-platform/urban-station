import type { Bloc as ContenuDeBloc } from '@/lib/contenu';
import { BlocCitation } from './BlocCitation';
import { BlocImage } from './BlocImage';
import { TexteRiche } from './TexteRiche';

/** Choisit le composant d'un bloc. Les types inconnus sont déjà écartés à la lecture (lib/contenu.ts). */
export function Bloc({ bloc }: { bloc: ContenuDeBloc }) {
  switch (bloc.type) {
    case 'texte-riche':
      return <TexteRiche noeuds={bloc.noeuds} />;
    case 'image':
      return <BlocImage image={bloc.image} legende={bloc.legende} />;
    case 'citation':
      return <BlocCitation texte={bloc.texte} auteur={bloc.auteur} fonction={bloc.fonction} />;
  }
}
