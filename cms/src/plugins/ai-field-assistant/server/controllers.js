'use strict';

const { errors } = require('@strapi/utils');

/**
 * Contrôleurs des routes d'administration du plugin. Les droits de chaque route sont
 * vérifiés par les politiques déclarées dans routes.js ; la génération vérifie en plus
 * les droits du Content Manager sur chaque champ lu ou écrit (services/droits.js).
 */

const service = (nom) => strapi.plugin('ai-field-assistant').service(nom);

const reglages = {
  async lire(ctx) {
    ctx.body = { data: await service('reglages').lirePublics() };
  },
  async enregistrer(ctx) {
    ctx.body = { data: await service('reglages').enregistrer(ctx.request.body?.data ?? ctx.request.body) };
  },
  // Essais avec les valeurs saisies, même non enregistrées. La clé éventuelle ne sert
  // qu'à cet appel : elle n'est ni stockée, ni journalisée, ni renvoyée.
  async tester(ctx) {
    ctx.body = { data: await service('generation').tester(valeursDEssai(ctx)) };
  },
  async modeles(ctx) {
    ctx.body = { data: await service('generation').listerModeles(valeursDEssai(ctx)) };
  },
};

const valeursDEssai = (ctx) => {
  const { fournisseur, modele, nouvelleCle, supprimerCle, urlDeBase } = ctx.request.body ?? {};
  return { fournisseur, modele, nouvelleCle, supprimerCle, urlDeBase };
};

const avecEtat = (regle) => ({ ...regle, aRevoir: service('regles').etat(regle) });

const regles = {
  async lister(ctx) {
    const r = service('regles');
    ctx.body = {
      data: (await r.lister()).map(avecEtat),
      meta: { typesDeContenu: service('schema').decrire(), formats: r.FORMATS, jetonsIntegres: r.JETONS_INTEGRES },
    };
  },
  async creer(ctx) {
    ctx.body = { data: avecEtat(await service('regles').creer(ctx.request.body?.data ?? ctx.request.body)) };
  },
  async modifier(ctx) {
    ctx.body = { data: avecEtat(await service('regles').modifier(ctx.params.id, ctx.request.body?.data ?? ctx.request.body)) };
  },
  async supprimer(ctx) {
    await service('regles').supprimer(ctx.params.id);
    ctx.body = { data: { id: ctx.params.id } };
  },
};

const assistant = {
  /** Règles utilisables dans l'écran d'édition d'un type de contenu, pour cet utilisateur. */
  async reglesPour(ctx) {
    const { uid } = ctx.params;
    const { documentId, locale } = ctx.query;
    const { userAbility } = ctx.state;
    if (!service('schema').typeDeContenu(uid)) throw new errors.NotFoundError('Type de contenu inconnu.');
    if (!userAbility.can('plugin::content-manager.explorer.read', uid)) throw new errors.ForbiddenError();
    const entite = await service('droits').chargerEntite(uid, typeof documentId === 'string' && documentId ? documentId : null, typeof locale === 'string' ? locale : null);
    const r = service('regles');
    const s = service('schema');
    const liste = (await r.lister()).filter((regle) => regle.uid === uid && regle.active && !r.etat(regle));
    ctx.body = {
      data: liste.map((regle) => {
        const cible = s.resoudre(uid, regle.champ);
        const manques = service('droits').manques({ userAbility, regle, entite });
        const lus = [...regle.sources, ...r.jetonsDe(regle.instructions).filter((j) => !r.JETONS_INTEGRES.includes(j))];
        // Composant imbriqué (« geo.faq ») : l'admin le repère par son composant parent, s'il est unique
        const composantParent = cible.genre === 'composant' && cible.attribut.type === 'component' && s.emploisDuComposant(uid, cible.composant) === 1 ? cible.composant : null;
        return {
          id: regle.id,
          nom: regle.nom,
          champ: regle.champ,
          type: cible.attribut.type,
          genre: cible.genre,
          composantParent,
          repetable: Boolean(cible.attribut.repeatable),
          // Règle de bloc : vaut pour chaque bloc de ce composant dans la zone dynamique
          zone: cible.genre === 'zone' ? { racine: cible.racine, composant: cible.composant, enfant: cible.enfant } : null,
          multiple: Boolean(cible.attribut.multiple),
          champsVides: regle.champsVides && cible.attribut.type !== 'media',
          // Seules ces racines du formulaire sont envoyées à la génération
          racines: [...new Set([regle.champ, ...lus].map((chemin) => chemin.split('.')[0]))],
          utilisable: manques.length === 0,
          manques,
        };
      }),
    };
  },

  async generer(ctx) {
    const { uid, documentId, locale, regleId, valeurs, instance, fichier } = ctx.request.body ?? {};
    if (typeof uid !== 'string' || typeof regleId !== 'string') throw new errors.ValidationError('uid et regleId sont obligatoires.');
    if (valeurs !== undefined && (valeurs === null || typeof valeurs !== 'object' || Array.isArray(valeurs))) throw new errors.ValidationError('valeurs doit être un objet.');
    if (instance !== undefined && instance !== null && !(Number.isInteger(instance) && instance >= 0)) throw new errors.ValidationError('instance doit être un entier positif.');
    if (fichier !== undefined && fichier !== null && !(Number.isInteger(fichier) && fichier > 0)) throw new errors.ValidationError('fichier doit être un identifiant de fichier.');
    ctx.body = {
      data: await service('generation').generer({
        uid,
        regleId,
        documentId: typeof documentId === 'string' && documentId ? documentId : null,
        locale: typeof locale === 'string' && locale ? locale : null,
        valeurs: valeurs ?? {},
        userAbility: ctx.state.userAbility,
        utilisateur: ctx.state.user,
        instance: instance ?? null,
        fichierId: fichier ?? null,
      }),
    };
  },
};

module.exports = { reglages, regles, assistant };
