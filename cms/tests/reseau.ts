/**
 * Réseau coupé pendant les tests : seul le poste local est joignable. Chaque appel sortant
 * est noté, et échoue sauf si le test a prévu une réponse pour cet hôte.
 */

type Appel = { url: string; entetes: Headers };

const fetchDOrigine = globalThis.fetch;
const appels: Appel[] = [];
const reponses = new Map<string, unknown>();

globalThis.fetch = async (adresse, options) => {
  const requete = adresse instanceof Request ? adresse : undefined;
  const url = new URL(requete?.url ?? String(adresse));
  if (['localhost', '127.0.0.1'].includes(url.hostname)) return fetchDOrigine(adresse, options);
  appels.push({ url: url.href, entetes: new Headers(options?.headers ?? requete?.headers) });
  if (!reponses.has(url.hostname)) throw new Error('appel réseau coupé pendant les tests');
  return Response.json(reponses.get(url.hostname));
};

/** Appels sortants du test en cours. */
export const appelsSortants = (): readonly Appel[] => appels;

/** Réponse JSON donnée par un hôte, jusqu'à la fin du test. */
export const simulerReponse = (hote: string, corps: unknown) => {
  reponses.set(hote, corps);
};

beforeEach(() => {
  appels.length = 0;
  reponses.clear();
});
