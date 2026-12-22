import type { Core } from '@strapi/strapi';

/** Petites fonctions partagées par les modules de src/ (config/plugins.ts s'en sert aussi). */

// Types de contenu cités par plusieurs modules
export const ARTICLE = 'api::article.article';
export const LIEU = 'api::lieu.lieu';
export const STATION = 'api::station.station';
export const URL_ALIAS = 'plugin::webtools.url-alias';

/** Opération reçue par strapi.documents.use(), réduite à ce que lisent nos modules. */
export type Operation = {
  uid: string;
  action: string;
  params: { documentId?: string; status?: string; data?: Record<string, any> };
};

/** Opérations après lesquelles les valeurs calculées d'un contenu sont à revoir. */
export const ACTIONS_SUIVIES = ['create', 'update', 'clone', 'publish', 'discardDraft'];

/** Réglages internes du projet (vues déjà posées, patterns déjà servis…), gardés en base. */
export const reglagesDuProjet = (strapi: Core.Strapi) => strapi.store({ type: 'core', name: 'urban-station' });

/**
 * L'utilisateur connecté à l'administration peut-il modifier ce contenu ? Le droit se
 * vérifie sur le contenu lui-même, et pas seulement sur son type : un Auteur ne peut
 * modifier que ce qu'il a créé. Un contenu introuvable est laissé à l'appelant (404).
 */
export const peutModifier = async (strapi: Core.Strapi, ctx: any, uid: string, documentId: string): Promise<boolean> => {
  const { userAbility } = ctx.state;
  if (!userAbility) return false;
  const contenu = await strapi.documents(uid as any).findOne({ documentId, populate: { createdBy: { populate: ['roles'] } } } as any);
  return strapi.plugin('content-manager').service('permission-checker').create({ userAbility, model: uid }).can.update(contenu);
};

// ---------------------------------------------------------------------------
// Textes

/** « Été » → « ete » : sans accents, en minuscules. */
export const sansAccents = (texte: string) =>
  texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** « L'Été à Paris 12e » → l-ete-a-paris-12e : slugs et adresses des pages. */
export const enSlug = (texte: string) =>
  sansAccents(texte.replace(/œ/gi, 'oe').replace(/æ/gi, 'ae'))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Forme commune à deux écritures d'un même nom : « Gare-du-Nord », « gare du nord ». */
export const normaliser = (texte = '') =>
  sansAccents(texte)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// ---------------------------------------------------------------------------
// Positions et médias

export type Position = { latitude?: number | null; longitude?: number | null };

export const estNombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

export const estLocalise = <T extends Position>(p: T | null | undefined): p is T & { latitude: number; longitude: number } =>
  estNombre(p?.latitude) && estNombre(p?.longitude);

/** Distance à vol d'oiseau entre deux positions connues, en mètres. */
export const distanceEnMetres = (a: Position, b: Position) => {
  const rad = (x?: number | null) => ((x as number) * Math.PI) / 180;
  const h =
    Math.sin((rad(b.latitude) - rad(a.latitude)) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin((rad(b.longitude) - rad(a.longitude)) / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)));
};

/** Une vidéo ou un SVG ne peut servir ni d'image de partage ni d'image dans les données structurées. */
export const estUnePhoto = (media: { mime?: string | null } | null | undefined) => /^image\/(?!svg)/.test(media?.mime ?? '');
