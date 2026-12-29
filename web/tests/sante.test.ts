import { GET } from '@/app/sante/route';
import { appels } from './reseau';

it('répond 204, sans contenu', async () => {
  const reponse = await GET();
  expect(reponse.status).toBe(204);
  expect(await reponse.text()).toBe('');
});

it('n’appelle pas Strapi : une panne du CMS ne doit pas arrêter le site', async () => {
  await GET();
  expect(appels()).toEqual([]);
});

it('ne se garde pas en cache', async () => {
  expect((await GET()).headers.get('Cache-Control')).toBe('no-store');
});
