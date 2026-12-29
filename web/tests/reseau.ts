/** Strapi simulé : aucun test n'utilise le réseau. L'importer suffit à préparer chaque test. */
export const JETON = 'jeton-de-test';
export const SITE = 'https://site.test';

export const reseau = jest.spyOn(globalThis, 'fetch');

/** Les réponses données dans l'ordre des appels ; un appel de trop échoue. */
export function simulerStrapi(...corps: unknown[]) {
  for (const contenu of corps) reseau.mockResolvedValueOnce(Response.json(contenu));
}

export const appels = () => reseau.mock.calls.map(([adresse, options]) => ({ url: new URL(String(adresse)), options }));

beforeEach(() => {
  process.env.STRAPI_URL = 'http://strapi.test:1337';
  process.env.STRAPI_JETON = JETON;
  process.env.SITE_URL = SITE;
  delete process.env.INDEXATION;
  delete process.env.CACHE_SECRET;
  reseau.mockReset();
  reseau.mockRejectedValue(new Error('Appel non prévu par le test'));
});
