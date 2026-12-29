/** Remplace l'espace avant « : ; ? ! » et à l'intérieur des guillemets : le signe ne passe pas seul à la ligne. */
export const espacesInsecables = (texte: string) => texte.replace(/ (?=[:;?!»])|(?<=«) /g, '\u00a0');

/** Pour les titres : ajoute aux espaces insécables un trait d'union insécable entre deux lettres (« au-delà »). */
export const composerUnTitre = (texte: string) =>
  espacesInsecables(texte).replace(/(?<=[\p{L}\p{M}])-(?=\p{L})/gu, '-\u2060');

/** Une citation entre guillemets français. Celle qui commence déjà par un guillemet garde ceux de la saisie. */
export function entreGuillemets(texte: string) {
  const citation = texte.trim();
  return espacesInsecables(citation === '' || /^[«“"]/.test(citation) ? citation : `« ${citation} »`);
}
