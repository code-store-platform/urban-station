/** Vérifications de forme des données reçues, partagées par la lecture de Strapi et le rendu. */

export const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> =>
  typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);

export const lireUneListe = (valeur: unknown): unknown[] => (Array.isArray(valeur) ? valeur : []);

/** Le texte, ou null s'il est absent ou vide. */
export const lireUnTexte = (valeur: unknown): string | null =>
  typeof valeur === 'string' && valeur.trim() !== '' ? valeur : null;

/** La date telle que Strapi l'écrit, ou null si elle est illisible. */
export function lireUneDate(valeur: unknown): string | null {
  const date = lireUnTexte(valeur);
  return date !== null && !Number.isNaN(Date.parse(date)) ? date : null;
}

/** Lit chaque objet d'une liste, et écarte ce qui n'en est pas un ou que `lire` refuse. */
export const lireChaque = <T>(valeur: unknown, lire: (brut: Record<string, unknown>, rang: number) => T | null): T[] =>
  lireUneListe(valeur)
    .map((brut, rang) => (estUnObjet(brut) ? lire(brut, rang) : null))
    .filter((lu): lu is T => lu !== null);

/** Les noms d'une liste d'objets, par exemple des rubriques. */
export const lireLesNoms = (valeur: unknown): string[] => lireChaque(valeur, ({ nom }) => lireUnTexte(nom));
