import type { Core } from '@strapi/strapi';
import { LIEU } from '../src/outils';
import { appeler, arreterStrapi, creerUnLieu, demarrerStrapi, ouvrirUneSession } from './strapi';

const LISTES = ['/webtools/url-alias/findMany', '/webtools/url-pattern/findMany'];
const MODIFICATIONS = [
  ['put', '/webtools/url-pattern/update/1'],
  ['put', '/webtools/url-alias/update/1'],
  ['post', '/webtools/url-alias/delete/1'],
  // Webtools supprime un pattern par un GET
  ['get', '/webtools/url-pattern/delete/1'],
] as const;

describe('routes de Webtools', () => {
  let strapi: Core.Strapi;
  let auteur: string;
  let superAdmin: string;

  beforeAll(async () => {
    strapi = await demarrerStrapi();
    auteur = await ouvrirUneSession('strapi-author');
    superAdmin = await ouvrirUneSession('strapi-super-admin');
  });
  afterAll(arreterStrapi);

  it.each(LISTES)('%s : permis au super administrateur, refusé à un Auteur et à un anonyme', async (chemin) => {
    await appeler('get', chemin, superAdmin).expect(200);
    await appeler('get', chemin, auteur).expect(403);
    await appeler('get', chemin).expect(401);
  });

  it.each(MODIFICATIONS)('%s %s : refusé à un Auteur et à un anonyme', async (methode, chemin) => {
    await appeler(methode, chemin, auteur).expect(403);
    await appeler(methode, chemin).expect(401);
  });

  it("laisse un Auteur lire l'URL d'une fiche et les types de contenu", async () => {
    const documentId = await creerUnLieu(auteur, 'webtools');
    const reponse = await appeler('get', `/webtools/url-alias/findFrom?model=${LIEU}&documentId=${documentId}`, auteur).expect(200);
    expect(reponse.body[0].url_path).toBe('/lieux/webtools');
    await appeler('get', '/webtools/info/getContentTypes', auteur).expect(200);
  });

  it('demande un droit sur toute route qui ne fait pas partie des deux exceptions', () => {
    const { routes } = strapi.plugin('webtools');
    if (Array.isArray(routes)) throw new Error('Webtools ne range plus ses routes par API : revoir ce test.');
    const gardees = routes.admin.routes.filter(({ path }) => path !== '/url-alias/findFrom' && !path.startsWith('/info/'));
    expect(gardees.length).toBeGreaterThan(0);
    const unDroit = { name: 'admin::hasPermissions', config: { actions: [expect.any(String)] } };
    for (const { path, config } of gardees) {
      expect({ path, policies: config?.policies }).toEqual({ path, policies: expect.arrayContaining([unDroit]) });
    }
  });

  it("n'accepte aucune écriture anonyme par l'API de contenu", async () => {
    const ecriture = await appeler('post', '/api/webtools/url-alias').send({ data: { url_path: '/pirate', contenttype: LIEU } });
    expect([401, 403]).toContain(ecriture.status);
  });
});
