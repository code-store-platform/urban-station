import type { Bloc as ContenuDeBloc } from '@/lib/contenu';
import type { Sommaire } from '@/lib/sommaire';
import { BlocAppel } from './BlocAppel';
import { BlocCitation } from './BlocCitation';
import { BlocGalerie } from './BlocGalerie';
import { BlocImage } from './BlocImage';
import { BlocVideo } from './BlocVideo';
import { TexteRiche } from './TexteRiche';

type Proprietes = { bloc: ContenuDeBloc; sommaire?: Sommaire; sizes?: string };

/** Choisit le composant d'un bloc. Les types inconnus sont déjà écartés à la lecture (lib/contenu.ts). */
export function Bloc({ bloc, sommaire, sizes }: Proprietes) {
  switch (bloc.type) {
    case 'texte-riche':
      return <TexteRiche noeuds={bloc.noeuds} sommaire={sommaire} />;
    case 'image':
      return <BlocImage image={bloc.image} legende={bloc.legende} sizes={sizes} />;
    case 'citation':
      return <BlocCitation texte={bloc.texte} auteur={bloc.auteur} fonction={bloc.fonction} />;
    case 'appel':
      return <BlocAppel titre={bloc.titre} texte={bloc.texte} bouton={bloc.bouton} />;
    case 'video':
      return <BlocVideo video={bloc.video} legende={bloc.legende} />;
    case 'galerie':
      return <BlocGalerie images={bloc.images} legende={bloc.legende} sizes={sizes} />;
  }
}
