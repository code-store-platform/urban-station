import type { Core } from '@strapi/strapi';
import { reglagesDuProjet } from './outils';

/**
 * Filtre « Auteur » de la liste des articles.
 *
 * Strapi ne propose ce filtre qu'aux rôles autorisés à lire la liste des comptes
 * de l'administration (Paramètres > Utilisateurs, en lecture seule : noms, e-mails
 * et rôles, sans pouvoir créer, modifier ni supprimer un compte).
 *
 * Les rôles Éditeur et Auteur reçoivent ce droit une seule fois par base. Retiré
 * ensuite dans Paramètres > Rôles, il n'est jamais reposé.
 */
const LECTURE_DES_UTILISATEURS = 'admin::users.read';
const ROLES_DE_LA_REDACTION = ['strapi-editor', 'strapi-author'];

export const ouvrirLeFiltreParAuteur = async (strapi: Core.Strapi) => {
  const reglages = reglagesDuProjet(strapi);
  if (await reglages.get({ key: 'filtre-par-auteur' })) return;

  const roles = await strapi.db.query('admin::role').findMany({ where: { code: { $in: ROLES_DE_LA_REDACTION } } });
  const servis: string[] = [];
  for (const role of roles) {
    const dejaAccorde = await strapi.db
      .query('admin::permission')
      .count({ where: { action: LECTURE_DES_UTILISATEURS, role: { id: role.id } } });
    if (dejaAccorde) continue;
    await strapi
      .service('admin::role')
      .addPermissions(role.id, [{ action: LECTURE_DES_UTILISATEURS, subject: null, properties: {}, conditions: [] }]);
    servis.push(role.name);
  }

  await reglages.set({ key: 'filtre-par-auteur', value: true });
  if (servis.length) {
    strapi.log.info(`Filtre par auteur : lecture des utilisateurs accordée aux rôles ${servis.join(' et ')}.`);
  }
};
