'use strict';

const { errors } = require('@strapi/utils');
const { markdownVersBlocs, blocsVersMarkdown } = require('../utils/markdown');
const {
  ALT_MAX,
  ELEMENTS_MAX,
  LEGENDE_MAX,
  adressesDe,
  consignesDeSortie,
  controlerTexte,
  convertirObjet,
  couper,
  jetonsMax,
  nettoyer,
  nomDeLangue,
  schemaImage,
  schemaZod,
} = require('../utils/sortie');

/**
 * Génération d'une valeur pour un champ, à partir d'une règle et des valeurs du
 * formulaire. La valeur est renvoyée à l'admin, qui la place dans le formulaire :
 * rien n'est enregistré ni publié ici.
 *
 * Validation : la réponse est nettoyée (blocs de code, guillemets), contrôlée (format,
 * longueur, valeurs permises) et, si elle ne convient pas, le modèle est relancé une
 * fois avec la correction attendue. Un texte encore trop long est raccourci, avec un
 * avertissement ; une réponse encore invalide est refusée.
 */

/** Clés __temp_key__ des éléments d'une liste, dans l'ordre attendu par le Content Manager. */
const CHIFFRES = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

module.exports = ({ strapi }) => {
  const service = (nom) => strapi.plugin('ai-field-assistant').service(nom);

  // --- Erreurs --------------------------------------------------------------

  /** Erreur lisible pour l'éditeur, sans jamais divulguer la clé API. */
  const traduireErreur = (erreur, acces) => {
    if (erreur instanceof errors.ApplicationError || erreur instanceof errors.HttpError) return erreur;
    let e = erreur;
    if (e?.name === 'AI_RetryError' && e.lastError) e = e.lastError;
    const nom = acces?.nomFournisseur ?? 'le fournisseur';
    const masquer = (message) => {
      let m = String(message ?? '');
      if (acces?.cleApi) m = m.split(acces.cleApi).join('***');
      return m.slice(0, 300);
    };
    const appli = (message, code, details = {}) => new errors.ApplicationError(message, { code, ...details });
    if (e?.name === 'AbortError' || e?.name === 'TimeoutError' || e?.cause?.name === 'TimeoutError') {
      return appli(`${nom} n'a pas répondu à temps. Réessayez, ou augmentez le délai par appel dans les réglages.`, 'delai');
    }
    if (e?.name === 'AI_APICallError') {
      const statut = e.statusCode;
      if (statut === 401 || statut === 403) return appli(`Clé API refusée par ${nom}. Vérifiez-la dans les réglages de l'assistant IA.`, 'cle-refusee');
      if (statut === 404) return appli(`Modèle « ${acces?.modele} » introuvable chez ${nom}. Vérifiez son nom dans les réglages.`, 'modele-introuvable');
      if (statut === 429) return appli(`Trop de requêtes, ou quota atteint, chez ${nom}. Réessayez dans un moment.`, 'limite');
      if (statut >= 500) return appli(`${nom} est momentanément indisponible (erreur ${statut}). Réessayez.`, 'indisponible');
      if (statut) return appli(`Requête refusée par ${nom} : ${masquer(e.message)}`, 'requete-refusee', { statut });
      return appli(`Impossible de joindre ${nom}. Vérifiez la connexion du serveur et l'adresse d'API.`, 'reseau');
    }
    if (['AI_NoObjectGeneratedError', 'AI_NoOutputGeneratedError', 'AI_TypeValidationError', 'AI_JSONParseError', 'AI_NoContentGeneratedError'].includes(e?.name)) {
      return appli('La réponse du modèle ne respecte pas le format attendu. Réessayez, ou précisez les instructions de la règle.', 'reponse-invalide');
    }
    if (e?.name === 'AI_LoadAPIKeyError') return appli(`Aucune clé API pour ${nom}.`, 'cle-manquante');
    strapi.log.error(`[ai-field-assistant] ${masquer(e?.stack ?? e?.message ?? e)}`);
    return appli(`Erreur inattendue pendant la génération : ${masquer(e?.message)}`, 'inconnue');
  };

  // --- Schéma et aides du Content Manager -------------------------------------

  /** Aide du champ affichée dans le Content Manager. */
  const aideDuChamp = async (uid, chemin) => {
    const champ = service('schema').resoudre(uid, chemin);
    const porteur = champ?.genre === 'racine' ? uid : champ?.composant;
    if (!porteur) return '';
    return (await service('schema').configuration(porteur))?.metadatas?.[champ.enfant ?? champ.racine]?.edit?.description ?? '';
  };

  /** Champs d'un composant que le modèle produit, avec leur aide et leur longueur maximale. */
  const champsDuComposant = async (uidComposant) => {
    const s = service('schema');
    const metadatas = (await s.configuration(uidComposant))?.metadatas ?? {};
    return Object.entries(strapi.components[uidComposant]?.attributes ?? {})
      .filter(([nom, a]) => s.estGenere(nom, a))
      .map(([nom, attribut]) => ({ nom, attribut, aide: metadatas[nom]?.edit?.description ?? '', max: s.longueurDuSchema(attribut) }));
  };

  // --- Demande envoyée au modèle ----------------------------------------------

  /** Limites : celle de la règle et celle du modèle de données. */
  const limitesDe = (regle, cible) => {
    const type = cible.attribut.type;
    const limiteSchema = type === 'media' ? LEGENDE_MAX : service('schema').longueurDuSchema(cible.attribut);
    if (type === 'component') {
      const limite = cible.attribut.repeatable ? Math.min(regle.longueurMax ?? ELEMENTS_MAX, cible.attribut.max ?? ELEMENTS_MAX, ELEMENTS_MAX) : null;
      return { limite, limiteSchema };
    }
    const limite = [regle.longueurMax, limiteSchema].filter(Boolean).reduce((a, b) => Math.min(a, b), Infinity);
    return { limite: Number.isFinite(limite) ? limite : null, limiteSchema };
  };

  /**
   * Instructions (avec jetons et consignes de sortie) et message (sources, valeur actuelle,
   * images) envoyés au modèle. bloc : règle de zone dynamique ; image : règle de champ média.
   */
  const construireDemande = async ({ regle, uid, cible, formulaire, documentId, locale, limites, instance, image }) => {
    const contexte = service('contexte');
    const bloc = cible.genre === 'zone' ? await contexte.contexteDuBloc({ uid, cible, valeurs: formulaire, instance, documentId, locale, limites }) : null;
    const lu = await contexte.construire({
      regle,
      valeurs: formulaire,
      documentId,
      locale,
      limites,
      jetons: service('regles').jetonsDeChamps(regle.instructions),
      imagesReservees: bloc ? bloc.images.length : image ? 1 : 0,
    });
    const avertissements = [...(bloc?.avertissements ?? []), ...(image?.avertissements ?? []), ...lu.avertissements];
    const images = [...(image?.image ? [image.image] : []), ...(bloc?.images ?? []), ...lu.images.filter((i) => i.id !== image?.fichier.id)];
    const { limite, limiteSchema } = limitesDe(regle, cible);

    const langue = locale ? nomDeLangue(locale) : null;
    const nomDuType = strapi.contentTypes[uid].info?.displayName ?? uid;
    const valeursDesJetons = {
      ...lu.valeursDesJetons,
      _champ: regle.champ,
      _typeDeContenu: nomDuType,
      _longueurMax: limite ? String(limite) : 'aucune',
      _langue: langue ?? 'la langue des contenus fournis',
    };
    const instructions = [
      service('regles').remplirJetons(regle.instructions, valeursDesJetons),
      `Consignes de sortie :\n${consignesDeSortie({ cible, format: regle.format, limite, langue }).map((l) => `- ${l}`).join('\n')}`,
    ].join('\n\n');

    let actuelle;
    if (bloc) {
      const brute = formulaire[cible.racine][instance][cible.enfant]; // bloc vérifié par generer
      actuelle = cible.attribut.type === 'blocks' ? blocsVersMarkdown(brute) : brute === null || brute === undefined ? '' : String(brute);
    } else if (image) {
      const f = image.fichier;
      actuelle = f.alternativeText || f.caption ? `Texte alternatif : ${f.alternativeText || '(vide)'}\nLégende : ${f.caption || '(vide)'}` : '';
    } else actuelle = (await contexte.lireChamp({ uid, chemin: regle.champ, valeurs: formulaire, documentId, locale, cache: new Map() })).texte;

    const aide = await aideDuChamp(uid, regle.champ);
    const precision = aide ? ` — aide : ${aide}` : '';
    const parties = [`Type de contenu : ${nomDuType}${documentId ? '' : ' (nouveau document, pas encore enregistré)'}`];
    if (bloc) {
      const nomDuBloc = strapi.components[cible.composant]?.info?.displayName ?? cible.composant;
      parties.push(`Champ à remplir : « ${cible.enfant} » du bloc n° ${instance + 1} (${nomDuBloc}) de « ${cible.racine} »${precision}`);
      parties.push(`Bloc concerné :\n${bloc.texte.trim() || '(aucun autre champ rempli)'}`);
      if (bloc.avant) parties.push(`Bloc précédent :\n${bloc.avant}`);
      if (bloc.apres) parties.push(`Bloc suivant :\n${bloc.apres}`);
    } else if (image) {
      parties.push(`Image à décrire : « ${image.fichier.name} » (champ « ${regle.champ} »${precision}) — c’est la première image jointe.`);
    } else parties.push(`Champ à remplir : ${regle.champ}${precision}`);
    if (lu.sources.length) parties.push(`Contenu actuel du formulaire :\n\n${lu.sources.map((s) => `### ${s.chemin}\n${s.texte.trim() || '(vide)'}`).join('\n\n')}`);
    if (actuelle.trim()) parties.push(`Valeur actuelle, à remplacer par une nouvelle proposition :\n${actuelle.slice(0, 4000)}`);
    if (images.length) parties.push(`Images jointes : ${images.map((i) => `${i.nom} (${i.chemin})`).join(', ')}`);

    const texte = parties.join('\n\n');
    return {
      instructions,
      message: { role: 'user', content: [{ type: 'text', text: texte }, ...images.map((i) => ({ type: 'file', data: i.donnees, mediaType: i.type, filename: i.nom }))] },
      // Adresses web présentes dans ce qui est envoyé : les seules qu'une liste générée peut reprendre
      urlsConnues: new Set([...adressesDe(texte), ...adressesDe(instructions)]),
      limite,
      limiteSchema,
      avertissements,
      bloc,
    };
  };

  // --- Une fonction par type de sortie --------------------------------------
  // Chacune reçoit la demande, appeler(messages, output) et sdk ; elle renvoie la valeur.

  /** Champ média : texte alternatif et légende proposés pour l'image visée. */
  const genererImage = async ({ demande, appeler, sdk, image }) => {
    const objet = (await appeler([demande.message], sdk.Output.object({ schema: schemaImage(demande.limite), name: 'image' }))).output ?? {};
    const uneLigne = (texte, max, nom) => {
      const t = nettoyer(texte).replace(/\s*\n\s*/g, ' ').trim();
      if (t.length <= max) return t;
      demande.avertissements.push(`${nom} raccourci à ${max} caractères.`);
      return couper(t, max);
    };
    const f = image.fichier;
    const valeur = {
      fichier: { id: f.id, nom: f.name, url: f.formats?.thumbnail?.url ?? f.url },
      actuel: { alternativeText: f.alternativeText ?? '', caption: f.caption ?? '' },
      propose: { alternativeText: uneLigne(objet.texteAlternatif, ALT_MAX, 'Texte alternatif'), caption: uneLigne(objet.legende, demande.limite, 'Légende') },
    };
    if (!valeur.propose.alternativeText && !valeur.propose.caption) throw new errors.ApplicationError('Le modèle n’a proposé ni texte alternatif ni légende.', { code: 'reponse-invalide' });
    return valeur;
  };

  /** Énumération : une valeur parmi celles permises. */
  const genererChoix = async ({ demande, appeler, sdk, cible }) => {
    const valeur = (await appeler([demande.message], sdk.Output.choice({ options: cible.attribut.enum, name: 'valeur' }))).output;
    if (!cible.attribut.enum.includes(valeur)) throw new errors.ApplicationError('Le modèle n’a pas choisi une valeur permise.', { code: 'reponse-invalide' });
    return valeur;
  };

  /** Composant simple ou répétable : objet structuré selon les champs du composant. */
  const genererComposant = async ({ demande, appeler, sdk, cible, regle }) => {
    const champs = await champsDuComposant(cible.attribut.component);
    const objet = schemaZod(champs);
    const { avertissements, urlsConnues, limite } = demande;
    if (!cible.attribut.repeatable) {
      const sortie = (await appeler([demande.message], sdk.Output.object({ schema: objet, name: 'valeur' }))).output;
      return convertirObjet(champs, sortie, `${regle.champ}.`, avertissements, urlsConnues);
    }
    const liste = (await appeler([demande.message], sdk.Output.array({ element: objet, name: 'elements' }))).output ?? [];
    if (liste.length > limite) avertissements.push(`${liste.length} éléments proposés : seuls les ${limite} premiers sont gardés.`);
    const valeur = liste
      .slice(0, limite)
      .map((element, n) => ({ __temp_key__: `a${CHIFFRES[n]}`, ...convertirObjet(champs, element, `${regle.champ}[${n + 1}].`, avertissements, urlsConnues) }));
    if (Number.isInteger(cible.attribut.min) && valeur.length < cible.attribut.min) avertissements.push(`Il faut au moins ${cible.attribut.min} élément(s) : complétez la liste.`);
    return valeur;
  };

  /** Textes, texte riche, blocs, JSON : contrôle, puis une relance si besoin. */
  const genererTexte = async ({ demande, appeler, cible, regle }) => {
    const type = cible.attribut.type;
    const format = regle.format === 'auto' ? (type === 'richtext' || type === 'blocks' ? 'markdown' : type === 'json' ? 'json' : 'text') : regle.format;
    const controler = (brut) => controlerTexte(brut, { type, format, longueurMax: regle.longueurMax, limiteSchema: demande.limiteSchema });
    const premiere = await appeler([demande.message]);
    let resultat = controler(premiere.text);
    if (resultat.probleme) {
      const seconde = await appeler([demande.message, { role: 'assistant', content: premiere.text || '(réponse vide)' }, { role: 'user', content: `${resultat.probleme} Donne uniquement la réponse corrigée.` }]);
      const corrige = controler(seconde.text);
      // Une première réponse seulement trop longue vaut mieux qu'une seconde invalide : on la raccourcira
      resultat = corrige.probleme && !corrige.tropLong && resultat.tropLong ? resultat : corrige;
    }
    if (resultat.tropLong) {
      const max = Math.min(demande.limiteSchema ?? Infinity, regle.longueurMax ?? Infinity);
      resultat = { valeur: couper(resultat.valeur, max) };
      demande.avertissements.push(`Réponse raccourcie automatiquement à ${max} caractères : relisez la fin.`);
    }
    if (resultat.probleme) throw new errors.ApplicationError(`Réponse du modèle refusée : ${resultat.probleme}`, { code: 'reponse-invalide' });
    if (type === 'blocks') return markdownVersBlocs(resultat.valeur);
    return type === 'json' ? JSON.parse(resultat.valeur) : resultat.valeur;
  };

  const SORTIES = { media: genererImage, enumeration: genererChoix, component: genererComposant };

  // --- Génération -----------------------------------------------------------

  /**
   * instance : position du bloc dans la zone dynamique (règle « contenu.blocs.image.legende ») ;
   * fichierId : image visée dans un champ média (règle « mediaPrincipal »).
   */
  const generer = async ({ regleId, uid, documentId, locale, valeurs, userAbility, utilisateur, instance = null, fichierId = null }) => {
    const regles = service('regles');
    const regle = await regles.trouver(regleId);
    if (!regle || regle.uid !== uid) throw new errors.NotFoundError('Règle introuvable pour ce type de contenu.');
    if (!regle.active) throw new errors.ApplicationError('Cette règle est désactivée.', { code: 'regle-desactivee' });
    const aRevoir = regles.etat(regle);
    if (aRevoir) throw new errors.ApplicationError(`Règle à revoir dans les réglages : ${aRevoir}.`, { code: 'regle-invalide' });

    const entite = await service('droits').chargerEntite(uid, documentId, locale);
    if (documentId && !entite) throw new errors.NotFoundError('Document introuvable.');
    service('droits').verifier({ userAbility, regle, entite });

    const cible = service('schema').resoudre(uid, regle.champ);
    const formulaire = valeurs && typeof valeurs === 'object' ? valeurs : {};
    // Bloc de zone dynamique : il doit exister à l'écran et être du bon composant
    const blocs = Array.isArray(formulaire[cible.racine]) ? formulaire[cible.racine] : [];
    if (cible.genre === 'zone' && !(Number.isInteger(instance) && blocs[instance]?.__component === cible.composant)) {
      throw new errors.ValidationError(`Bloc introuvable : la règle vise les blocs « ${cible.composant} » de « ${cible.racine} ».`);
    }
    // Image d'un champ média : elle doit faire partie du champ à l'écran
    const image = cible.attribut.type === 'media' ? await service('contexte').fichierCible({ cible, valeurs: formulaire, fichierId }) : null;
    if (cible.attribut.type === 'media' && !image) throw new errors.ValidationError(`Image introuvable dans « ${regle.champ} ».`);
    if (image && !image.image) throw new errors.ApplicationError(`L’image « ${image.fichier.name} » ne peut pas être lue (format ou poids).`, { code: 'image-illisible' });

    const acces = await service('reglages').accesPour(regle);
    const debut = Date.now();
    const demande = await construireDemande({ regle, uid, cible, formulaire, documentId: entite?.documentId ?? null, locale, limites: acces.limites, instance, image });

    const fournisseurs = service('fournisseurs');
    const sdk = await fournisseurs.chargerSdk();
    const modele = await fournisseurs.creerModele(acces);
    const { margeDeJetons, options } = await fournisseurs.optionsDAppel(acces);
    const usage = { entree: 0, sortie: 0 };
    const appeler = async (messages, output) => {
      const reponse = await sdk.generateText({
        model: modele,
        instructions: demande.instructions,
        messages,
        maxOutputTokens: jetonsMax(cible.attribut.type, demande.limite) + margeDeJetons,
        maxRetries: 1,
        // Délai par appel : une relance a droit au même délai
        abortSignal: AbortSignal.timeout(acces.limites.delaiSecondes * 1000),
        ...options,
        ...(output ? { output } : {}),
      });
      usage.entree += reponse.usage?.inputTokens ?? 0;
      usage.sortie += reponse.usage?.outputTokens ?? 0;
      if (reponse.finishReason === 'length') demande.avertissements.push('La réponse a atteint la limite de longueur du modèle et peut être incomplète.');
      return reponse;
    };

    let valeur;
    try {
      valeur = await (SORTIES[cible.attribut.type] ?? genererTexte)({ demande, appeler, sdk, cible, regle, image });
    } catch (erreur) {
      throw traduireErreur(erreur, acces);
    }

    const duree = Date.now() - debut;
    const ou = demande.bloc ? ` (bloc ${instance + 1})` : image ? ` (fichier ${image.fichier.id})` : '';
    strapi.log.info(
      `[ai-field-assistant] ${uid} « ${regle.champ} »${ou} par l'utilisateur ${utilisateur?.id ?? '?'} — ${acces.nomFournisseur} ${acces.modele} — ${usage.entree}/${usage.sortie} jetons — ${duree} ms`
    );
    return {
      champ: regle.champ,
      type: cible.attribut.type,
      genre: cible.genre,
      repetable: Boolean(cible.attribut.repeatable),
      instance: demande.bloc ? instance : null,
      fichier: image ? image.fichier.id : null,
      valeur,
      avertissements: [...new Set(demande.avertissements)],
      fournisseur: acces.nomFournisseur,
      modele: acces.modele,
      jetons: usage,
      duree,
    };
  };

  // --- Réglages : liste des modèles et essai ----------------------------------

  /**
   * Modèles disponibles chez le fournisseur. Une clé refusée est signalée ; toute autre
   * panne (passerelle sans liste, réseau) donne null : la liste est un confort, pas un test.
   */
  const modelesDisponibles = async (acces) => {
    try {
      return await service('fournisseurs').listerModeles(acces);
    } catch (erreur) {
      if (erreur?.statusCode === 401 || erreur?.statusCode === 403) throw traduireErreur(erreur, acces);
      return null;
    }
  };

  /** Liste des modèles depuis les réglages (valeurs saisies, même non enregistrées). */
  const listerModeles = async (donnees) => {
    const acces = await service('reglages').accesPourEssai(donnees);
    return { fournisseur: acces.nomFournisseur, modeles: await modelesDisponibles(acces) };
  };

  /**
   * Essai de connexion depuis les réglages, avec les valeurs saisies même non enregistrées :
   * liste des modèles disponibles, puis un appel minimal au modèle choisi.
   */
  const tester = async (donnees) => {
    const acces = await service('reglages').accesPourEssai(donnees);
    const debut = Date.now();
    const modeles = await modelesDisponibles(acces);
    if (!acces.modele) {
      if (modeles) return { ok: true, fournisseur: acces.nomFournisseur, modele: null, modeles, duree: Date.now() - debut };
      throw new errors.ApplicationError(`Aucun modèle choisi pour ${acces.nomFournisseur}.`, { code: 'modele-manquant' });
    }
    try {
      const fournisseurs = service('fournisseurs');
      const sdk = await fournisseurs.chargerSdk();
      const { margeDeJetons, options } = await fournisseurs.optionsDAppel(acces);
      const reponse = await sdk.generateText({
        model: await fournisseurs.creerModele(acces),
        messages: [{ role: 'user', content: 'Réponds simplement : OK' }],
        maxOutputTokens: 200 + margeDeJetons,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(30000),
        ...options,
      });
      return { ok: true, fournisseur: acces.nomFournisseur, modele: acces.modele, modeles, reponse: String(reponse.text ?? '').slice(0, 80), duree: Date.now() - debut };
    } catch (erreur) {
      const e = traduireErreur(erreur, acces);
      // La liste reste utile à l'admin même si le modèle choisi est refusé
      if (modeles && e instanceof errors.ApplicationError) e.details = { ...(e.details ?? {}), modeles };
      throw e;
    }
  };

  return { generer, tester, listerModeles };
};
