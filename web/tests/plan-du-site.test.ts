import sitemap, { dynamic } from '@/app/sitemap';
import { appels, JETON, reseau, SITE, simulerStrapi } from './reseau';

const DATE = '2026-12-11T09:00:00.000Z';
const entree = (url_path: unknown, updatedAt: unknown = DATE) => ({ updatedAt, url_alias: [{ url_path }] });
const VIDE = { data: [] };

it('donne les articles et les lieux, avec leur date de modification', async () => {
  simulerStrapi({ data: [entree('/blog/un-article')] }, { data: [entree('/lieux/daumesnil')] });
  expect(await sitemap()).toEqual([
    { url: `${SITE}/blog/un-article`, lastModified: DATE },
    { url: `${SITE}/lieux/daumesnil`, lastModified: DATE },
  ]);
  expect(appels().map(({ url }) => url.pathname)).toEqual(['/api/articles', '/api/lieux']);
});

it('ne demande que la date et le chemin des contenus publiés, sans cache', async () => {
  simulerStrapi(VIDE, VIDE);
  expect(await sitemap()).toEqual([]);
  expect(appels()).toHaveLength(2);
  for (const { url, options } of appels()) {
    const parametres = Object.fromEntries(url.searchParams);
    expect(parametres).toMatchObject({
      'fields[0]': 'updatedAt',
      'populate[url_alias][fields][0]': 'url_path',
      'pagination[page]': '1',
      'pagination[pageSize]': '100',
    });
    expect(url.searchParams.has('status')).toBe(false);
    expect(url.searchParams.has('fields[1]')).toBe(false);
    expect(options).toMatchObject({ cache: 'no-store', headers: { Authorization: `Bearer ${JETON}` } });
  }
});

it('demande la page suivante tant que Strapi en renvoie une pleine', async () => {
  const cent = Array.from({ length: 100 }, (_, rang) => entree(`/blog/a-${rang}`));
  simulerStrapi({ data: cent }, { data: [entree('/blog/a-100')] }, VIDE);
  const plan = await sitemap();
  expect(plan).toHaveLength(101);
  expect(plan[100]?.url).toBe(`${SITE}/blog/a-100`);
  expect(appels().map(({ url }) => `${url.pathname} ${url.searchParams.get('pagination[page]')}`)).toEqual(['/api/articles 1', '/api/articles 2', '/api/lieux 1']);
});

it("s'arrête après une page pleine suivie d'une page vide", async () => {
  simulerStrapi({ data: Array.from({ length: 100 }, (_, rang) => entree(`/blog/a-${rang}`)) }, VIDE, VIDE);
  expect(await sitemap()).toHaveLength(100);
});

it('écarte une entrée sans chemin ou au chemin invalide', async () => {
  const invalides = [null, '', '/', '/a//b', '/a?status=draft', '//exemple.fr', 'https://exemple.fr/a', `/${'a'.repeat(500)}`].map((chemin) => entree(chemin));
  simulerStrapi({ data: [null, 3, { updatedAt: DATE }, { updatedAt: DATE, url_alias: [] }, ...invalides, entree('/blog/bon')] }, VIDE);
  expect(await sitemap()).toEqual([{ url: `${SITE}/blog/bon`, lastModified: DATE }]);
});

it('garde une page sans date de modification', async () => {
  simulerStrapi({ data: [entree('/blog/bon', null)] }, VIDE);
  expect(await sitemap()).toEqual([{ url: `${SITE}/blog/bon` }]);
});

it('échoue avec Strapi, plutôt que de donner un plan vide ou incomplet', async () => {
  simulerStrapi({ data: [entree('/blog/bon')] });
  reseau.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await expect(sitemap()).rejects.toThrow('Strapi a répondu 503 à /api/lieux');
});

it("échoue sans l'adresse du site", async () => {
  simulerStrapi(VIDE, VIDE);
  delete process.env.SITE_URL;
  await expect(sitemap()).rejects.toThrow('SITE_URL');
});

it("n'est pas figé à la compilation", () => {
  expect(dynamic).toBe('force-dynamic');
});
