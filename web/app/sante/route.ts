/** Adresse vérifiée par Render : l'accueil répond 404, et une réponse 4xx annulerait le déploiement. N'appelle pas Strapi, dont une panne ne doit pas arrêter le site. */
export function GET() {
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
