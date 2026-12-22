import { createHash } from 'node:crypto';
import type { Core } from '@strapi/strapi';
import { titreAutomatiqueDuLieu } from './referencement';

/**
 * Données structurées (JSON-LD schema.org) de la fiche lieu.
 *
 * Tant que « Générées automatiquement » est activé, le JSON-LD est recalculé à chaque
 * enregistrement d'après la fiche : identité et adresse du lieu, position, quartier,
 * services, stations proches, fiches externes (sameAs), FAQ et page.
 * Si quelqu'un modifie le JSON dans le formulaire, l'option se désactive d'elle-même
 * et sa version est conservée telle quelle ; la réactiver revient à la version calculée.
 * Pour reconnaître une vraie retouche, le serveur garde l'empreinte des dernières
 * versions générées (champ caché « empreintes ») : un formulaire resté ouvert pendant
 * un recalcul (URL régénérée, par exemple) renvoie une version ancienne mais intacte,
 * qui ne doit pas couper la génération.
 * Le site n'a qu'à insérer le JSON dans la page (<script type="application/ld+json">).
 */

const LIEU = 'api::lieu.lieu';
const BLOC = 'seo.donnees-structurees';

/** Adresse publique du site : les pages des lieux y sont publiées. */
const SITE_URL = (process.env.SITE_URL || 'https://urban-station.onrender.com').replace(/\/+$/, '');

/** Adresse publique des médias : celle du serveur Strapi, sauf CDN déclaré dans MEDIAS_URL. */
const urlDesMedias = (strapi: Core.Strapi) => String(process.env.MEDIAS_URL || strapi.config.get('server.absoluteUrl') || '').replace(/\/+$/, '');

const ORGANISATION = { '@type': 'Organization', '@id': `${SITE_URL}/#organisation`, name: 'Urban Station', url: `${SITE_URL}/` };

const estNombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

const distanceEnMetres = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
  const rad = (x: number) => (x * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)));
};

const urlAbsolue = (url: string | null | undefined, base: string) =>
  !url ? null : /^https?:\/\//.test(url) ? url : `${base}${url.startsWith('/') ? '' : '/'}${url}`;

/** Texte brut d'un champ « blocks » (description riche). */
const texteDesBlocs = (blocs: unknown): string => {
  const texte = (noeud: any): string =>
    typeof noeud?.text === 'string' ? noeud.text : Array.isArray(noeud?.children) ? noeud.children.map(texte).join('') : '';
  return Array.isArray(blocs) ? blocs.map(texte).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() : '';
};

const codePays = (pays?: string | null) => (!pays?.trim() || /^fr(ance)?$/i.test(pays.trim()) ? 'FR' : pays.trim());

/** Retire les valeurs vides (null, '', [], objets sans autre contenu que leur @type). */
const nettoyer = (valeur: any): any => {
  if (Array.isArray(valeur)) {
    const liste = valeur.map(nettoyer).filter((v) => v !== undefined);
    return liste.length ? liste : undefined;
  }
  if (valeur && typeof valeur === 'object') {
    const objet = Object.fromEntries(Object.entries(valeur).map(([k, v]) => [k, nettoyer(v)]).filter(([, v]) => v !== undefined));
    const utiles = Object.keys(objet).filter((k) => k !== '@type');
    return utiles.length ? objet : undefined;
  }
  return valeur === null || valeur === '' ? undefined : valeur;
};

/** Comparaison de deux JSON indépendante de l'ordre des clés. */
const ordonne = (valeur: any): any =>
  Array.isArray(valeur)
    ? valeur.map(ordonne)
    : valeur && typeof valeur === 'object'
      ? Object.fromEntries(Object.keys(valeur).sort().map((k) => [k, ordonne(valeur[k])]))
      : valeur;
const lireJson = (valeur: unknown) => {
  if (typeof valeur !== 'string') return valeur ?? null;
  try {
    return JSON.parse(valeur);
  } catch {
    return valeur;
  }
};
const memeJson = (a: unknown, b: unknown) => JSON.stringify(ordonne(lireJson(a))) === JSON.stringify(ordonne(lireJson(b)));
const empreinte = (json: unknown) => createHash('sha1').update(JSON.stringify(ordonne(lireJson(json)))).digest('hex').slice(0, 16);
const EMPREINTES_GARDEES = 10;
const avecEmpreinte = (empreintes: unknown, json: unknown) => {
  const liste = Array.isArray(empreintes) ? empreintes.filter((e) => typeof e === 'string') : [];
  const nouvelle = empreinte(json);
  return liste.includes(nouvelle) ? liste : [...liste, nouvelle].slice(-EMPREINTES_GARDEES);
};

/** Ce qu'il faut charger d'une version du lieu pour calculer ses données structurées. */
const POPULATE = {
  adresse: true,
  geo: { populate: { faq: true, profils: true } },
  mediaPrincipal: true,
  galerie: true,
  stations: { populate: { lignes: { select: ['nom'] } } },
  services: { select: ['nom'] },
  rubriques: { select: ['nom'] },
  seo: true,
  url_alias: { select: ['url_path'] },
  donneesStructurees: true,
};

const URL_ALIAS = 'plugin::webtools.url-alias';

/**
 * Chemin de la page du lieu (/lieux/espace-rapee) : son URL Webtools. À la création,
 * Webtools ne la rattache qu'après ce calcul : on prend alors celle que donne le pattern.
 */
const cheminDeLaPage = async (strapi: Core.Strapi, lieu: any): Promise<string | null> => {
  const alias = Array.isArray(lieu.url_alias) ? lieu.url_alias[0] : lieu.url_alias;
  if (alias?.url_path) return alias.url_path;
  try {
    const patterns = strapi.plugin('webtools')?.service('url-pattern');
    const [pattern] = (await patterns?.findByUid(LIEU)) ?? [];
    return pattern ? patterns.resolvePattern(LIEU, lieu, pattern) || null : null;
  } catch {
    return null;
  }
};

/** JSON-LD d'une version du lieu (chargée avec POPULATE), publiée à l'adresse chemin. */
export const genererDonneesStructurees = (lieu: any, urlMedias: string, chemin: string | null) => {
  const geo = lieu.geo ?? {};
  const adresse = lieu.adresse ?? {};
  const url = chemin ? `${SITE_URL}${chemin}` : null;
  const idLieu = `${url ?? `${SITE_URL}/lieux/${lieu.slug}`}#lieu`;
  const position = estNombre(adresse.latitude) && estNombre(adresse.longitude);

  const images = [lieu.mediaPrincipal, ...(lieu.galerie ?? [])]
    .filter((m: any) => /^image\/(?!svg)/.test(m?.mime ?? ''))
    .map((m: any) => urlAbsolue(m.url, urlMedias));
  const stations = (lieu.stations ?? []).map((s: any) => {
    const lignes = (s.lignes ?? []).map((l: any) => l.nom).join(', ');
    const metres = position && estNombre(s.latitude) && estNombre(s.longitude) ? distanceEnMetres(adresse, s) : null;
    return `${s.nom}${lignes ? ` (${lignes})` : ''}${metres !== null ? `, à ${metres} m` : ''}`;
  });
  const faq = (geo.faq ?? []).filter((q: any) => q?.question && q?.reponse);
  const titre = lieu.seo?.titreAuto !== false ? titreAutomatiqueDuLieu(lieu) : lieu.seo?.metaTitre || lieu.nom;

  const graphe: any[] = [
    {
      '@type': ['LocalBusiness', 'EventVenue'],
      '@id': idLieu,
      name: lieu.nom,
      description: geo.enBref?.trim() || texteDesBlocs(lieu.description).slice(0, 500) || lieu.seo?.metaDescription,
      url,
      image: images,
      address: {
        '@type': 'PostalAddress',
        streetAddress: adresse.rue,
        postalCode: adresse.codePostal,
        addressLocality: adresse.ville,
        addressCountry: codePays(adresse.pays),
      },
      geo: position ? { '@type': 'GeoCoordinates', latitude: adresse.latitude, longitude: adresse.longitude } : null,
      hasMap: adresse.lienGoogleMaps,
      containedInPlace: geo.quartier?.trim() ? { '@type': 'Place', name: [geo.quartier.trim(), adresse.ville].filter(Boolean).join(', ') } : null,
      amenityFeature: [...(lieu.services ?? []), ...(lieu.equipements ?? [])].map((s: any) => ({
        '@type': 'LocationFeatureSpecification',
        name: s.nom,
        value: true,
      })),
      additionalProperty: stations.map((texte: string) => ({ '@type': 'PropertyValue', name: 'Transport à proximité', value: texte })),
      keywords: (lieu.rubriques ?? []).map((r: any) => r.nom).join(', '),
      sameAs: (geo.profils ?? []).map((p: any) => p?.url).filter(Boolean),
      parentOrganization: { '@id': ORGANISATION['@id'] },
    },
    ORGANISATION,
  ];
  if (url) {
    graphe.push({
      '@type': 'WebPage',
      '@id': url,
      url,
      name: titre,
      description: lieu.seo?.metaDescription,
      inLanguage: 'fr-FR',
      about: { '@id': idLieu },
      primaryImageOfPage: images[0] ? { '@type': 'ImageObject', url: images[0] } : null,
      dateModified: geo.dateMiseAJour || (lieu.updatedAt ? new Date(lieu.updatedAt).toISOString() : null),
    });
  }
  if (faq.length) {
    graphe.push({
      '@type': 'FAQPage',
      '@id': `${url ?? idLieu.replace(/#lieu$/, '')}#faq`,
      about: { '@id': idLieu },
      mainEntity: faq.map((q: any) => ({
        '@type': 'Question',
        name: q.question,
        acceptedAnswer: { '@type': 'Answer', text: q.reponse },
      })),
    });
  }
  return nettoyer({ '@context': 'https://schema.org', '@graph': graphe });
};

/**
 * Recalcule les données structurées de toutes les versions (brouillon et publiée) d'un
 * lieu dont l'option est activée. Renvoie, par identifiant de version, le JSON écrit.
 */
export const synchroniserDonneesStructurees = async (strapi: Core.Strapi, documentId: string) => {
  const versions: any[] = await strapi.db.query(LIEU).findMany({ where: { documentId }, populate: POPULATE as any });
  const ecrits = new Map<number, unknown>();
  for (const version of versions) {
    const bloc = version.donneesStructurees;
    if (!bloc || bloc.auto === false) continue;
    const jsonLd = genererDonneesStructurees(version, urlDesMedias(strapi), await cheminDeLaPage(strapi, version));
    const empreintes = avecEmpreinte(bloc.empreintes, jsonLd);
    const inchange = memeJson(jsonLd, bloc.jsonLd);
    if (inchange && JSON.stringify(empreintes) === JSON.stringify(bloc.empreintes)) continue;
    await strapi.db.query(BLOC).update({ where: { id: bloc.id }, data: inchange ? { empreintes } : { jsonLd, empreintes } });
    if (!inchange) ecrits.set(version.id, jsonLd);
  }
  return ecrits;
};

const ACTIONS_SUIVIES = ['create', 'update', 'clone', 'publish', 'discardDraft'];

/** À appeler dans register(). */
export const brancherDonneesStructurees = (strapi: Core.Strapi) => {
  strapi.documents.use(async (contexte, suivant) => {
    // URL d'un lieu régénérée ou corrigée dans Webtools : l'adresse de la page change dans le JSON-LD.
    if (contexte.uid === URL_ALIAS && contexte.action === 'update') {
      const alias: any = await suivant();
      try {
        const concernes: any[] = alias?.documentId
          ? await strapi.db.query(LIEU).findMany({ where: { url_alias: { documentId: alias.documentId } }, select: ['documentId'] })
          : [];
        for (const documentId of new Set(concernes.map((l) => l.documentId))) await synchroniserDonneesStructurees(strapi, documentId);
      } catch (erreur) {
        strapi.log.error(`Données structurées non recalculées après le changement d'URL : ${(erreur as Error).message}`);
      }
      return alias;
    }
    if (contexte.uid !== LIEU) return suivant();
    const { action, params } = contexte as unknown as { action: string; params: { documentId?: string; data?: Record<string, any> } };
    const data = params?.data;

    if (data && (action === 'create' || action === 'update')) {
      const avant: any =
        action === 'update' && params.documentId
          ? await strapi.db.query(LIEU).findOne({ where: { documentId: params.documentId, publishedAt: null }, populate: { donneesStructurees: true } })
          : null;
      const envoye = data.donneesStructurees;
      if (envoye === null || (envoye === undefined && !avant?.donneesStructurees)) {
        // Le bloc existe toujours : sans lui, rien ne serait généré.
        data.donneesStructurees = { auto: true };
      } else if (envoye && typeof envoye === 'object') {
        const stocke = avant?.donneesStructurees;
        // Les empreintes ne viennent jamais du formulaire : on garde celles du serveur.
        envoye.empreintes = stocke?.empreintes ?? null;
        // JSON modifié à la main alors que la génération était active : on garde la version saisie.
        const retouche =
          'jsonLd' in envoye &&
          !memeJson(envoye.jsonLd, stocke?.jsonLd) &&
          !(Array.isArray(stocke?.empreintes) && stocke.empreintes.includes(empreinte(envoye.jsonLd)));
        if (stocke && stocke.auto !== false && envoye.auto !== false && retouche) envoye.auto = false;
      }
    }

    const resultat: any = await suivant();
    if (!ACTIONS_SUIVIES.includes(action) || !resultat?.documentId) return resultat;
    try {
      const ecrits = await synchroniserDonneesStructurees(strapi, resultat.documentId);
      // La réponse a été construite avant le calcul : on y reporte le JSON à jour, pour que
      // le formulaire affiche la bonne version (et ne la prenne pas pour une saisie au prochain enregistrement).
      for (const entree of [resultat, ...(Array.isArray(resultat.entries) ? resultat.entries : [])]) {
        if (ecrits.has(entree?.id) && entree.donneesStructurees) entree.donneesStructurees.jsonLd = ecrits.get(entree.id);
      }
    } catch (erreur) {
      strapi.log.error(`Données structurées non calculées pour le lieu ${resultat.documentId} : ${(erreur as Error).message}`);
    }
    return resultat;
  });
};
