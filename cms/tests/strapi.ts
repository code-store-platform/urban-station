import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Core } from '@strapi/strapi';
import { compileStrapi, createStrapi } from '@strapi/strapi';
import request from 'supertest';
import { LIEU } from '../src/outils';
import { DOSSIER_DE_TEST } from './environnement';

/** Outils communs aux tests qui démarrent Strapi : une instance par fichier, sur une base vide. */

let instance: Core.Strapi | undefined;

const viderLeDossierDeTest = () => fs.rmSync(path.resolve(DOSSIER_DE_TEST), { recursive: true, force: true });

const strapiDemarre = () => {
  if (!instance) throw new Error("Strapi n'est pas démarré : appeler demarrerStrapi() dans beforeAll.");
  return instance;
};

export const demarrerStrapi = async (): Promise<Core.Strapi> => {
  viderLeDossierDeTest();
  // SQLite ne crée pas le dossier de sa base
  fs.mkdirSync(path.resolve(DOSSIER_DE_TEST), { recursive: true });
  const contexte = await compileStrapi();
  instance = await createStrapi(contexte).load();
  // Pas de tâche de nuit pendant un test
  instance.cron.stop();
  await instance.server.mount();
  return instance;
};

export const arreterStrapi = async () => {
  await instance?.destroy();
  instance = undefined;
  viderLeDossierDeTest();
};

/** Requête HTTP vers Strapi, avec ou sans jeton de session. */
export const appeler = (methode: 'get' | 'post' | 'put' | 'delete', chemin: string, jeton?: string) => {
  const requete = request(strapiDemarre().server.httpServer)[methode](chemin);
  return jeton ? requete.set('Authorization', `Bearer ${jeton}`) : requete;
};

const creerRole = async (actions: string[]): Promise<{ id: number }> => {
  const roles = strapiDemarre().service('admin::role');
  const role = await roles.create({ name: `Rôle ${randomBytes(4).toString('hex')}`, description: 'Rôle de test' });
  await roles.assignPermissions(
    role.id,
    actions.map((action) => ({ action, subject: null, properties: {}, conditions: [] }))
  );
  return role;
};

/**
 * Crée un compte de l'administration et le connecte par la vraie route, pour que les requêtes
 * passent par les vrais contrôles. role : code d'un rôle existant, ou liste de droits.
 */
export const ouvrirUneSession = async (role: string | string[]): Promise<string> => {
  const strapi = strapiDemarre();
  const { id } = typeof role === 'string' ? await strapi.db.query('admin::role').findOne({ where: { code: role } }) : await creerRole(role);
  const email = `compte-${randomBytes(4).toString('hex')}@test.invalid`;
  // Strapi exige une majuscule, une minuscule et un chiffre
  const password = `Aa1${randomBytes(16).toString('hex')}`;
  await strapi.service('admin::user').create({ firstname: 'Compte', lastname: 'Test', email, password, isActive: true, roles: [id] });
  const reponse = await appeler('post', '/admin/login').send({ email, password }).expect(200);
  return reponse.body.data.token;
};

/** Enregistre un lieu par le Content Manager : le compte connecté en devient l'auteur. */
export const creerUnLieu = async (jeton: string, slug: string, position: { latitude?: number; longitude?: number } = {}): Promise<string> => {
  const reponse = await appeler('post', `/content-manager/collection-types/${LIEU}`, jeton)
    .send({ nom: `Lieu ${slug}`, slug, adresse: { rue: '1 rue du Test', codePostal: '75001', ville: 'Paris', ...position }, seo: { titreAuto: true, imageAuto: true } })
    .expect(201);
  return reponse.body.data.documentId;
};
