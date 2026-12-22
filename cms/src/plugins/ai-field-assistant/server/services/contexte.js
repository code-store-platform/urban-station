'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const { blocsVersMarkdown } = require('../utils/markdown');

/**
 * Contexte envoyé au modèle, construit à partir des valeurs du formulaire telles qu'elles
 * sont à l'écran (même non enregistrées).
 *
 * - Relations : le formulaire ne contient que les ajouts et retraits en cours
 *   ({ connect, disconnect }) ; on part donc des liens enregistrés, on applique ces
 *   changements, puis on lit les contenus liés en base (brouillon, dans leur langue).
 * - Médias : seuls les identifiants du formulaire sont retenus ; fichiers, types et
 *   adresses sont relus dans la médiathèque (jamais d'adresse fournie par le navigateur).
 * - Images : envoyées au modèle (entrée multimodale), dans le format réduit le plus
 *   grand disponible, dans la limite fixée dans les réglages.
 */

const TAILLE_MAX_IMAGE = 8 * 1024 * 1024;
const TYPES_IMAGES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const CHAMPS_IGNORES = ['__temp_key__', 'id', 'documentId', '__component'];

const estObjet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const tronquer = (texte, max) => (texte.length > max ? `${texte.slice(0, max)}\n[… tronqué]` : texte);

module.exports = ({ strapi }) => {
  const schema = () => strapi.plugin('ai-field-assistant').service('schema');
  const droits = () => strapi.plugin('ai-field-assistant').service('droits');

  // --- Médias ---------------------------------------------------------------

  const identifiantsDeMedias = (valeur) =>
    (Array.isArray(valeur) ? valeur : [valeur]).map((m) => (estObjet(m) ? Number(m.id) : Number(m))).filter((id) => Number.isInteger(id) && id > 0);

  const lireFichiers = async (valeur) => {
    const ids = identifiantsDeMedias(valeur);
    if (!ids.length) return [];
    const fichiers = await strapi.db.query('plugin::upload.file').findMany({ where: { id: { $in: ids } } });
    return ids.map((id) => fichiers.find((f) => f.id === id)).filter(Boolean);
  };

  const decrireFichier = (f) => [f.alternativeText || f.caption || f.name, f.mime].filter(Boolean).join(' — ');

  /** Octets d'une image de la médiathèque (fichier local ou fournisseur distant), ou null. */
  const lireImage = async (fichier) => {
    const variante = [fichier.formats?.large, fichier.formats?.medium, fichier].find((v) => v?.url && TYPES_IMAGES.includes(v.mime ?? fichier.mime));
    if (!variante) return null;
    const type = variante.mime ?? fichier.mime;
    if (variante.url.startsWith('/')) {
      // Fournisseur local : le fichier est dans public/, jamais en dehors.
      const racine = path.resolve(strapi.dirs.static.public);
      const chemin = path.resolve(racine, `.${decodeURIComponent(variante.url.split('?')[0])}`);
      if (!chemin.startsWith(racine + path.sep)) return null;
      const octets = await fs.readFile(chemin);
      return octets.length <= TAILLE_MAX_IMAGE ? { donnees: new Uint8Array(octets), type } : null;
    }
    if (!/^https?:\/\//.test(variante.url)) return null;
    const reponse = await fetch(variante.url, { signal: AbortSignal.timeout(15000) });
    if (!reponse.ok) return null;
    const octets = new Uint8Array(await reponse.arrayBuffer());
    return octets.length <= TAILLE_MAX_IMAGE ? { donnees: octets, type } : null;
  };

  // --- Relations ------------------------------------------------------------

  const champPrincipal = async (uid) => {
    const principal = (await schema().configuration(uid))?.settings?.mainField;
    if (principal && principal !== 'id') return principal;
    const attributs = strapi.contentTypes[uid]?.attributes ?? {};
    return Object.keys(attributs).find((nom) => ['string', 'text'].includes(attributs[nom].type)) ?? 'documentId';
  };

  /** Contenus liés tels qu'ils sont à l'écran : liens enregistrés + ajouts − retraits. */
  const contenusLies = async ({ uid, racine, attribut, valeurs, documentId, locale, cache }) => {
    const cle = `relation:${racine}`;
    if (cache.has(cle)) return cache.get(cle);
    const cibleUid = attribut.target;
    let lies = [];
    if (documentId) {
      const enregistres = (await droits().chargerEntite(uid, documentId, locale, { [racine]: true }))?.[racine];
      lies = Array.isArray(enregistres) ? enregistres : enregistres ? [enregistres] : [];
    }
    const valeur = valeurs?.[racine];
    // Le Content Manager range l'identifiant et la langue d'un contenu ajouté dans apiData
    const parDocument = async (liste) => {
      const choisis = liste
        .filter(estObjet)
        .map((x) => ({ documentId: x.apiData?.documentId ?? x.documentId, locale: x.apiData?.locale ?? x.locale ?? locale }))
        .filter((x) => typeof x.documentId === 'string' && x.documentId)
        .slice(0, 50);
      if (!choisis.length) return [];
      const where = { $or: choisis.map((c) => ({ documentId: c.documentId, ...schema().filtreDuBrouillon(cibleUid, c.locale) })) };
      const trouves = await strapi.db.query(cibleUid).findMany({ where });
      return choisis.map((c) => trouves.find((t) => t.documentId === c.documentId && (!c.locale || !t.locale || t.locale === c.locale))).filter(Boolean);
    };
    if (estObjet(valeur) && (Array.isArray(valeur.connect) || Array.isArray(valeur.disconnect))) {
      const retires = new Set((valeur.disconnect ?? []).map((x) => x?.apiData?.documentId ?? x?.documentId ?? x?.id));
      lies = lies.filter((l) => !retires.has(l.documentId) && !retires.has(l.id));
      const ajoutes = await parDocument(valeur.connect ?? []);
      lies = [...lies, ...ajoutes.filter((a) => !lies.some((l) => l.documentId === a.documentId))];
      if (!attribut.relation?.endsWith('ToMany') && ajoutes.length) lies = [ajoutes[ajoutes.length - 1]];
    } else if (Array.isArray(valeur)) {
      lies = await parDocument(valeur);
    }
    cache.set(cle, lies);
    return lies;
  };

  // --- Mise en texte ----------------------------------------------------------

  const valeurEnTexte = async (attribut, valeur, contexte) => {
    if (valeur === null || valeur === undefined || valeur === '') return '';
    switch (attribut.type) {
      case 'blocks':
        return blocsVersMarkdown(valeur);
      case 'json':
        return JSON.stringify(valeur, null, 2);
      case 'media':
        return (await lireFichiers(valeur)).map(decrireFichier).join('\n');
      case 'component':
        if (attribut.repeatable) {
          const elements = Array.isArray(valeur) ? valeur : [];
          const textes = [];
          for (const [n, element] of elements.entries()) textes.push(`${n + 1}. ${(await composantEnTexte(attribut.component, element, contexte)).replace(/\n/g, '\n   ')}`);
          return textes.join('\n');
        }
        return composantEnTexte(attribut.component, valeur, contexte);
      case 'dynamiczone': {
        const textes = [];
        for (const bloc of Array.isArray(valeur) ? valeur : []) {
          textes.push(`[${bloc.__component}]\n${await composantEnTexte(bloc.__component, bloc, contexte)}`);
        }
        return textes.join('\n\n');
      }
      case 'relation':
        return '';
      default:
        return estObjet(valeur) || Array.isArray(valeur) ? JSON.stringify(valeur) : String(valeur);
    }
  };

  const composantEnTexte = async (uid, valeur, contexte) => {
    if (!estObjet(valeur)) return '';
    const attributs = strapi.components[uid]?.attributes ?? {};
    const lignes = [];
    for (const [nom, attribut] of Object.entries(attributs)) {
      if (CHAMPS_IGNORES.includes(nom) || attribut.type === 'relation' || attribut.type === 'password') continue;
      const texte = await valeurEnTexte(attribut, valeur[nom], contexte);
      if (texte.trim()) lignes.push(`${nom} : ${texte.includes('\n') ? `\n${texte}` : texte}`);
    }
    return lignes.join('\n');
  };

  /**
   * Valeur d'un champ (chemin) à l'écran : texte pour le modèle, et fichiers de la
   * médiathèque quand c'est un champ média.
   */
  const lireChamp = async ({ uid, chemin, valeurs, documentId, locale, cache }) => {
    const champ = schema().resoudre(uid, chemin);
    if (!champ) return { texte: '', fichiers: [] };
    const contexte = { uid, valeurs, documentId, locale, cache };
    if (champ.genre === 'relation' || champ.attribut.type === 'relation') {
      const relation = champ.genre === 'relation' ? champ.parent : champ.attribut;
      const lies = await contenusLies({ uid, racine: champ.racine, attribut: relation, valeurs, documentId, locale, cache });
      const attributLu = champ.genre === 'relation' ? champ.enfant : await champPrincipal(relation.target);
      const attributSchema = strapi.contentTypes[relation.target]?.attributes?.[attributLu] ?? { type: 'string' };
      const textes = [];
      for (const l of lies) textes.push(await valeurEnTexte(attributSchema, l[attributLu], contexte));
      return { texte: textes.filter((t) => t.trim()).join(', '), fichiers: [] };
    }
    const brute = champ.genre === 'racine' ? valeurs?.[champ.racine] : champ.genre === 'composant' ? valeurs?.[champ.racine]?.[champ.enfant] : (Array.isArray(valeurs?.[champ.racine]) ? valeurs[champ.racine] : []).map((e) => e?.[champ.enfant]);
    if (champ.attribut.type === 'media') {
      const valeur = champ.genre === 'repetable' ? brute.flat() : brute;
      const fichiers = await lireFichiers(valeur);
      return { texte: fichiers.map(decrireFichier).join('\n'), fichiers };
    }
    if (champ.genre === 'repetable') {
      const textes = [];
      for (const v of brute) textes.push(await valeurEnTexte(champ.attribut, v, contexte));
      return { texte: textes.filter((t) => t.trim()).map((t) => `- ${t}`).join('\n'), fichiers: [] };
    }
    return { texte: await valeurEnTexte(champ.attribut, brute, contexte), fichiers: [] };
  };

  /** Ajoute les images de la liste (dans la limite fixée), en signalant celles qui sont écartées. */
  const joindreImages = async (fichiers, chemin, images, avertissements, max) => {
    for (const fichier of fichiers) {
      if (images.some((i) => i.id === fichier.id)) continue;
      if (!TYPES_IMAGES.includes(fichier.mime)) {
        if (fichier.mime?.startsWith('image/')) avertissements.push(`Image « ${fichier.name} » ignorée : format ${fichier.mime} non pris en charge.`);
        continue;
      }
      if (images.length >= max) {
        avertissements.push(`Image « ${fichier.name} » ignorée : ${max} image(s) au plus par génération.`);
        continue;
      }
      try {
        const image = await lireImage(fichier);
        if (image) images.push({ ...image, id: fichier.id, nom: fichier.name, chemin });
        else avertissements.push(`Image « ${fichier.name} » ignorée : fichier introuvable ou trop lourd.`);
      } catch (erreur) {
        avertissements.push(`Image « ${fichier.name} » illisible : ${erreur.message}`);
      }
    }
  };

  /**
   * Contexte complet d'une règle : texte de chaque source, valeurs des jetons et images.
   * Renvoie aussi des avertissements (image ignorée, source tronquée…).
   * imagesReservees : places gardées pour des images jointes ensuite (bloc, image à décrire).
   */
  const construire = async ({ regle, valeurs, documentId, locale, limites, jetons, imagesReservees = 0 }) => {
    const cache = new Map();
    const avertissements = [];
    const sources = [];
    const images = [];
    for (const chemin of regle.sources) {
      const { texte, fichiers } = await lireChamp({ uid: regle.uid, chemin, valeurs, documentId, locale, cache });
      sources.push({ chemin, texte: tronquer(texte, limites.caracteresParSource) });
      if (texte.length > limites.caracteresParSource) avertissements.push(`« ${chemin} » a été tronqué à ${limites.caracteresParSource} caractères.`);
      await joindreImages(fichiers, chemin, images, avertissements, Math.max(limites.imagesMax - imagesReservees, 0));
    }
    const valeursDesJetons = {};
    for (const chemin of jetons) {
      const dejaLu = sources.find((s) => s.chemin === chemin);
      valeursDesJetons[chemin] = dejaLu ? dejaLu.texte : tronquer((await lireChamp({ uid: regle.uid, chemin, valeurs, documentId, locale, cache })).texte, limites.caracteresParSource);
    }
    return { sources, images, valeursDesJetons, avertissements };
  };

  /**
   * Bloc d'une zone dynamique visé par une règle « contenu.blocs.image.legende » : ses
   * autres champs (en texte), ses images, et le texte des blocs voisins.
   */
  const contexteDuBloc = async ({ uid, cible, valeurs, instance, documentId, locale, limites }) => {
    const blocs = Array.isArray(valeurs?.[cible.racine]) ? valeurs[cible.racine] : [];
    const bloc = blocs[instance];
    const contexte = { uid, valeurs, documentId, locale, cache: new Map() };
    const avertissements = [];
    const images = [];
    const texte = await composantEnTexte(cible.composant, { ...bloc, [cible.enfant]: undefined }, contexte);
    for (const [nom, attribut] of Object.entries(strapi.components[cible.composant]?.attributes ?? {})) {
      if (attribut.type === 'media') await joindreImages(await lireFichiers(bloc?.[nom]), `${cible.racine}[${instance + 1}].${nom}`, images, avertissements, Math.max(limites.imagesMax, 1));
    }
    const voisin = async (n) => (estObjet(blocs[n]) ? `[${blocs[n].__component}]\n${tronquer(await composantEnTexte(blocs[n].__component, blocs[n], contexte), 1500)}` : '');
    return { texte, avant: await voisin(instance - 1), apres: await voisin(instance + 1), images, avertissements };
  };

  /**
   * Image d'un champ média visée par une règle : le fichier (relu dans la médiathèque) doit
   * faire partie des valeurs du champ à l'écran.
   */
  const fichierCible = async ({ cible, valeurs, fichierId }) => {
    const brute = cible.genre === 'racine' ? valeurs?.[cible.racine] : valeurs?.[cible.racine]?.[cible.enfant];
    if (!identifiantsDeMedias(brute).includes(fichierId)) return null;
    const [fichier] = await lireFichiers(fichierId);
    if (!fichier) return null;
    const avertissements = [];
    const images = [];
    await joindreImages([fichier], cible.chemin, images, avertissements, 1);
    return { fichier, image: images[0] ?? null, avertissements };
  };

  return { construire, lireChamp, contexteDuBloc, fichierCible };
};
