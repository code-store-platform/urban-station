/** Rend le JSON de l'éditeur « blocks » de Strapi en éléments React, jamais en HTML brut. */
import { createElement, Fragment, type ReactNode } from 'react';
import { estUnObjet, lireUneListe } from '@/lib/gardes';
import { espacesInsecables } from '@/lib/typographie';

const STYLES = [
  ['code', 'code'],
  ['bold', 'strong'],
  ['italic', 'em'],
  ['underline', 'u'],
  ['strikethrough', 's'],
] as const;

const PROTOCOLES = ['http:', 'https:', 'mailto:', 'tel:'];
const SITE = 'https://site.invalid';

/** Les attributs d'un lien, ou null si son adresse n'est pas sûre (javascript:, //autre-site...). */
function lireLeLien(url: unknown): { href: string; rel?: string } | null {
  if (typeof url !== 'string') return null;
  if (url.startsWith('/')) {
    // Résolue comme le ferait un navigateur : « //site » ou « /\site » mènent ailleurs
    return URL.canParse(url, SITE) && new URL(url, SITE).origin === SITE ? { href: url } : null;
  }
  if (!URL.canParse(url)) return null;
  const { protocol } = new URL(url);
  if (!PROTOCOLES.includes(protocol)) return null;
  return protocol.startsWith('http') ? { href: url, rel: 'noopener noreferrer' } : { href: url };
}

// Les enfants sont passés en arguments : le contenu est fixe, React n'a pas besoin de clés
const element = (balise: string | typeof Fragment, enfants: ReactNode[], attributs: object | null = null) =>
  createElement(balise, attributs, ...enfants);

const rendreLesEnfants = (noeud: Record<string, unknown>, dansUnTitre = false) =>
  lireUneListe(noeud.children).map((enfant) => rendreUnNoeud(enfant, dansUnTitre));

/** Strapi pose une sous-liste à côté des éléments ; en HTML, elle va dans l'élément qui la précède. */
function rendreUneListe(noeud: Record<string, unknown>) {
  const elements: ReactNode[][] = [];
  for (const enfant of lireUneListe(noeud.children)) {
    if (!estUnObjet(enfant)) continue;
    const precedent = elements.at(-1);
    if (enfant.type === 'list-item') elements.push(rendreLesEnfants(enfant));
    else if (enfant.type === 'list' && precedent) precedent.push(rendreUneListe(enfant));
    else if (enfant.type === 'list') elements.push([rendreUneListe(enfant)]);
  }
  return element(
    noeud.format === 'ordered' ? 'ol' : 'ul',
    elements.map((contenu) => element('li', contenu)),
  );
}

/** Un nœud inconnu ne rend rien. */
function rendreUnNoeud(noeud: unknown, dansUnTitre = false): ReactNode {
  if (!estUnObjet(noeud)) return null;
  switch (noeud.type) {
    case 'text':
      return typeof noeud.text === 'string'
        ? STYLES.reduce<ReactNode>(
            (contenu, [style, balise]) => (noeud[style] === true ? element(balise, [contenu]) : contenu),
            dansUnTitre ? espacesInsecables(noeud.text) : noeud.text,
          )
        : null;
    case 'paragraph':
      return element('p', rendreLesEnfants(noeud));
    case 'heading': {
      // Le h1 de la page est le titre de l'article
      const niveau = typeof noeud.level === 'number' ? Math.min(Math.max(Math.trunc(noeud.level), 2), 6) : 2;
      return element(`h${niveau}`, rendreLesEnfants(noeud, true));
    }
    case 'list':
      return rendreUneListe(noeud);
    case 'quote':
      return element('blockquote', rendreLesEnfants(noeud));
    case 'link': {
      const lien = lireLeLien(noeud.url);
      return element(lien ? 'a' : Fragment, rendreLesEnfants(noeud, dansUnTitre), lien);
    }
    default:
      return null;
  }
}

export function TexteRiche({ noeuds }: { noeuds: unknown[] }) {
  return <div className="texte-riche">{element(Fragment, noeuds.map((noeud) => rendreUnNoeud(noeud)))}</div>;
}
