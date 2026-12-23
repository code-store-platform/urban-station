import { appelsSortants, simulerReponse } from './reseau';
import { appeler, arreterStrapi, demarrerStrapi, ouvrirUneSession } from './strapi';

const REGLAGES = '/ai-field-assistant/reglages';
const TESTER = `${REGLAGES}/tester`;
const MODELES = `${REGLAGES}/modeles`;
const AUTRE_ADRESSE = 'https://ailleurs.test/v1';
const CLE_CONFIGUREE = process.env.ANTHROPIC_API_KEY ?? '';
const CLE_SAISIE = 'cle-factice-saisie-1234';

// Comparées sans expect() sur la valeur : un échec n'affiche jamais une clé
const cleEnvoyee = () => appelsSortants()[0]?.entetes.get('x-api-key');

describe("clés de l'assistant IA", () => {
  let superAdmin: string;
  const enregistrer = (anthropic: object) => appeler('put', REGLAGES, superAdmin).send({ fournisseurs: { anthropic } });

  beforeAll(async () => {
    await demarrerStrapi();
    superAdmin = await ouvrirUneSession('strapi-super-admin');
  });
  afterAll(arreterStrapi);

  describe('avec la clé de la configuration', () => {
    it("refuse d'enregistrer une autre adresse sans clé", async () => {
      await enregistrer({ urlDeBase: AUTRE_ADRESSE }).expect(400);
      const { body } = await appeler('get', REGLAGES, superAdmin).expect(200);
      expect(body.data.fournisseurs.anthropic.urlDeBase).toBe('');
      expect(appelsSortants()).toHaveLength(0);
    });

    it.each([TESTER, MODELES])('%s : refuse une autre adresse sans clé, sans aucun appel', async (route) => {
      await appeler('post', route, superAdmin).send({ fournisseur: 'anthropic', urlDeBase: AUTRE_ADRESSE }).expect(400);
      expect(appelsSortants()).toHaveLength(0);
    });

    it("n'envoie cette clé qu'à l'adresse officielle", async () => {
      simulerReponse('api.anthropic.com', { data: [{ id: 'modele-de-test' }] });
      const { body } = await appeler('post', MODELES, superAdmin).send({ fournisseur: 'anthropic' }).expect(200);
      expect(body.data.modeles).toEqual(['modele-de-test']);
      expect(appelsSortants()).toHaveLength(1);
      expect(new URL(appelsSortants()[0].url).origin).toBe('https://api.anthropic.com');
      expect(cleEnvoyee() === CLE_CONFIGUREE).toBe(true);
    });

    it('envoie à une autre adresse la clé saisie avec elle, et pas celle de la configuration', async () => {
      simulerReponse('ailleurs.test', { data: [] });
      await appeler('post', MODELES, superAdmin).send({ fournisseur: 'anthropic', urlDeBase: AUTRE_ADRESSE, nouvelleCle: CLE_SAISIE }).expect(200);
      expect(appelsSortants()).toHaveLength(1);
      expect(new URL(appelsSortants()[0].url).hostname).toBe('ailleurs.test');
      expect(cleEnvoyee() === CLE_SAISIE).toBe(true);
    });

    it('ne montre que ses quatre derniers caractères', async () => {
      const { body, text } = await appeler('get', REGLAGES, superAdmin).expect(200);
      expect(body.data.fournisseurs.anthropic).toMatchObject({ cleDeLaConfiguration: true, finDeCle: CLE_CONFIGUREE.slice(-4) });
      expect(body.data.fournisseurs.anthropic).not.toHaveProperty('cle');
      expect(text.includes(CLE_CONFIGUREE)).toBe(false);
    });
  });

  describe('avec une clé et une adresse enregistrées', () => {
    beforeAll(async () => {
      await enregistrer({ urlDeBase: AUTRE_ADRESSE, nouvelleCle: CLE_SAISIE }).expect(200);
    });

    it('ne montre que ses quatre derniers caractères', async () => {
      const { body, text } = await appeler('get', REGLAGES, superAdmin).expect(200);
      expect(body.data.fournisseurs.anthropic).toMatchObject({ cleEnregistree: true, finDeCle: CLE_SAISIE.slice(-4) });
      expect(body.data.fournisseurs.anthropic).not.toHaveProperty('cle');
      expect(text.includes(CLE_SAISIE)).toBe(false);
    });

    it('refuse une troisième adresse sans ressaisir la clé', async () => {
      const troisieme = 'https://troisieme.test/v1';
      await enregistrer({ urlDeBase: troisieme }).expect(400);
      await appeler('post', TESTER, superAdmin).send({ fournisseur: 'anthropic', urlDeBase: troisieme }).expect(400);
      expect(appelsSortants()).toHaveLength(0);
    });

    it("ne se rabat pas sur la clé de la configuration quand la clé enregistrée est retirée", async () => {
      await appeler('post', MODELES, superAdmin).send({ fournisseur: 'anthropic', supprimerCle: true }).expect(400);
      expect(appelsSortants()).toHaveLength(0);
    });
  });

  describe('droits', () => {
    it('refuse les fournisseurs à un rôle qui ne gère que les règles', async () => {
      const regles = await ouvrirUneSession(['plugin::ai-field-assistant.regles.update']);
      await appeler('put', REGLAGES, regles).send({}).expect(403);
      await appeler('post', TESTER, regles).send({ fournisseur: 'anthropic' }).expect(403);
    });

    it('refuse la lecture des réglages à un rôle sans droit et à un anonyme', async () => {
      const sansDroit = await ouvrirUneSession([]);
      await appeler('get', REGLAGES, sansDroit).expect(403);
      await appeler('get', REGLAGES).expect(401);
    });
  });
});
