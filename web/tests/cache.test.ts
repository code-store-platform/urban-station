import { revalidateTag } from 'next/cache';
import { POST } from '@/app/cache/route';
import { appels } from './reseau';

jest.mock('next/cache', () => ({ revalidateTag: jest.fn() }));

const SECRET = 'secret-de-test';
const vider = jest.mocked(revalidateTag);

const demande = (autorisation?: string) =>
  new Request('https://site.test/cache', {
    method: 'POST',
    headers: autorisation === undefined ? {} : { Authorization: autorisation },
    body: '{"event":"entry.publish"}',
  });

beforeEach(() => {
  process.env.CACHE_SECRET = SECRET;
  vider.mockReset();
});

it('vide le cache avec le bon secret, sans lire le corps ni appeler Strapi', async () => {
  const requete = demande(`Bearer ${SECRET}`);
  const reponse = await POST(requete);
  expect(reponse.status).toBe(204);
  expect(await reponse.text()).toBe('');
  expect(reponse.headers.get('Cache-Control')).toBe('no-store');
  expect(vider.mock.calls).toEqual([['strapi', { expire: 0 }]]);
  expect(requete.bodyUsed).toBe(false);
  expect(appels()).toEqual([]);
});

it.each([
  ['un autre secret de même longueur', `Bearer ${SECRET.replace('s', 'x')}`],
  ['un secret plus court', 'Bearer secret'],
  ['un secret plus long', `Bearer ${SECRET}-de-plus`],
  ['aucun en-tête', undefined],
  ['« Bearer » sans valeur', 'Bearer '],
  ['le bon secret sans « Bearer »', SECRET],
])('répond 401 et ne vide rien : %s', async (_cas, autorisation) => {
  const requete = demande(autorisation);
  const reponse = await POST(requete);
  expect(reponse.status).toBe(401);
  expect(await reponse.text()).toBe('');
  expect(reponse.headers.get('Cache-Control')).toBe('no-store');
  expect(vider).not.toHaveBeenCalled();
  expect(requete.bodyUsed).toBe(false);
});

it.each([
  ['absent', undefined, `Bearer ${SECRET}`],
  ['absent, sans en-tête', undefined, undefined],
  ['vide', '', 'Bearer '],
  ['fait d’espaces', '   ', 'Bearer    '],
])('répond 404 et ne vide rien quand CACHE_SECRET est %s', async (_cas, secret, autorisation) => {
  if (secret === undefined) delete process.env.CACHE_SECRET;
  else process.env.CACHE_SECRET = secret;
  const reponse = await POST(demande(autorisation));
  expect(reponse.status).toBe(404);
  expect(vider).not.toHaveBeenCalled();
});

it('ignore les espaces autour du secret : collé dans Render avec un espace, il fermerait le webhook sans un mot', async () => {
  process.env.CACHE_SECRET = ` ${SECRET} \n`;
  expect((await POST(demande(`Bearer ${SECRET}`))).status).toBe(204);
});
