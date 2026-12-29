import { lireLaPage } from '@/lib/strapi';
import { appels, JETON, reseau, simulerStrapi } from './reseau';

const CHEMIN = '/bureaux-a-paris/choisir-ses-bureaux';
const ALIAS = { data: [{ url_path: CHEMIN, contenttype: 'api::article.article' }] };
const IMAGE = { url: '/uploads/a.webp', alternativeText: 'Un bureau', width: 800, height: 600, mime: 'image/webp' };
const ARTICLE = {
  titre: 'Choisir ses bureaux',
  sousTitre: 'Quatre critères',
  datePublication: '2026-12-11',
  mediaPrincipal: IMAGE,
  rubriques: [{ nom: 'Bureaux' }],
  seo: { metaTitre: 'Titre SEO', metaDescription: 'Description SEO' },
  geo: {
    resume: 'En deux mots.',
    pointsCles: [{ texte: 'Un point.' }],
    faq: [{ question: 'Où ?', reponse: 'Ici.' }],
    sources: [{ titre: 'Une étude', url: 'https://www.etude.test/a' }],
    dateMiseAJour: '2026-12-12',
  },
  contenu: [
    { __component: 'blocs.texte-riche', texte: [{ type: 'paragraph', children: [] }] },
    { __component: 'blocs.inconnu' },
    { __component: 'blocs.image', image: IMAGE, legende: null },
    { __component: 'blocs.citation', texte: 'Bien.', auteur: 'Ada', fonction: null },
  ],
};

async function erreurDe(promesse: Promise<unknown>): Promise<string> {
  const erreur = await promesse.then(() => null, (raison: unknown) => raison);
  if (!(erreur instanceof Error)) throw new Error('Une erreur était attendue');
  // Le journal du serveur affiche aussi la pile et la cause
  return `${erreur.stack} ${String(erreur.cause)}`;
}

describe('une page trouvée', () => {
  it("lit l'alias, puis l'article à la même adresse", async () => {
    simulerStrapi(ALIAS, { data: [ARTICLE] });
    const image = { url: 'http://strapi.test:1337/uploads/a.webp', alt: 'Un bureau', largeur: 800, hauteur: 600 };
    expect(await lireLaPage(CHEMIN)).toEqual({
      type: 'article',
      titre: 'Choisir ses bureaux',
      sousTitre: 'Quatre critères',
      datePublication: '2026-12-11',
      mediaPrincipal: image,
      rubriques: ['Bureaux'],
      metaTitre: 'Titre SEO',
      metaDescription: 'Description SEO',
      imagePartage: null,
      dateMiseAJour: '2026-12-12',
      geo: {
        resume: 'En deux mots.',
        pointsCles: ['Un point.'],
        faq: [{ question: 'Où ?', reponse: 'Ici.' }],
        sources: [{ titre: 'Une étude', lien: { href: 'https://www.etude.test/a', rel: 'noopener noreferrer' }, domaine: 'etude.test' }],
      },
      blocs: [
        { type: 'texte-riche', cle: '0', noeuds: [{ type: 'paragraph', children: [] }] },
        { type: 'image', cle: '2', image, legende: null },
        { type: 'citation', cle: '3', texte: 'Bien.', auteur: 'Ada', fonction: null },
      ],
    });
    const [alias, article] = appels();
    expect(alias?.url.pathname).toBe('/api/webtools/url-alias');
    expect(alias?.url.searchParams.get('filters[url_path][$eq]')).toBe(CHEMIN);
    expect(article?.url.pathname).toBe('/api/articles');
    expect(article?.url.searchParams.get('filters[url_alias][url_path][$eq]')).toBe(CHEMIN);
  });

  it('demande un par un les champs du composant geo, sans jamais tout demander', async () => {
    simulerStrapi(ALIAS, { data: [ARTICLE] });
    await lireLaPage(CHEMIN);
    const parametres = [...(appels()[1]?.url.searchParams ?? [])];
    expect(parametres.filter(([nom]) => nom.startsWith('populate[geo]'))).toEqual([
      ['populate[geo][fields][0]', 'resume'],
      ['populate[geo][fields][1]', 'dateMiseAJour'],
      ['populate[geo][populate][pointsCles][fields][0]', 'texte'],
      ['populate[geo][populate][faq][fields][0]', 'question'],
      ['populate[geo][populate][faq][fields][1]', 'reponse'],
      ['populate[geo][populate][sources][fields][0]', 'titre'],
      ['populate[geo][populate][sources][fields][1]', 'url'],
    ]);
    expect(parametres.map(([, valeur]) => valeur)).not.toContain('*');
  });

  it('demande un par un les champs de l’appel à l’action, de la vidéo et de la galerie', async () => {
    simulerStrapi(ALIAS, { data: [ARTICLE] });
    await lireLaPage(CHEMIN);
    const parametres = [...(appels()[1]?.url.searchParams ?? [])];
    const duBloc = (nom: string) => parametres.filter(([cle]) => cle.startsWith(`populate[contenu][on][blocs.${nom}]`)).map(([cle, valeur]) => [cle.replace(/^.*?\[on\]\[[^\]]+\]/, ''), valeur]);
    expect(duBloc('appel-a-l-action')).toEqual([['[fields][0]', 'titre'], ['[fields][1]', 'texte'], ['[fields][2]', 'libelleBouton'], ['[fields][3]', 'lien']]);
    expect(duBloc('video')).toEqual([['[fields][0]', 'url'], ['[fields][1]', 'legende'], ['[populate][fichier][fields][0]', 'url'], ['[populate][fichier][fields][1]', 'mime']]);
    expect(duBloc('galerie')).toEqual([
      ['[fields][0]', 'legende'],
      ...['url', 'alternativeText', 'width', 'height', 'mime'].map((champ, rang) => [`[populate][medias][fields][${rang}]`, champ]),
    ]);
    expect(parametres.map(([, valeur]) => valeur)).not.toContain('*');
  });

  it("envoie le jeton dans l'en-tête Authorization, à Strapi seulement, sans demander de brouillon", async () => {
    simulerStrapi(ALIAS, { data: [ARTICLE] });
    await lireLaPage(CHEMIN);
    expect(appels()).toHaveLength(2);
    for (const { url, options } of appels()) {
      expect(url.origin).toBe('http://strapi.test:1337');
      expect(url.href).not.toContain(JETON);
      expect(url.searchParams.has('status')).toBe(false);
      expect(options?.headers).toEqual({ Authorization: `Bearer ${JETON}` });
      expect(options?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it('accepte un article réduit à son titre, et ignore les champs mal formés', async () => {
    simulerStrapi(ALIAS, {
      data: [{ titre: 'Seul', datePublication: 'hier', mediaPrincipal: { ...IMAGE, mime: 'video/mp4' }, rubriques: [null], contenu: [null, 3] }],
    });
    expect(await lireLaPage(CHEMIN)).toEqual({
      type: 'article',
      titre: 'Seul',
      sousTitre: null,
      datePublication: null,
      mediaPrincipal: null,
      rubriques: [],
      metaTitre: null,
      metaDescription: null,
      imagePartage: null,
      dateMiseAJour: null,
      geo: { resume: null, pointsCles: [], faq: [], sources: [] },
      blocs: [],
    });
  });
});

describe('une page introuvable', () => {
  it('répond null sans alias', async () => {
    simulerStrapi({ data: [] });
    expect(await lireLaPage(CHEMIN)).toBeNull();
    expect(reseau).toHaveBeenCalledTimes(1);
  });

  it.each(['api::espace.espace', 'constructor'])('répond null pour un type que le site ne connaît pas : %s', async (contenttype) => {
    simulerStrapi({ data: [{ contenttype }] });
    expect(await lireLaPage(CHEMIN)).toBeNull();
    expect(reseau).toHaveBeenCalledTimes(1);
  });

  it("répond null quand le contenu n'est pas publié", async () => {
    simulerStrapi(ALIAS, { data: [] });
    expect(await lireLaPage(CHEMIN)).toBeNull();
  });

  it.each([
    ["l'accueil", '/'],
    ['un segment vide', '/bureaux//a'],
    ['un retour en arrière', '/bureaux/../admin'],
    ['une requête', '/bureaux?status=draft'],
    ['une requête encodée', '/bureaux%3Fstatus=draft'],
    ['un paramètre de plus', '/bureaux&status=draft'],
    ['un fichier', '/robots.txt'],
    ['un accent encodé', '/%C3%A9t%C3%A9'],
    ['un retour à la ligne final', '/bureaux\n'],
    ['un chemin de 501 caractères', `/${'a'.repeat(500)}`],
  ])('refuse %s sans appeler Strapi', async (_cas, chemin) => {
    expect(await lireLaPage(chemin)).toBeNull();
    expect(reseau).not.toHaveBeenCalled();
  });

  it('cherche encore un chemin de 500 caractères', async () => {
    simulerStrapi({ data: [] });
    expect(await lireLaPage(`/${'a'.repeat(499)}`)).toBeNull();
    expect(reseau).toHaveBeenCalledTimes(1);
  });
});

describe('Strapi en échec', () => {
  it.each([500, 401])('lève une erreur sur un %i, sans le corps de la réponse', async (status) => {
    reseau.mockResolvedValueOnce(Response.json({ detail: 'confidentiel' }, { status }));
    const erreur = await erreurDe(lireLaPage(CHEMIN));
    expect(erreur).toContain(`Strapi a répondu ${status} à /api/webtools/url-alias`);
    expect(erreur).not.toContain('confidentiel');
  });

  it("lève une erreur quand le réseau échoue, sans reprendre le message d'origine", async () => {
    reseau.mockRejectedValueOnce(new TypeError(`Bearer ${JETON} is an invalid header value`));
    const erreur = await erreurDe(lireLaPage(CHEMIN));
    expect(erreur).toContain('(TypeError)');
    expect(erreur).not.toContain(JETON);
  });

  it('abandonne après 5 secondes', async () => {
    const delai = jest.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(AbortSignal.abort(new DOMException('', 'TimeoutError')));
    reseau.mockImplementationOnce(async (_adresse, options) => {
      options?.signal?.throwIfAborted();
      return Response.json(ALIAS);
    });
    expect(await erreurDe(lireLaPage(CHEMIN))).toContain('(TimeoutError)');
    expect(delai).toHaveBeenCalledWith(5000);
    delai.mockRestore();
  });

  it.each([
    ['null', null],
    ['data absent', {}],
    ['data qui n’est pas une liste', { data: ALIAS.data[0] }],
    ['un alias sans type', { data: [{ url_path: CHEMIN }] }],
  ])('refuse une réponse mal formée : %s', async (_cas, corps) => {
    simulerStrapi(corps);
    expect(await erreurDe(lireLaPage(CHEMIN))).toMatch(/inattendue? /);
  });

  it("refuse une réponse qui n'est pas du JSON, et un article sans titre", async () => {
    reseau.mockResolvedValueOnce(new Response('<html>'));
    expect(await erreurDe(lireLaPage(CHEMIN))).toContain('(SyntaxError)');
    simulerStrapi(ALIAS, { data: [{ ...ARTICLE, titre: '' }] });
    expect(await erreurDe(lireLaPage(CHEMIN))).toContain('Contenu inattendu');
  });
});

describe('la configuration', () => {
  it.each(['STRAPI_URL', 'STRAPI_JETON'])('nomme la variable absente : %s', async (nom) => {
    delete process.env[nom];
    const erreur = await erreurDe(lireLaPage(CHEMIN));
    expect(erreur).toContain(nom);
    expect(erreur).not.toContain(JETON);
    expect(reseau).not.toHaveBeenCalled();
  });

  it("refuse une adresse invalide sans l'afficher", async () => {
    process.env.STRAPI_URL = 'pas-une-adresse';
    const erreur = await erreurDe(lireLaPage(CHEMIN));
    expect(erreur).toContain('STRAPI_URL');
    expect(erreur).not.toContain('pas-une-adresse');
  });
});
