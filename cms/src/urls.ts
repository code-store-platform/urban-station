import type { Core } from '@strapi/strapi';

/**
 * URL des pages, sur le principe de Pathauto (Drupal), avec le plugin Webtools.
 *
 * Webtools fait l'essentiel, sans code ici :
 *  - un pattern d'URL par type de contenu (menu « URL (Webtools) » > Patterns),
 *    champs de relation compris : /[rubriques[0].slug]/[titre] ;
 *  - l'URL calculée à l'enregistrement puis nettoyée (minuscules, sans accents, tirets) ;
 *  - un registre unique, la table wt_url_alias : deux contenus, même de types
 *    différents, n'ont jamais la même URL (en cas de collision : suffixe -0, -1…) ;
 *  - l'API de résolution : GET /api/webtools/router?path=/mon-url renvoie le contenu
 *    publié, son documentId et son type de contenu, ou une erreur 404.
 *
 * Ce fichier n'ajoute que ce qui manque à Webtools :
 *  1. l'URL est figée dès sa création (Webtools, lui, la recalcule à chaque enregistrement) ;
 *  2. une route d'administration pour la recalculer à la demande (bouton « Régénérer l'URL ») ;
 *  3. les patterns par défaut, posés une fois par type de contenu.
 *
 * Un type de contenu reçoit une URL quand son schéma porte
 * pluginOptions.webtools.enabled = true (Article, Lieu, Rubrique, Espace,
 * Type d'événement, Offre de bureaux).
 */

const UID_URL = 'plugin::webtools.url-alias';
const UID_PATTERN = 'plugin::webtools.url-pattern';

/**
 * Patterns par défaut, un par type de contenu, posés une seule fois. Ils se modifient
 * ensuite dans l'administration : une ligne de ce tableau n'est plus relue une fois appliquée.
 * Une relation multiple se lit avec un rang : rubriques[0] est la première rubrique ;
 * une relation simple, directement : lieu.slug.
 */
export const PATTERNS_PAR_DEFAUT: Record<string, string> = {
  'api::rubrique.rubrique': '/[slug]',
  'api::article.article': '/[rubriques[0].slug]/[titre]',
  'api::lieu.lieu': '/lieux/[nom]',
  'api::espace.espace': '/reserver-une-salle-organiser-evenement/nos-lieux/[lieu.slug]/[slug]',
  'api::type-evenement.type-evenement': '/reserver-une-salle-organiser-evenement/[slug]',
  'api::offre-bureaux.offre-bureaux': '/bureaux/louer-un-bureau-[lieu.slug]/[nom]',
};

/** Les types servis au premier démarrage, avant que chaque type ne soit suivi séparément. */
const TYPES_DU_PREMIER_DEMARRAGE = ['api::rubrique.rubrique', 'api::article.article', 'api::lieu.lieu'];

const aUneUrl = (strapi: Core.Strapi, uid: string) =>
  (strapi.contentTypes as Record<string, any>)[uid]?.pluginOptions?.webtools?.enabled === true;

/**
 * 1. URL figée.
 *
 * Webtools distingue les URL « générées » (recalculées à chaque enregistrement du
 * contenu) des URL « personnalisées » (jamais retouchées). On enregistre toutes les
 * URL dans le second état : une fois créée, une URL survit à un changement de
 * titre, de rubrique ou de contenu. Seule la régénération explicite la remplace.
 */
export const figerLesUrl = (strapi: Core.Strapi) => {
  strapi.documents.use(async (contexte, next) => {
    const { uid, action, params } = contexte as {
      uid: string;
      action: string;
      params: { documentId?: string; data?: Record<string, unknown> };
    };
    if (uid === UID_URL && (action === 'create' || action === 'update') && params.data) {
      // Figée (generated = false), sauf si elle est encore incomplète.
      params.data.generated = await estIncomplete(strapi, params);
    }
    return next();
  });
};

const echapper = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Exception : une URL à laquelle manque une relation obligatoire de son pattern n'est
 * pas encore figée. Un espace enregistré avant d'avoir choisi son lieu recevrait sinon,
 * pour toujours, /…/nos-lieux/salle au lieu de /…/nos-lieux/lieu/salle. Une telle URL
 * reste « générée » : Webtools la recalcule aux enregistrements suivants, et elle se fige
 * dès qu'elle est complète. Une relation facultative (la rubrique d'un article) ne compte pas.
 */
const estIncomplete = async (strapi: Core.Strapi, params: { documentId?: string; data?: Record<string, unknown> }) => {
  const chemin = params.data?.url_path;
  let type = params.data?.contenttype;
  if (typeof type !== 'string' && params.documentId) {
    // Régénération à la demande : seule l'adresse est envoyée, le type se lit sur l'URL enregistrée.
    type = (await strapi.db.query(UID_URL as any).findOne({ where: { documentId: params.documentId }, select: ['contenttype'] }))?.contenttype;
  }
  if (typeof chemin !== 'string' || typeof type !== 'string') return false;

  const service = strapi.plugin('webtools').service('url-pattern');
  const [pattern]: string[] = await service.findByUid(type);
  const attributs = (strapi.contentTypes as Record<string, any>)[type]?.attributes ?? {};
  const relationObligatoire = (service.getRelationsFromPattern(pattern ?? '') as string[]).some((relation) => attributs[relation]?.required === true);
  if (!pattern || !relationObligatoire) return false;

  // Chaque champ du pattern doit avoir produit au moins un caractère. Sans la relation,
  // Webtools laisse le champ tel quel (/nos-lieux/[lieu.slug]/salle) ; avec une relation
  // dont le champ est vide, il laisse un segment amputé. Ce modèle rejette les deux.
  const modele = pattern.split(/\[[\w\d.\-[\]]+\]/g).map(echapper).join('[^/[\\]]+');
  return !new RegExp(`^${modele}$`).test(chemin);
};

/**
 * 2. Régénération à la demande.
 *
 * Recalcule l'URL d'un contenu d'après son pattern et sa dernière version
 * enregistrée (le brouillon), avec les services de Webtools. L'unicité reste
 * garantie par Webtools au moment de l'écriture. Renvoie null si le contenu
 * n'existe pas ou n'a pas encore d'URL.
 */
export const regenererUrl = async (strapi: Core.Strapi, uid: string, documentId: string): Promise<string | null> => {
  const patterns = strapi.plugin('webtools').service('url-pattern');
  // Les contenus ne sont pas traduits : un seul pattern s'applique par type.
  const [pattern] = await patterns.findByUid(uid);
  const relations: string[] = patterns.getRelationsFromPattern(pattern);

  const contenu = await strapi.documents(uid as any).findOne({
    documentId,
    populate: { ...Object.fromEntries(relations.map((relation) => [relation, true])), url_alias: true },
  } as any);
  const url = (contenu as any)?.url_alias?.[0];
  if (!url) return null;

  const enregistree = await strapi.documents(UID_URL as any).update({
    documentId: url.documentId,
    locale: url.locale,
    data: { url_path: patterns.resolvePattern(uid, contenu, pattern) },
  } as any);
  return (enregistree as any).url_path;
};

/** Route appelée par le bouton « Régénérer l'URL » : POST /urban-station/url/regenerer. */
export const exposerLaRegeneration = (strapi: Core.Strapi) => {
  strapi.server.routes({
    type: 'admin', // réservée aux utilisateurs connectés à l'administration
    prefix: '/urban-station',
    routes: [
      {
        method: 'POST',
        path: '/url/regenerer',
        handler: async (ctx: any) => {
          const { model, documentId } = ctx.request.body ?? {};
          if (typeof model !== 'string' || typeof documentId !== 'string' || !aUneUrl(strapi, model)) {
            return ctx.badRequest("Ce type de contenu n'a pas d'URL.");
          }
          // Même droit que pour modifier le contenu lui-même.
          if (ctx.state.userAbility?.cannot('plugin::content-manager.explorer.update', model)) {
            return ctx.forbidden();
          }
          const url = await regenererUrl(strapi, model, documentId);
          if (url === null) return ctx.notFound("Ce contenu n'a pas encore d'URL : enregistrez-le d'abord.");
          ctx.body = { url };
        },
        config: { policies: [] },
      },
    ],
  } as any);
};

/**
 * 3. Patterns par défaut, posés une seule fois par type de contenu. À appeler avant
 * toute création de contenu : sans pattern, Webtools retombe sur /[pluralName]/[documentId].
 *
 * Le réglage « patterns-url » liste les types déjà servis : un type ajouté au modèle
 * après coup reçoit son pattern au démarrage suivant. Un pattern déjà présent (posé ou
 * modifié dans l'admin) n'est jamais remplacé, et un pattern supprimé n'est pas reposé.
 * Une base plus ancienne porte la valeur true : seuls les trois premiers types y étaient servis.
 */
export const installerLesPatterns = async (strapi: Core.Strapi) => {
  if (!strapi.plugin('webtools')) return;
  const reglages = strapi.store({ type: 'core', name: 'urban-station' });
  const enregistre = await reglages.get({ key: 'patterns-url' });
  const servis: string[] = enregistre === true ? TYPES_DU_PREMIER_DEMARRAGE : Array.isArray(enregistre) ? enregistre : [];
  const aServir = Object.keys(PATTERNS_PAR_DEFAUT).filter((uid) => !servis.includes(uid) && aUneUrl(strapi, uid));
  if (aServir.length === 0) return;

  const patterns = strapi.documents(UID_PATTERN as any);
  const poses: string[] = [];
  for (const contenttype of aServir) {
    if ((await patterns.count({ filters: { contenttype } } as any)) === 0) {
      await patterns.create({ data: { contenttype, pattern: PATTERNS_PAR_DEFAUT[contenttype], languages: [] } } as any);
      poses.push(contenttype);
    }
  }
  await reglages.set({ key: 'patterns-url', value: [...servis, ...aServir] });
  if (poses.length) strapi.log.info(`Patterns d'URL par défaut enregistrés (Webtools) : ${poses.join(', ')}.`);
};
