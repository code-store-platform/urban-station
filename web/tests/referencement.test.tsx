import { renderToStaticMarkup } from 'react-dom/server';
import Page, { generateMetadata } from '@/app/[[...chemin]]/page';
import { metadata as metadonneesCommunes } from '@/app/layout';
import { Lieu } from '@/components/Lieu';
import { lireUnLieu } from '@/lib/lieu';
import { appels, SITE, simulerStrapi } from './reseau';

// Next.js remplace ces deux imports à la compilation
jest.mock('next/font/local', () => () => ({ variable: '' }));
jest.mock('@/app/globals.css', () => ({}));

const STRAPI = 'http://strapi.test:1337';
const IMAGE = { url: '/uploads/partage.jpg', alternativeText: 'La façade', width: 1200, height: 630, mime: 'image/jpeg' };
const IMAGE_OG = { url: `${STRAPI}/uploads/partage.jpg`, alt: 'La façade', width: 1200, height: 630 };
const SEO = { metaTitre: 'Titre SEO', metaDescription: 'Description SEO' };
const ARTICLE = { titre: 'Choisir ses bureaux', datePublication: '2026-12-11', seo: { ...SEO, imagePartage: IMAGE } };
const LIEU = { nom: 'Daumesnil', adresse: { rue: '9 rue Brahms', codePostal: '75012', ville: 'Paris' }, seo: { ...SEO, imagePartage: IMAGE } };

/** Les métadonnées de la page dont Strapi renvoie ce contenu. */
function decrire(type: 'article' | 'lieu', contenu: unknown, chemin: string[]) {
  simulerStrapi({ data: [{ contenttype: `api::${type}.${type}` }] }, { data: [contenu] });
  return generateMetadata({ params: Promise.resolve({ chemin }) });
}
const decrireLArticle = (reste = {}) => decrire('article', { ...ARTICLE, ...reste }, ['blog', 'choisir']);
const decrireLeLieu = (reste = {}) => decrire('lieu', { ...LIEU, ...reste }, ['lieux', 'daumesnil']);

describe('les métadonnées', () => {
  it("décrivent un article, avec son image et sa date", async () => {
    expect(await decrireLArticle()).toEqual({
      title: 'Titre SEO',
      description: 'Description SEO',
      alternates: { canonical: `${SITE}/blog/choisir` },
      robots: { index: false, follow: false },
      openGraph: {
        type: 'article',
        publishedTime: '2026-12-11',
        title: 'Titre SEO',
        description: 'Description SEO',
        url: `${SITE}/blog/choisir`,
        siteName: 'Urban Station',
        locale: 'fr_FR',
        images: [IMAGE_OG],
      },
      twitter: { card: 'summary_large_image' },
    });
  });

  it('décrivent un lieu, sans date', async () => {
    const { openGraph, alternates, twitter } = await decrireLeLieu({ datePublication: '2026-12-11' });
    expect(alternates).toEqual({ canonical: `${SITE}/lieux/daumesnil` });
    expect(openGraph).toEqual({
      type: 'website',
      title: 'Titre SEO',
      description: 'Description SEO',
      url: `${SITE}/lieux/daumesnil`,
      siteName: 'Urban Station',
      locale: 'fr_FR',
      images: [IMAGE_OG],
    });
    expect(twitter).toEqual({ card: 'summary_large_image' });
  });

  it.each([undefined, null, 'hier'])('ne datent pas un article dont la date est « %s »', async (datePublication) => {
    const { openGraph } = await decrireLArticle({ datePublication });
    expect(openGraph).toMatchObject({ type: 'article' });
    expect(openGraph).not.toHaveProperty('publishedTime', expect.anything());
  });

  it.each([
    ['sans image', SEO],
    ["avec un média qui n'est pas une image", { ...SEO, imagePartage: { ...IMAGE, mime: 'video/mp4' } }],
  ])('se contentent de la petite carte %s', async (_cas, seo) => {
    const { openGraph, twitter } = await decrireLArticle({ seo });
    expect(openGraph?.images).toEqual([]);
    expect(twitter).toEqual({ card: 'summary' });
  });

  it('se rabattent sur le titre du contenu, sans description', async () => {
    const { title, description, openGraph } = await decrireLeLieu({ seo: null });
    expect({ title, description }).toEqual({ title: 'Daumesnil', description: null });
    expect(openGraph?.title).toBe('Daumesnil');
    expect(openGraph?.description).toBeUndefined();
  });

  it("demandent l'image de partage à Strapi, champ par champ", async () => {
    await decrireLeLieu();
    const demandes = [...(appels()[1]?.url.searchParams ?? [])].filter(([cle]) => cle.startsWith('populate[seo][populate][imagePartage][fields]'));
    expect(demandes.map(([, champ]) => champ)).toEqual(['url', 'alternativeText', 'width', 'height', 'mime']);
  });

  it("ne tirent l'adresse canonique que des segments, pas des paramètres", async () => {
    simulerStrapi({ data: [{ contenttype: 'api::article.article' }] }, { data: [ARTICLE] });
    const proprietes = { params: Promise.resolve({ chemin: ['blog', 'choisir'] }), searchParams: Promise.resolve({ status: 'draft' }) };
    expect((await generateMetadata(proprietes)).alternates).toEqual({ canonical: `${SITE}/blog/choisir` });
  });

  it("échouent en nommant l'adresse du site absente", async () => {
    delete process.env.SITE_URL;
    await expect(decrireLArticle()).rejects.toThrow('SITE_URL');
  });

  // Next.js sert la page sans aucune métadonnée quand generateMetadata échoue : le noindex commun disparaîtrait aussi
  it("font échouer la page elle-même sans l'adresse du site", async () => {
    delete process.env.SITE_URL;
    simulerStrapi({ data: [{ contenttype: 'api::article.article' }] }, { data: [ARTICLE] });
    await expect(Page({ params: Promise.resolve({ chemin: ['blog', 'choisir'] }) })).rejects.toThrow('SITE_URL');
  });
});

describe("l'indexation d'une page", () => {
  it('est ouverte par « oui »', async () => {
    process.env.INDEXATION = 'oui';
    expect((await decrireLArticle()).robots).toEqual({ index: true, follow: true });
  });

  it.each(['true', 'OUI '])('reste fermée avec « %s »', async (valeur) => {
    process.env.INDEXATION = valeur;
    expect((await decrireLArticle()).robots).toEqual({ index: false, follow: false });
  });

  it('reste fermée pour une page introuvable, qui garde la règle commune', async () => {
    process.env.INDEXATION = 'oui';
    simulerStrapi({ data: [] });
    expect(await generateMetadata({ params: Promise.resolve({ chemin: ['inconnue'] }) })).toEqual({ title: 'Page introuvable' });
    expect(metadonneesCommunes.robots).toEqual({ index: false, follow: false });
  });
});

it('ajoute le nom du site au titre de chaque page', () => {
  expect(metadonneesCommunes.title).toEqual({ default: 'Urban Station', template: '%s | Urban Station' });
});

describe('les données structurées', () => {
  const BALISE = /<script type="application\/ld\+json">(.*?)<\/script>/g;
  function rendre(jsonLd: unknown) {
    const lieu = lireUnLieu({ ...LIEU, donneesStructurees: { jsonLd } }, STRAPI);
    if (!lieu) throw new Error('Un lieu était attendu');
    return renderToStaticMarkup(<Lieu lieu={lieu} />);
  }
  const contenus = (html: string) => [...html.matchAll(BALISE)].map(([, json]) => JSON.parse(json ?? ''));

  it.each([
    ['un objet', { '@context': 'https://schema.org', name: 'L\'"Atelier" & co > été' }],
    ['une liste', [{ '@type': 'Place' }]],
  ])('sont rendues telles quelles : %s', (_cas, jsonLd) => {
    expect(contenus(rendre(jsonLd))).toEqual([jsonLd]);
  });

  it.each([null, undefined, '{"@type":"Place"}', 3, true])('ne rendent rien pour %p', (jsonLd) => {
    expect(rendre(jsonLd)).not.toContain('<script');
  });

  it("ne rendent rien sans le composant, ni s'il est mal formé", () => {
    expect(lireUnLieu(LIEU, STRAPI)?.donneesStructurees).toBeNull();
    expect(lireUnLieu({ ...LIEU, donneesStructurees: 'x' }, STRAPI)?.donneesStructurees).toBeNull();
  });

  it('ne laissent pas une valeur fermer la balise', () => {
    const jsonLd = { name: '</script><script>alert(1)</script><!--' };
    const html = rendre(jsonLd);
    expect(html.match(/<\/script/g)).toHaveLength(1);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<!--');
    expect(html).toContain('\\u003c/script>');
    expect(contenus(html)).toEqual([jsonLd]);
  });

  it('sont demandées à Strapi pour un lieu', async () => {
    await decrireLeLieu();
    expect(appels()[1]?.url.searchParams.get('populate[donneesStructurees][fields][0]')).toBe('jsonLd');
  });
});
