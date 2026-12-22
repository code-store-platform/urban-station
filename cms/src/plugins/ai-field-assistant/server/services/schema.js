'use strict';

/**
 * Lecture des modèles de contenu : quels champs peuvent être remplis par l'IA (cibles),
 * lesquels peuvent l'alimenter (sources), et ce que désigne un chemin de champ.
 *
 * Chemins acceptés (un seul niveau d'imbrication) :
 *   « titre »                      attribut du type de contenu
 *   « seo.metaDescription »        attribut d'un composant (simple ou répétable)
 *   « rubrique.nom »               attribut d'un contenu lié (relation vers un type api::)
 *   « contenu.blocs.image.legende » attribut d'un composant d'une zone dynamique : la règle
 *                                  vaut pour chaque bloc de ce composant (cible seulement)
 *
 * Un champ média (« mediaPrincipal ») peut aussi être une cible : l'assistant propose alors
 * le texte alternatif et la légende des images, enregistrés dans la médiathèque.
 */

/** Types de champ que l'assistant sait remplir. */
const TYPES_CIBLES = ['string', 'text', 'richtext', 'blocks', 'json', 'email', 'enumeration', 'component', 'media'];

/** Types qu'un composant répétable ou simple peut contenir et que le modèle sait produire. */
const TYPES_DANS_UN_COMPOSANT = ['string', 'text', 'richtext', 'blocks', 'email', 'enumeration', 'integer', 'biginteger', 'float', 'decimal', 'boolean', 'date', 'datetime', 'time'];

/** Types qu'un champ de bloc (zone dynamique) peut avoir pour être rempli. */
const TYPES_DANS_UNE_ZONE = ['string', 'text', 'richtext', 'blocks', 'email', 'enumeration'];

/** Attributs techniques ajoutés par Strapi, jamais proposés. */
const ATTRIBUTS_SYSTEME = ['id', 'documentId', 'createdAt', 'updatedAt', 'publishedAt', 'createdBy', 'updatedBy', 'locale', 'localizations'];

const CHEMIN = /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)?$/;
const CHEMIN_DE_ZONE = /^([A-Za-z_]\w*)\.([\w-]+\.[\w-]+)\.([A-Za-z_]\w*)$/;

/** Un champ média qui accepte des images. */
const estMediaImage = (attribut) =>
  attribut?.type === 'media' && (!Array.isArray(attribut.allowedTypes) || attribut.allowedTypes.some((t) => t === 'images' || t === 'files'));

module.exports = ({ strapi }) => {
  const typeDeContenu = (uid) => (typeof uid === 'string' && uid.startsWith('api::') ? strapi.contentTypes[uid] : undefined);

  const attributsVisibles = (schema) =>
    Object.entries(schema?.attributes ?? {}).filter(
      ([nom, attribut]) => !ATTRIBUTS_SYSTEME.includes(nom) && attribut?.pluginOptions?.['content-manager']?.visible !== false
    );

  /**
   * Ce que désigne un chemin, ou null s'il n'existe pas.
   * genre : 'racine' | 'composant' (enfant d'un composant simple) | 'repetable' (enfant d'un
   * composant répétable) | 'relation' (attribut d'un contenu lié) | 'zone' (attribut d'un
   * composant d'une zone dynamique).
   */
  const resoudre = (uid, chemin) => {
    const schema = typeDeContenu(uid);
    if (!schema || typeof chemin !== 'string') return null;
    const zone = CHEMIN_DE_ZONE.exec(chemin);
    if (zone) {
      const [, racine, composant, enfant] = zone;
      const attribut = schema.attributes[racine];
      if (attribut?.type !== 'dynamiczone' || !attribut.components?.includes(composant)) return null;
      const sous = strapi.components[composant]?.attributes?.[enfant];
      if (!sous || ATTRIBUTS_SYSTEME.includes(enfant)) return null;
      return { chemin, racine, composant, enfant, attribut: sous, parent: attribut, genre: 'zone' };
    }
    if (!CHEMIN.test(chemin)) return null;
    const [racine, enfant] = chemin.split('.');
    if (ATTRIBUTS_SYSTEME.includes(racine)) return null;
    const attribut = schema.attributes[racine];
    if (!attribut) return null;
    if (!enfant) return { chemin, racine, attribut, genre: 'racine' };
    if (attribut.type === 'component') {
      const sous = strapi.components[attribut.component]?.attributes?.[enfant];
      if (!sous || ATTRIBUTS_SYSTEME.includes(enfant)) return null;
      return { chemin, racine, enfant, attribut: sous, parent: attribut, composant: attribut.component, genre: attribut.repeatable ? 'repetable' : 'composant' };
    }
    if (attribut.type === 'relation' && typeDeContenu(attribut.target)) {
      const sous = strapi.contentTypes[attribut.target].attributes[enfant];
      if (!sous || ATTRIBUTS_SYSTEME.includes(enfant)) return null;
      return { chemin, racine, enfant, attribut: sous, parent: attribut, cibleRelation: attribut.target, genre: 'relation' };
    }
    return null;
  };

  /**
   * Le champ d'un composant est-il produit par le modèle (et donc soumis au droit d'écriture) ?
   * Seul critère « générable » du plugin : schéma demandé au modèle, droits, composants proposés.
   */
  const estGenere = (nom, attribut) =>
    !ATTRIBUTS_SYSTEME.includes(nom) && TYPES_DANS_UN_COMPOSANT.includes(attribut.type) && !attribut.private && attribut.pluginOptions?.['content-manager']?.visible !== false;

  /**
   * Le champ peut-il recevoir une valeur générée ? Champs du type de contenu, champs d'un
   * composant simple (« seo.metaDescription », ou la liste « geo.faq »), champs texte d'un
   * bloc de zone dynamique, et champs média d'images (texte alternatif et légende).
   */
  const estCible = (champ) => {
    if (!champ) return false;
    if (champ.genre === 'zone') return TYPES_DANS_UNE_ZONE.includes(champ.attribut.type);
    if (!TYPES_CIBLES.includes(champ.attribut.type)) return false;
    if (champ.genre !== 'racine' && champ.genre !== 'composant') return false;
    if (champ.attribut.type === 'media') return estMediaImage(champ.attribut);
    return champ.attribut.type !== 'component' || composantGenerable(champ.attribut.component);
  };

  /**
   * Nombre d'emplois d'un composant dans un type de contenu (champs, zones dynamiques et
   * composants imbriqués). L'admin ne peut situer un composant imbriqué que s'il est unique.
   */
  const emploisDuComposant = (uid, uidComposant) => {
    let total = 0;
    const parcourir = (attributs, profondeur) => {
      for (const a of Object.values(attributs ?? {})) {
        if (a.type === 'component') {
          if (a.component === uidComposant) total += 1;
          if (profondeur < 5) parcourir(strapi.components[a.component]?.attributes, profondeur + 1);
        }
        if (a.type === 'dynamiczone') {
          for (const c of a.components ?? []) {
            if (c === uidComposant) total += 1;
            if (profondeur < 5) parcourir(strapi.components[c]?.attributes, profondeur + 1);
          }
        }
      }
    };
    parcourir(typeDeContenu(uid)?.attributes, 0);
    return total;
  };

  /** Le champ peut-il servir de source ou de jeton dans les instructions ? */
  const estSource = (champ) => {
    if (!champ || champ.attribut.type === 'password' || champ.genre === 'zone') return false;
    if (champ.genre === 'relation') return !['relation', 'component', 'dynamiczone', 'media', 'password'].includes(champ.attribut.type);
    if (champ.attribut.type === 'relation') return Boolean(typeDeContenu(champ.attribut.target));
    return true;
  };

  /** Un composant est générable s'il a au moins un champ que le modèle sait produire. */
  const composantGenerable = (uid) => Object.entries(strapi.components[uid]?.attributes ?? {}).some(([nom, a]) => estGenere(nom, a));

  /** Longueur maximale imposée par le modèle de données (un champ « string » est un varchar(255)). */
  const longueurDuSchema = (attribut) => {
    if (Number.isInteger(attribut?.maxLength)) return attribut.maxLength;
    return attribut?.type === 'string' || attribut?.type === 'email' ? 255 : null;
  };

  const decrireAttribut = (chemin, attribut, extra = {}) => ({
    chemin,
    type: attribut.type,
    ...(attribut.type === 'media' ? { multiple: Boolean(attribut.multiple) } : {}),
    ...(attribut.type === 'component' ? { repetable: Boolean(attribut.repeatable), composant: attribut.component } : {}),
    ...(longueurDuSchema(attribut) ? { longueurMax: longueurDuSchema(attribut) } : {}),
    ...extra,
  });

  /** Description des types de contenu pour l'éditeur de règles de l'admin. */
  const decrire = () =>
    Object.values(strapi.contentTypes)
      .filter((schema) => schema.uid.startsWith('api::'))
      .map((schema) => {
        const champs = [];
        for (const [nom, attribut] of attributsVisibles(schema)) {
          const racine = resoudre(schema.uid, nom);
          champs.push(decrireAttribut(nom, attribut, { cible: estCible(racine), source: estSource(racine) }));
          // Champs des blocs d'une zone dynamique (cibles seulement : la règle vaut pour chaque bloc)
          if (attribut.type === 'dynamiczone') {
            for (const uidComposant of attribut.components ?? []) {
              for (const [sousNom, sousAttribut] of attributsVisibles(strapi.components[uidComposant])) {
                const champ = resoudre(schema.uid, `${nom}.${uidComposant}.${sousNom}`);
                if (champ && estCible(champ)) {
                  champs.push(
                    decrireAttribut(champ.chemin, sousAttribut, {
                      cible: true,
                      source: false,
                      parent: nom,
                      zone: true,
                      nomDuComposant: strapi.components[uidComposant]?.info?.displayName ?? uidComposant,
                      nomDuChamp: sousNom,
                    })
                  );
                }
              }
            }
            continue;
          }
          // Enfants : champs des composants et champs des contenus liés
          const sousSchema =
            attribut.type === 'component' ? strapi.components[attribut.component] : attribut.type === 'relation' ? typeDeContenu(attribut.target) : null;
          if (!sousSchema) continue;
          for (const [sousNom, sousAttribut] of attributsVisibles(sousSchema)) {
            const champ = resoudre(schema.uid, `${nom}.${sousNom}`);
            if (!champ) continue;
            const cible = estCible(champ);
            const source = estSource(champ);
            if (cible || source) {
              champs.push(
                decrireAttribut(champ.chemin, sousAttribut, {
                  cible,
                  source,
                  parent: nom,
                  ...(champ.cibleRelation ? { relationVers: champ.cibleRelation } : {}),
                })
              );
            }
          }
        }
        return { uid: schema.uid, nom: schema.info?.displayName ?? schema.uid, champs };
      })
      .sort((a, b) => a.nom.localeCompare(b.nom));


  /**
   * Chemins des champs « feuilles » d'un composant, sur lesquels portent les droits par
   * champ de Strapi (« seo » → « seo.metaTitre », « seo.metaDescription »…).
   */
  const feuilles = (uidComposant, prefixe, { generesSeulement = false } = {}, profondeur = 0) => {
    const chemins = [];
    for (const [nom, a] of Object.entries(strapi.components[uidComposant]?.attributes ?? {})) {
      if (ATTRIBUTS_SYSTEME.includes(nom) || a.private) continue;
      if (a.type === 'component') {
        if (!generesSeulement && profondeur < 5) chemins.push(...feuilles(a.component, `${prefixe}.${nom}`, { generesSeulement }, profondeur + 1));
      } else if (!generesSeulement || estGenere(nom, a)) chemins.push(`${prefixe}.${nom}`);
    }
    return chemins;
  };

  /**
   * Conditions qui désignent la version brouillon d'un document, dans sa langue : c'est elle
   * qui est à l'écran dans le Content Manager.
   */
  const filtreDuBrouillon = (uid, locale) => {
    const type = strapi.contentTypes[uid];
    return {
      ...(type?.options?.draftAndPublish ? { publishedAt: null } : {}),
      ...(locale && type?.pluginOptions?.i18n?.localized ? { locale } : {}),
    };
  };

  /** Configuration d'édition du Content Manager (aides, champ principal), ou null. */
  const configuration = async (uid) => {
    const cm = strapi.plugin('content-manager');
    try {
      return await (strapi.components[uid] ? cm.service('components') : cm.service('content-types')).findConfiguration({ uid });
    } catch {
      return null;
    }
  };

  return { resoudre, estCible, estSource, estGenere, feuilles, emploisDuComposant, longueurDuSchema, typeDeContenu, filtreDuBrouillon, configuration, decrire };
};
