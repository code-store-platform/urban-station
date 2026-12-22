import type { Core } from '@strapi/strapi';
import { reglagesDuProjet } from './outils';

/**
 * Mise en page des formulaires et des listes de l'administration (« Configurer la vue »).
 *
 * Chaque module décrit ses vues et les pose au démarrage, une seule fois par version :
 * tout réglage fait ensuite dans l'administration est conservé. Pour réappliquer une vue
 * modifiée dans le code, augmenter le numéro de version du module.
 */

export type Ligne = { name: string; size: number }[];

/** Une ligne de formulaire : des champs et leur largeur, sur 12 colonnes. */
export const ligne = (...cellules: [champ: string, largeur: number][]): Ligne => cellules.map(([name, size]) => ({ name, size }));

export type Vue = {
  /** Le formulaire. Un champ qui n'y figure pas est ajouté à la fin, sauf s'il est dans horsFiche. */
  fiche?: Ligne[];
  horsFiche?: string[];
  /** Colonnes de la liste (le statut s'ajoute tout seul). */
  liste?: string[];
  /** Réglages généraux de Strapi : mainField, defaultSortBy, pageSize… */
  reglages?: Record<string, unknown>;
  /** Textes d'aide affichés sous les champs. */
  aides?: Record<string, string>;
  lectureSeule?: string[];
  /** Champs que même « Configurer la vue » ne propose pas. */
  masques?: string[];
};

const reglerVue = async (strapi: Core.Strapi, uid: string, vue: Vue) => {
  const estUnType = uid.includes('::');
  const service = strapi.plugin('content-manager').service(estUnType ? 'content-types' : 'components');
  const modele = estUnType ? service.findContentType(uid) : service.findComponent(uid);
  if (!modele) return;
  const { settings, metadatas, layouts } = await service.findConfiguration(modele);

  const regler = (champ: string, reglage: Record<string, unknown>) => {
    if (metadatas[champ]?.edit) Object.assign(metadatas[champ].edit, reglage);
  };
  for (const [champ, description] of Object.entries(vue.aides ?? {})) regler(champ, { description });
  for (const champ of vue.lectureSeule ?? []) regler(champ, { editable: false });
  for (const champ of vue.masques ?? []) regler(champ, { visible: false });

  const garder = (lignes: Ligne[], condition: (champ: string) => boolean) =>
    lignes.map((l) => l.filter((cellule) => condition(cellule.name))).filter((l) => l.length > 0);
  const nouvelles: { edit?: Ligne[]; list?: string[] } = {};
  if (vue.fiche) {
    const traites = new Set([...vue.fiche.flat().map((cellule) => cellule.name), ...(vue.horsFiche ?? []), ...(vue.masques ?? [])]);
    nouvelles.edit = [...garder(vue.fiche, (champ) => champ in metadatas), ...garder(layouts.edit, (champ) => !traites.has(champ))];
  }
  if (vue.liste) nouvelles.list = vue.liste.filter((champ) => champ === 'id' || champ in metadatas);

  await service.updateConfiguration(modele, { settings: { ...settings, ...vue.reglages }, metadatas, layouts: { ...layouts, ...nouvelles } });
};

/** Pose un groupe de vues (par type de contenu ou composant) si cette version ne l'a pas déjà été. */
export const poserLesVues = async (strapi: Core.Strapi, { cle, version, vues, titre }: { cle: string; version: number; vues: Record<string, Vue>; titre: string }) => {
  const reglages = reglagesDuProjet(strapi);
  if ((await reglages.get({ key: cle })) === version) return;
  for (const [uid, vue] of Object.entries(vues)) await reglerVue(strapi, uid, vue);
  await reglages.set({ key: cle, value: version });
  strapi.log.info(`Mise en page installée : ${titre}.`);
};
