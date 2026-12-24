/** Remplace l'espace avant « : ; ? ! » et à l'intérieur des guillemets : le signe ne passe pas seul à la ligne. */
export const espacesInsecables = (texte: string) => texte.replace(/ (?=[:;?!»])|(?<=«) /g, '\u00a0');
