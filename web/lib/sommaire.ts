/** Ce que l'on tire du texte d'un article : son sommaire, avec les ancres des intertitres, et son temps de lecture. */
import type { Bloc } from './contenu';
import { estUnObjet, lireUneListe } from './gardes';

export type Entree = { ancre: string; titre: string };

/** Une entrée par nœud de titre : la page y prend les identifiants de ses h2, et le sommaire ses liens. */
export type Sommaire = ReadonlyMap<unknown, Entree>;

const MOTS_PAR_MINUTE = 200;

const LONGUEUR_D_ANCRE = 80;

// Identifiant de <main> dans app/layout.tsx
const ANCRES_RESERVEES = ['contenu'];

/** Les parties qui suivent le texte d'un article, et que son sommaire annonce. */
export const A_RETENIR: Entree = { ancre: 'a-retenir', titre: 'À retenir' };
export const QUESTIONS: Entree = { ancre: 'questions-frequentes', titre: 'Questions fréquentes' };

/** Le h1 de la page est le titre du contenu : un intertitre commence au niveau 2. */
export const lireLeNiveau = ({ level }: Record<string, unknown>) =>
  typeof level === 'number' ? Math.min(Math.max(Math.trunc(level), 2), 6) : 2;

/** Les seuls nœuds que la page affiche, et dont le texte compte. Strapi pose une sous-liste à côté des éléments. */
const TYPES_DE_LISTE = ['list-item', 'list'];
const TYPES_HORS_LISTE = ['text', 'paragraph', 'heading', 'list', 'quote', 'link'];

export function lireLesNoeuds(valeur: unknown, types = TYPES_HORS_LISTE) {
  return lireUneListe(valeur)
    .filter(estUnObjet)
    .filter(({ type }) => typeof type === 'string' && types.includes(type));
}

export const lireLesEnfants = ({ type, children }: Record<string, unknown>) =>
  lireLesNoeuds(children, type === 'list' ? TYPES_DE_LISTE : TYPES_HORS_LISTE);

function lireLeTexte(noeud: Record<string, unknown>): string {
  if (noeud.type === 'text') return typeof noeud.text === 'string' ? noeud.text : '';
  // Deux éléments d'une liste ne forment pas un seul mot
  return lireLesEnfants(noeud).map(lireLeTexte).join(noeud.type === 'list' ? ' ' : '');
}

const lireLesTextes = (blocs: Bloc[]) => blocs.flatMap((bloc) => (bloc.type === 'texte-riche' ? lireLesNoeuds(bloc.noeuds) : []));

/** NFKD sépare les accents de leur lettre et ramène « ᵉ » ou « ² » à un signe simple, mais laisse « œ » et « æ ». */
const enAncre = (titre: string) =>
  titre
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Coupe au dernier trait d'union qui tient dans la limite, ou au milieu d'un mot plus long qu'elle. */
function couper(ancre: string, longueur: number) {
  if (ancre.length <= longueur) return ancre;
  const trait = ancre.lastIndexOf('-', longueur);
  return ancre.slice(0, trait > 0 ? trait : longueur);
}

/**
 * Les h2 des blocs de texte, dans l'ordre, puis les parties qui suivent le texte : leur ancre est fixe, un h2 ne la prend pas.
 * Un titre vide, ou fait de caractères invisibles, n'y est pas.
 */
export function lireLeSommaire(blocs: Bloc[], parties: Entree[] = []): Sommaire {
  const sommaire = new Map<unknown, Entree>();
  const prises = new Set([...ANCRES_RESERVEES, ...parties.map(({ ancre }) => ancre)]);
  for (const noeud of lireLesTextes(blocs)) {
    if (noeud.type !== 'heading' || lireLeNiveau(noeud) !== 2) continue;
    const titre = lireLeTexte(noeud).trim();
    if (!/[^\s\p{Cf}]/u.test(titre)) continue;
    const base = enAncre(titre) || `section-${sommaire.size + 1}`;
    let ancre = couper(base, LONGUEUR_D_ANCRE);
    for (let rang = 2; prises.has(ancre); rang++) {
      const suffixe = `-${rang}`;
      ancre = couper(base, LONGUEUR_D_ANCRE - suffixe.length) + suffixe;
    }
    prises.add(ancre);
    sommaire.set(noeud, { ancre, titre });
  }
  for (const partie of parties) sommaire.set(partie, partie);
  return sommaire;
}

/** En minutes, arrondi au-dessus ; null sans aucun mot. Un signe isolé, comme « : », n'est pas un mot. */
export function tempsDeLecture(blocs: Bloc[]): number | null {
  const mots = lireLesTextes(blocs)
    .flatMap((noeud) => lireLeTexte(noeud).split(/\s+/))
    .filter((mot) => /[\p{L}\p{N}]/u.test(mot));
  return mots.length > 0 ? Math.ceil(mots.length / MOTS_PAR_MINUTE) : null;
}
