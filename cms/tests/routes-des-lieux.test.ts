import type { Core } from '@strapi/strapi';
import { LIEU } from '../src/outils';
import { appelsSortants, simulerReponse } from './reseau';
import { appeler, arreterStrapi, creerUnLieu, demarrerStrapi, ouvrirUneSession } from './strapi';

const RECHERCHER = '/urban-station/acces/rechercher';
const APPLIQUER = '/urban-station/acces/appliquer';
const REGENERER = '/urban-station/url/regenerer';
const POSITION = { latitude: 48.8566, longitude: 2.3522 };
const ARRET = { type: 'node', id: 1, lat: 48.8567, lon: 2.3523, tags: { highway: 'bus_stop', name: 'Arrêt du Test' } };

describe('routes des lieux', () => {
  let strapi: Core.Strapi;
  let auteur: string;
  let editeur: string;
  let lieuDeLAuteur: string;
  let lieuDUnAutre: string;

  const corps = (documentId: unknown) => ({ documentId, model: LIEU, choix: { arretsBus: [{ nom: 'Arrêt du Test' }] } });
  const arretsDe = async (documentId: string) => {
    const lieu = await strapi.documents(LIEU).findOne({ documentId, populate: { arretsBus: true } });
    return lieu?.arretsBus?.map((arret) => arret.nom);
  };

  beforeAll(async () => {
    strapi = await demarrerStrapi();
    auteur = await ouvrirUneSession('strapi-author');
    editeur = await ouvrirUneSession('strapi-editor');
    lieuDeLAuteur = await creerUnLieu(auteur, 'de-l-auteur', POSITION);
    lieuDUnAutre = await creerUnLieu(editeur, 'd-un-autre', POSITION);
  });
  afterAll(arreterStrapi);

  beforeEach(() => simulerReponse('overpass-api.de', { elements: [ARRET] }));

  describe.each([RECHERCHER, APPLIQUER, REGENERER])('%s', (route) => {
    it('accepte un Auteur sur son lieu', async () => {
      await appeler('post', route, auteur).send(corps(lieuDeLAuteur)).expect(200);
    });

    it("refuse un Auteur sur le lieu d'un autre", async () => {
      await appeler('post', route, auteur).send(corps(lieuDUnAutre)).expect(403);
      expect(await arretsDe(lieuDUnAutre)).toEqual([]);
    });

    it('accepte un Éditeur sur tous les lieux', async () => {
      await appeler('post', route, editeur).send(corps(lieuDeLAuteur)).expect(200);
    });

    it('refuse un anonyme', async () => {
      await appeler('post', route).send(corps(lieuDeLAuteur)).expect(401);
    });

    it('ne trouve pas un lieu inconnu', async () => {
      await appeler('post', route, editeur).send(corps('inconnu')).expect(404);
    });

    it.each([[undefined], [42], [{ $ne: '' }]])('refuse le documentId %j', async (documentId) => {
      await appeler('post', route, editeur).send(corps(documentId)).expect(400);
    });
  });

  it('rechercher propose les arrêts donnés par OpenStreetMap', async () => {
    const { body } = await appeler('post', RECHERCHER, editeur).send({ documentId: lieuDUnAutre }).expect(200);
    expect(body.arretsBus).toEqual([expect.objectContaining({ nom: 'Arrêt du Test', cle: 'node/1' })]);
    expect(appelsSortants().map(({ url }) => new URL(url).hostname)).toContain('overpass-api.de');
  });

  it("enregistre un lieu quand le géocodage ne répond pas, mais n'y cherche pas d'accès", async () => {
    const sansPosition = await creerUnLieu(editeur, 'sans-position');
    expect(appelsSortants().map(({ url }) => new URL(url).hostname)).toContain('data.geopf.fr');
    await appeler('post', RECHERCHER, editeur).send({ documentId: sansPosition }).expect(400);
  });

  it('appliquer enregistre les accès choisis et écarte une ligne sans nom', async () => {
    const choix = { arretsBus: [{ nom: 'Choisi' }, { lignes: '12' }] };
    await appeler('post', APPLIQUER, editeur).send({ documentId: lieuDUnAutre, choix }).expect(200);
    expect(await arretsDe(lieuDUnAutre)).toEqual(['Choisi']);
  });

  it.each([[undefined], ['tous']])('appliquer refuse le choix %j', async (choix) => {
    await appeler('post', APPLIQUER, editeur).send({ documentId: lieuDUnAutre, choix }).expect(400);
  });

  it("regenerer remplace l'URL figée après un changement de slug", async () => {
    const documentId = await creerUnLieu(editeur, 'avant');
    await strapi.documents(LIEU).update({ documentId, data: { slug: 'apres' } });
    const { body: figee } = await appeler('get', `/webtools/url-alias/findFrom?model=${LIEU}&documentId=${documentId}`, editeur).expect(200);
    expect(figee[0].url_path).toBe('/lieux/avant');
    const { body } = await appeler('post', REGENERER, editeur).send({ model: LIEU, documentId }).expect(200);
    expect(body.url).toBe('/lieux/apres');
  });

  it.each([['api::station.station'], ['api::inconnu.inconnu'], [undefined]])('regenerer refuse le type %j, sans URL', async (model) => {
    await appeler('post', REGENERER, editeur).send({ model, documentId: lieuDUnAutre }).expect(400);
  });
});
