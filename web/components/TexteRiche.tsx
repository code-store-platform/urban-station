/** Rend le JSON de l'éditeur « blocks » de Strapi en éléments React, jamais en HTML brut. */
import { createElement, Fragment, type ReactNode } from 'react';
import { lireUnLien } from '@/lib/lien';
import { lireLeNiveau, lireLesEnfants, lireLesNoeuds, type Sommaire } from '@/lib/sommaire';
import { composerUnTitre } from '@/lib/typographie';

const STYLES = [
  ['code', 'code'],
  ['bold', 'strong'],
  ['italic', 'em'],
  ['underline', 'u'],
  ['strikethrough', 's'],
] as const;

// Les enfants sont passés en arguments : le contenu est fixe, React n'a pas besoin de clés
const element = (balise: string | typeof Fragment, enfants: ReactNode[], attributs: object | null = null) =>
  createElement(balise, attributs, ...enfants);

const rendreLesEnfants = (noeud: Record<string, unknown>, dansUnTitre = false) =>
  lireLesEnfants(noeud).map((enfant) => rendreUnNoeud(enfant, dansUnTitre));

/** Strapi pose une sous-liste à côté des éléments ; en HTML, elle va dans l'élément qui la précède. */
function rendreUneListe(noeud: Record<string, unknown>) {
  const elements: ReactNode[][] = [];
  for (const enfant of lireLesEnfants(noeud)) {
    const precedent = elements.at(-1);
    if (enfant.type === 'list-item') elements.push(rendreLesEnfants(enfant));
    else if (precedent) precedent.push(rendreUneListe(enfant));
    else elements.push([rendreUneListe(enfant)]);
  }
  return element(
    noeud.format === 'ordered' ? 'ol' : 'ul',
    elements.map((contenu) => element('li', contenu)),
  );
}

/** Un nœud inconnu ne rend rien : il est déjà écarté à la lecture (lib/sommaire.ts). */
function rendreUnNoeud(noeud: Record<string, unknown>, dansUnTitre = false, ancre?: string): ReactNode {
  switch (noeud.type) {
    case 'text':
      return typeof noeud.text === 'string'
        ? STYLES.reduce<ReactNode>(
            (contenu, [style, balise]) => (noeud[style] === true ? element(balise, [contenu]) : contenu),
            dansUnTitre ? composerUnTitre(noeud.text) : noeud.text,
          )
        : null;
    case 'paragraph':
      return element('p', rendreLesEnfants(noeud));
    case 'heading':
      return element(`h${lireLeNiveau(noeud)}`, rendreLesEnfants(noeud, true), ancre ? { id: ancre } : null);
    case 'list':
      return rendreUneListe(noeud);
    case 'quote':
      return element('blockquote', rendreLesEnfants(noeud));
    case 'link': {
      const lien = lireUnLien(noeud.url);
      return element(lien ? 'a' : Fragment, rendreLesEnfants(noeud, dansUnTitre), lien);
    }
    default:
      return null;
  }
}

/** Avec un sommaire, chaque h2 qu'il contient reçoit son ancre. */
export function TexteRiche({ noeuds, sommaire }: { noeuds: unknown[]; sommaire?: Sommaire }) {
  const enfants = lireLesNoeuds(noeuds).map((noeud) => rendreUnNoeud(noeud, false, sommaire?.get(noeud)?.ancre));
  return <div className="texte-riche">{element(Fragment, enfants)}</div>;
}
