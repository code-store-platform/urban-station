import { ORIGINE_AUTORISEE } from './environnement';
import { appeler, arreterStrapi, demarrerStrapi } from './strapi';

describe('application', () => {
  beforeAll(demarrerStrapi);
  afterAll(arreterStrapi);

  it('répond au contrôle de santé', async () => {
    await appeler('get', '/_health').expect(204);
  });

  it('ne montre pas les utilisateurs à un anonyme', async () => {
    await appeler('get', '/api/users').expect(403);
  });

  it("accepte l'origine configurée", async () => {
    const reponse = await appeler('get', '/_health').set('Origin', ORIGINE_AUTORISEE);
    expect(reponse.headers['access-control-allow-origin']).toBe(ORIGINE_AUTORISEE);
  });

  it('ignore une autre origine', async () => {
    const reponse = await appeler('get', '/_health').set('Origin', 'https://autre.test');
    expect(reponse.headers['access-control-allow-origin']).toBeUndefined();
  });
});
