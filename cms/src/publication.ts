import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import { ARTICLE, type Operation } from './outils';

/**
 * Date de publication des articles (champ datePublication).
 *
 * Strapi tient déjà une date technique, publishedAt, mais il la remplace à chaque
 * republication : corriger une coquille ferait passer un article de 2024 pour un
 * article du jour. Le champ datePublication, lui, est une donnée éditoriale :
 *  - laissé vide, il reçoit la date du jour à la première publication ;
 *  - une fois rempli, il ne change plus tout seul (republication, dépublication…) ;
 *  - il reste modifiable à la main dans la fiche (article antidaté, reprise d'un ancien site).
 *
 * Sa place dans la fiche et dans la liste est réglée avec le reste de la vue des
 * articles : voir articles.ts.
 */

/** Date du jour à Paris, au format attendu par un champ date (AAAA-MM-JJ). */
const aujourdHui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

/** À appeler dans register() : date l'article à sa première publication. */
export const daterLaPublication = (strapi: Core.Strapi) => {
  strapi.documents.use(async (contexte, suivant) => {
    const { uid, action, params } = contexte as Operation;
    if (uid !== ARTICLE) return suivant();

    if (action === 'publish' && params.documentId) {
      // La version publiée est une copie du brouillon : on date le brouillon juste avant.
      await strapi.db.query(ARTICLE).updateMany({
        where: { documentId: params.documentId, publishedAt: null, datePublication: null },
        data: { datePublication: aujourdHui() },
      });
    } else if (['create', 'update'].includes(action) && params.status === 'published' && params.data && !params.data.datePublication) {
      // Enregistrement directement publié (API) : pas de passage par l'action « publier ».
      const brouillon =
        params.documentId && !('datePublication' in params.data)
          ? await strapi.db.query(ARTICLE).findOne({ where: { documentId: params.documentId, publishedAt: null }, select: ['datePublication'] })
          : null;
      if (!brouillon?.datePublication) params.data.datePublication = aujourdHui();
    }
    return suivant();
  });
};

/**
 * Témoignages : pas de publication sans l'accord de leur auteur.
 *
 * La case « Accord de publication » (accordPublication) doit être cochée sur la version
 * enregistrée. Le refus vaut pour toutes les façons de publier : bouton « Publier »,
 * publication groupée depuis la liste, API (création ou modification avec status=published).
 * Retirer l'accord d'un témoignage déjà publié ne le dépublie pas : il faut le dépublier.
 */

const TEMOIGNAGE = 'api::temoignage.temoignage';

const REFUS_SANS_ACCORD =
  "Ce témoignage ne peut pas être publié sans l'accord de son auteur : cochez « Accord de publication », enregistrez, puis publiez.";

/** À appeler dans register() : refuse la publication d'un témoignage sans accord. */
export const refuserLesTemoignagesSansAccord = (strapi: Core.Strapi) => {
  strapi.documents.use(async (contexte, suivant) => {
    const { uid, action, params } = contexte as Operation;
    if (uid !== TEMOIGNAGE) return suivant();
    const publication = action === 'publish' || (['create', 'update'].includes(action) && params.status === 'published');
    if (!publication) return suivant();

    // L'accord envoyé avec la modification, sinon celui du brouillon enregistré.
    let accord = action === 'publish' ? undefined : params.data?.accordPublication;
    if (accord === undefined && params.documentId) {
      const brouillon = await strapi.db
        .query(TEMOIGNAGE)
        .findOne({ where: { documentId: params.documentId, publishedAt: null }, select: ['accordPublication'] });
      accord = brouillon?.accordPublication;
    }
    if (accord !== true) throw new errors.ValidationError(REFUS_SANS_ACCORD);
    return suivant();
  });
};
