/** Répond 404 à une adresse mal encodée (« /%E0%A4%A ») : Next.js répondrait 500 avant d'atteindre la page. */
export function proxy(requete: Request) {
  try {
    decodeURIComponent(new URL(requete.url).pathname);
  } catch {
    // Seul un encodage invalide lève une erreur ici : c'est la réponse, pas une panne
    return new Response(null, { status: 404 });
  }
}

export const config = { matcher: '/((?!_next/).*)' };
