/** Vérifications de forme des données reçues, partagées par la lecture de Strapi et le rendu. */

export const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> =>
  typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);

export const lireUneListe = (valeur: unknown): unknown[] => (Array.isArray(valeur) ? valeur : []);

/** Le texte, ou null s'il est absent ou vide. */
export const lireUnTexte = (valeur: unknown): string | null =>
  typeof valeur === 'string' && valeur.trim() !== '' ? valeur : null;
