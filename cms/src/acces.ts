import type { Core } from '@strapi/strapi';

/**
 * « Comment s'y rendre » : accès autour d'un lieu.
 *
 * - Métro et RER : relation du lieu vers les stations (importées des données
 *   Île-de-France Mobilités, avec leurs lignes, icônes et positions).
 * - Bus, Vélib' et parkings : listes du lieu, pré-remplies par une recherche autour
 *   de l'adresse (OpenStreetMap ; données officielles pour les Vélib'), puis retouchées
 *   à la main si besoin. Un parking absent d'OpenStreetMap (BePark, Zenpark…) s'ajoute
 *   à la même liste, par son nom et son adresse : une nouvelle recherche le garde coché.
 *
 * Ce module calcule, à chaque enregistrement, la position de l'adresse et des
 * parkings saisis à la main (géocodage de l'IGN) et le lien Google Maps de chaque
 * élément ; il expose aussi la recherche et son application à la fiche.
 *
 * Données OpenStreetMap sous licence ODbL : le site doit afficher
 * « © les contributeurs d'OpenStreetMap ».
 */

const LIEU = 'api::lieu.lieu';
const STATION = 'api::station.station';

/** Rayons de recherche, en mètres. */
const RAYONS = { stations: 800, arretsBus: 400, stationsVelib: 400, parkings: 500 };
/** Éléments cochés d'office dans les résultats d'une nouvelle recherche. */
const PRESELECTION = { stationsDansUnRayonDe: 500, stationsVelibLesPlusProches: 3 };

/**
 * Serveurs Overpass (OpenStreetMap), dans l'ordre de préférence : le serveur principal
 * (FOSSGIS, Allemagne), puis deux miroirs publics (Kumi Systems, VK). Ils sont gratuits
 * et sans garantie de disponibilité, et leur temps de réponse varie beaucoup (de 1 à
 * plus de 50 s). On interroge donc le premier, puis le suivant s'il n'a pas répondu
 * au bout de ECHELONNEMENT (ou tout de suite s'il a échoué), et on garde la première
 * réponse valide. Seules les coordonnées du lieu leur sont envoyées.
 * Pour changer la liste, ou pointer vers un serveur dédié : variable d'environnement
 * OVERPASS_URL (adresses séparées par des virgules).
 */
const SERVEURS_OVERPASS = (
  process.env.OVERPASS_URL ||
  'https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter'
)
  .split(',')
  .map((adresse) => adresse.trim())
  .filter(Boolean);
/** Délai au bout duquel on sollicite aussi le serveur suivant (ms). */
const ECHELONNEMENT = 6000;
/** Temps total accordé à une recherche, nouvelles tentatives comprises (ms). */
const DELAI_MAXIMUM = 100000;
/** Pause avant de retenter quand tous les serveurs ont échoué (ms). */
const PAUSES_ENTRE_TENTATIVES = [4000, 12000];

const GEOCODAGE = 'https://data.geopf.fr/geocodage/search';
const AGENT = 'UrbanStation-CMS/1.0 (recherche des acces autour des lieux)';

type Position = { latitude?: number | null; longitude?: number | null };
type Adresse = Position & { rue?: string; complement?: string; codePostal?: string; ville?: string; pays?: string; lienGoogleMaps?: string | null };
type Point = Position & { id?: number; nom?: string; adresse?: string | null; osm?: string | null; lienGoogleMaps?: string | null; [champ: string]: unknown };

// ---------------------------------------------------------------------------
// Liens Google Maps (format « Maps URLs » de Google : sans clé, ouvre le site ou l'application)
//
// Le lien lance une recherche par nom (« Arrêt de bus Square Montholon, Paris »),
// pas par coordonnées : Google ouvre alors la fiche du lieu (nom, horaires,
// itinéraire) au lieu d'une simple épingle. Quand le nom est ambigu, Google affiche
// une courte liste centrée sur le bon endroit. Un lien exact à 100 % demanderait
// l'identifiant Google du lieu (place_id), donc l'API Places, payante.
// Les coordonnées ne servent qu'en dernier recours, pour un point sans nom.

const estNombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

const rechercheGoogleMaps = (texte: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texte)}`;

export const lienGoogleMaps = ({ latitude, longitude }: Position) =>
  estNombre(latitude) && estNombre(longitude) ? `https://www.google.com/maps/search/?api=1&query=${latitude}%2C${longitude}` : null;

const avecVille = (texte: string, ville?: string | null) => (ville?.trim() ? `${texte}, ${ville.trim()}` : texte);

/** Station de métro ou de RER : « Station de métro Poissonnière, Paris », « Gare La Défense, Puteaux ». */
export const lienGoogleMapsStation = (station: Position & { nom?: string | null; ville?: string | null }, typesDeTransport: string[]) => {
  const nom = station.nom?.trim();
  if (!nom) return lienGoogleMaps(station);
  const prefixe = /^gare\b/i.test(nom)
    ? ''
    : typesDeTransport.includes('rer')
      ? 'Gare '
      : typesDeTransport.includes('metro')
        ? 'Station de métro '
        : typesDeTransport.includes('tramway')
          ? 'Arrêt de tramway '
          : '';
  return rechercheGoogleMaps(avecVille(`${prefixe}${nom}`, station.ville));
};

/** Nom fabriqué par la recherche pour un parking sans nom dans OpenStreetMap : inutilisable pour Google. */
const estUnNomDeParkingGenerique = (point: Point) =>
  /^parking( souterrain| à étages| en surface| en toiture)?$/i.test(point.nom?.trim() ?? '') ||
  (Boolean(point.exploitant) && point.nom?.trim() === `Parking ${point.exploitant}`);

type ListeDAcces = 'arretsBus' | 'stationsVelib' | 'parkings';

/** Point d'accès d'un lieu : recherche par nom, dans la ville du lieu. */
const lienGoogleMapsPoint = (point: Point, liste: ListeDAcces, ville: string) => {
  const nom = point.nom?.trim();
  if (!nom) return lienGoogleMaps(point);
  switch (liste) {
    case 'arretsBus':
      return rechercheGoogleMaps(avecVille(`Arrêt de bus ${nom}`, ville));
    case 'stationsVelib':
      // Repli seulement : le lien est normalement calculé d'après les données officielles (completerStationVelib)
      return rechercheGoogleMaps(avecVille(`Vélib' ${nom}`, ville));
    case 'parkings': {
      // Ajouté à la main (sans référence OpenStreetMap) : nom tel qu'il apparaît dans Google Maps, et adresse
      if (!point.osm?.trim()) {
        const adresse = (point.adresse ?? '').trim();
        if (!adresse) return rechercheGoogleMaps(avecVille(nom, ville));
        return rechercheGoogleMaps(/\d{5}/.test(adresse) ? `${nom}, ${adresse}` : avecVille(`${nom}, ${adresse}`, ville));
      }
      if (estUnNomDeParkingGenerique(point)) return lienGoogleMaps(point);
      return rechercheGoogleMaps(avecVille(/parking/i.test(nom) ? nom : `Parking ${nom}`, ville));
    }
  }
};

/** Adresse sur une ligne, sans le complément (étage, bâtiment) qui gênerait la recherche. */
const adresseSurUneLigne = (a: Adresse) =>
  [a.rue, [a.codePostal, a.ville].filter(Boolean).join(' '), a.pays].map((x) => (x ?? '').trim()).filter(Boolean).join(', ');

/**
 * Adresse du lieu : recherche de l'adresse seule. Ajouter le nom du lieu ferait
 * afficher par Google une liste de commerces voisins tant que le lieu n'a pas de
 * fiche Google à ce nom.
 */
const lienGoogleMapsAdresse = (a: Adresse) => {
  const texte = adresseSurUneLigne(a);
  return texte ? rechercheGoogleMaps(texte) : null;
};

// ---------------------------------------------------------------------------
// Géocodage : service national de l'IGN (Géoplateforme), gratuit et sans clé

const geocoder = async (texte: string): Promise<{ latitude: number; longitude: number } | null> => {
  const reponse = await fetch(`${GEOCODAGE}?q=${encodeURIComponent(texte)}&limit=1`, {
    headers: { 'User-Agent': AGENT },
    signal: AbortSignal.timeout(8000),
  });
  if (!reponse.ok) throw new Error(`géocodage : HTTP ${reponse.status}`);
  const [resultat] = ((await reponse.json()) as { features?: any[] }).features ?? [];
  // En dessous de 0,5, l'adresse trouvée a peu de chances d'être la bonne
  if (!resultat || resultat.properties?.score < 0.5) return null;
  const [longitude, latitude] = resultat.geometry.coordinates;
  return { latitude, longitude };
};

/** Géocodages inverses déjà faits (une position ne change pas de commune). */
const communesConnues = new Map<string, { codePostal: string | null; ville: string } | null>();

/**
 * Code postal et commune d'une position (géocodage inverse IGN), ou null : ceux de
 * l'adresse la plus proche, sinon (point loin de toute adresse, comme une gare en
 * plein champ) la commune de la parcelle cadastrale.
 */
export const communeEtCodePostalDe = async ({ latitude, longitude }: Position) => {
  if (!estNombre(latitude) || !estNombre(longitude)) return null;
  const cle = `${latitude},${longitude}`;
  if (communesConnues.has(cle)) return communesConnues.get(cle) ?? null;
  let trouve: { codePostal: string | null; ville: string } | null = null;
  for (const index of ['address', 'parcel']) {
    const reponse = await fetch(`${GEOCODAGE.replace(/search$/, 'reverse')}?lon=${longitude}&lat=${latitude}&index=${index}&limit=1`, {
      headers: { 'User-Agent': AGENT },
      signal: AbortSignal.timeout(8000),
    });
    if (!reponse.ok) throw new Error(`géocodage inverse : HTTP ${reponse.status}`);
    const [resultat] = ((await reponse.json()) as { features?: any[] }).features ?? [];
    const ville = resultat?.properties?.city ?? resultat?.properties?.municipality;
    if (ville) {
      trouve = { codePostal: resultat.properties.postcode ?? null, ville };
      break;
    }
  }
  if (communesConnues.size > 5000) communesConnues.clear();
  communesConnues.set(cle, trouve);
  return trouve;
};

/** Commune d'une position, ou null. */
export const communeDe = async (position: Position) => (await communeEtCodePostalDe(position))?.ville ?? null;

// ---------------------------------------------------------------------------
// Vélib' Métropole : données ouvertes officielles (format GBFS, Licence Ouverte Etalab,
// mention « Source : Vélib' Métropole »). Elles donnent, pour chaque numéro de station,
// le nom et la position exacts qu'utilise aussi Google Maps.

const VELIB_STATIONS = 'https://velib-metropole-opendata.smovengo.cloud/opendata/Velib_Metropole/station_information.json';

type StationVelibOfficielle = { numero: string; nom: string; latitude: number; longitude: number };
let stationsVelibEnCache: { date: number; stations: StationVelibOfficielle[] } | null = null;

/** Liste officielle des stations, gardée une heure en mémoire. */
export const stationsVelibOfficielles = async (): Promise<StationVelibOfficielle[]> => {
  if (stationsVelibEnCache && Date.now() - stationsVelibEnCache.date < 3600000) return stationsVelibEnCache.stations;
  const reponse = await fetch(VELIB_STATIONS, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(10000) });
  if (!reponse.ok) throw new Error(`données Vélib' : HTTP ${reponse.status}`);
  const brutes = ((await reponse.json()) as { data?: { stations?: any[] } }).data?.stations ?? [];
  const stations = brutes
    .filter((s) => s?.stationCode && estNombre(s.lat) && estNombre(s.lon) && s.name)
    .map((s) => ({ numero: String(s.stationCode), nom: String(s.name).trim(), latitude: arrondi(s.lat), longitude: arrondi(s.lon) }));
  if (stations.length === 0) throw new Error("données Vélib' vides");
  stationsVelibEnCache = { date: Date.now(), stations };
  return stations;
};

const sansZerosInitiaux = (numero: unknown) => String(numero ?? '').trim().replace(/^0+(?=\d)/, '');

/** « Vélib 10005 », « Station 10005 », « n° 10005 » : nom provisoire, remplacé par le nom officiel. */
const estUnNomDeVelibProvisoire = (nom?: string | null) => !nom?.trim() || /^(station\s+)?(v[ée]lib['’]?\s*)?(n[°o]\s*)?\d+$/i.test(nom.trim());

const arrondi = (x: number) => Math.round(x * 1e6) / 1e6;

const memePosition = (a: Position = {}, b: Position = {}) => a.latitude === b.latitude && a.longitude === b.longitude;

// ---------------------------------------------------------------------------
// 1. À chaque enregistrement : positions et liens

/** Complète l'adresse du lieu : position (si l'adresse a changé ou n'est pas localisée) et lien. */
const completerAdresse = async (strapi: Core.Strapi, adresse: Adresse, avant: Adresse | undefined) => {
  const texte = adresseSurUneLigne(adresse);
  const sansPosition = !estNombre(adresse.latitude) || !estNombre(adresse.longitude);
  const adresseModifiee = texte !== adresseSurUneLigne(avant ?? {});
  // Une position corrigée à la main en même temps que l'adresse est conservée.
  const positionSaisie = Boolean(avant) && !memePosition(adresse, avant) && !sansPosition;
  if (texte && (sansPosition || (adresseModifiee && !positionSaisie))) {
    try {
      const position = await geocoder(texte);
      if (position) Object.assign(adresse, { latitude: arrondi(position.latitude), longitude: arrondi(position.longitude) });
      else strapi.log.warn(`Adresse non localisée : « ${texte} ». Renseignez la latitude et la longitude à la main.`);
    } catch (erreur) {
      strapi.log.warn(`Géocodage indisponible pour « ${texte} » : ${(erreur as Error).message}`);
    }
  }
  adresse.lienGoogleMaps = lienGoogleMapsAdresse(adresse);
};

/**
 * Station Vélib' : retrouvée dans les données officielles par son numéro (ou à défaut
 * par son nom), elle en reprend le nom officiel et la position. Le lien cherche
 * « Vélib' <nom officiel>, <code postal> <ville> » : Google ouvre alors la fiche exacte
 * de la station (10 stations sur 10 lors des essais), là où le nom seul échoue parfois.
 */
const completerStationVelib = async (strapi: Core.Strapi, point: Point, villeDuLieu: string) => {
  let officielle: StationVelibOfficielle | undefined;
  try {
    const stations = await stationsVelibOfficielles();
    const numero = sansZerosInitiaux(point.numero);
    officielle = numero
      ? stations.find((s) => s.numero === numero)
      : stations.find((s) => normaliser(s.nom) === normaliser(String(point.nom ?? '').replace(/^(station\s+)?v[ée]lib['’]?\s*/i, '')));
    if (!officielle) strapi.log.warn(`Station Vélib' « ${point.numero || point.nom} » introuvable dans les données officielles.`);
  } catch (erreur) {
    strapi.log.warn(`Données Vélib' indisponibles : ${(erreur as Error).message}`);
  }
  if (officielle) {
    point.numero = officielle.numero;
    if (estUnNomDeVelibProvisoire(point.nom)) point.nom = officielle.nom;
    point.latitude = officielle.latitude;
    point.longitude = officielle.longitude;
  }
  const nom = officielle?.nom ?? (estUnNomDeVelibProvisoire(point.nom) ? null : point.nom?.trim());
  if (!nom) {
    point.lienGoogleMaps = lienGoogleMaps(point);
    return;
  }
  let commune = villeDuLieu;
  try {
    const trouvee = await communeEtCodePostalDe(point);
    if (trouvee) commune = [trouvee.codePostal, trouvee.ville].filter(Boolean).join(' ');
  } catch (erreur) {
    strapi.log.warn(`Commune de la station Vélib' « ${nom} » non trouvée : ${(erreur as Error).message}`);
  }
  point.lienGoogleMaps = rechercheGoogleMaps(avecVille(`Vélib' ${nom}`, commune));
};

/** Complète un point d'accès : position des parkings saisis par adresse, puis lien. */
const completerPoint = async (strapi: Core.Strapi, point: Point, avant: Point | undefined, liste: ListeDAcces, ville: string) => {
  if (liste === 'stationsVelib') return completerStationVelib(strapi, point, ville);
  const adresse = (point.adresse ?? '').trim();
  const sansPosition = !estNombre(point.latitude) || !estNombre(point.longitude);
  const adresseModifiee = adresse !== (avant?.adresse ?? '').trim();
  const positionSaisie = Boolean(avant) && !memePosition(point, avant) && !sansPosition;
  if (adresse && (sansPosition || (adresseModifiee && !positionSaisie))) {
    try {
      // Les parkings sont cherchés dans la ville du lieu si l'adresse saisie ne la précise pas
      const position = await geocoder(/\d{5}/.test(adresse) || !ville ? adresse : `${adresse}, ${ville}`);
      if (position) Object.assign(point, { latitude: arrondi(position.latitude), longitude: arrondi(position.longitude) });
    } catch (erreur) {
      strapi.log.warn(`Géocodage indisponible pour « ${adresse} » : ${(erreur as Error).message}`);
    }
  }
  point.lienGoogleMaps = lienGoogleMapsPoint(point, liste, ville);
};

/** Recalcule la ville (si besoin) et le lien Google Maps d'une station, après son enregistrement. */
const completerStation = async (strapi: Core.Strapi, documentId: string) => {
  const station = await strapi.db.query(STATION).findOne({
    where: { documentId },
    populate: { lignes: { select: ['typeTransport'] } },
  });
  if (!station) return;
  let ville: string | null = station.ville ?? null;
  if (!ville?.trim()) {
    try {
      ville = await communeDe(station);
    } catch (erreur) {
      strapi.log.warn(`Ville de la station « ${station.nom} » non trouvée : ${(erreur as Error).message}`);
    }
  }
  const lien = lienGoogleMapsStation({ ...station, ville }, station.lignes.map((l: { typeTransport: string }) => l.typeTransport));
  if (lien !== station.lienGoogleMaps || (ville ?? null) !== (station.ville ?? null)) {
    await strapi.db.query(STATION).update({ where: { id: station.id }, data: { ville, lienGoogleMaps: lien } });
  }
};

const LISTES_D_ACCES: ListeDAcces[] = ['arretsBus', 'stationsVelib', 'parkings'];

/** À appeler dans register(). */
export const calculerPositionsEtLiens = (strapi: Core.Strapi) => {
  strapi.documents.use(async (contexte, suivant) => {
    const { uid, action, params } = contexte as {
      uid: string;
      action: string;
      params: { documentId?: string; data?: Record<string, any> };
    };
    const data = params?.data;
    if (!data || !['create', 'update'].includes(action)) return suivant();

    if (uid === STATION) {
      // Le lien dépend aussi des lignes de la station : il est calculé une fois la station enregistrée.
      delete data.lienGoogleMaps;
      const resultat = await suivant();
      const documentId = (resultat as { documentId?: string } | null)?.documentId ?? params.documentId;
      if (documentId) {
        await completerStation(strapi, documentId).catch((erreur) =>
          strapi.log.error(`Lien Google Maps non calculé pour la station ${documentId} : ${(erreur as Error).message}`)
        );
      }
      return resultat;
    }

    if (uid === LIEU) {
      // Version actuelle (brouillon), pour savoir ce que le contributeur a changé
      const avant: any =
        action === 'update' && params.documentId
          ? await strapi.db.query(LIEU).findOne({
              where: { documentId: params.documentId, publishedAt: null },
              populate: { adresse: true, arretsBus: true, stationsVelib: true, parkings: true },
            })
          : null;
      try {
        if (data.adresse && typeof data.adresse === 'object') await completerAdresse(strapi, data.adresse, avant?.adresse);
        // Les points d'accès sont cherchés dans Google Maps dans la ville du lieu
        const ville = String((data.adresse && typeof data.adresse === 'object' ? data.adresse.ville : avant?.adresse?.ville) ?? '').trim();
        for (const liste of LISTES_D_ACCES) {
          if (!Array.isArray(data[liste])) continue;
          const precedents = new Map<number, Point>((avant?.[liste] ?? []).map((p: Point) => [p.id, p]));
          for (const point of data[liste] as Point[]) {
            if (point && typeof point === 'object') await completerPoint(strapi, point, point.id ? precedents.get(point.id) : undefined, liste, ville);
          }
        }
      } catch (erreur) {
        // Jamais bloquant : le lieu s'enregistre, au pire sans position ni lien.
        strapi.log.error(`Positions et liens non calculés pour le lieu ${params.documentId ?? '(nouveau)'} : ${(erreur as Error).message}`);
      }
    }
    return suivant();
  });
};

// ---------------------------------------------------------------------------
// 2. Recherche autour d'un lieu

const distance = (a: Position, b: Position) => {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad((b.latitude as number) - (a.latitude as number));
  const dLon = rad((b.longitude as number) - (a.longitude as number));
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude as number)) * Math.cos(rad(b.latitude as number)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)));
};

const normaliser = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const parNumero = (a: string, b: string) => a.localeCompare(b, 'fr', { numeric: true });

/** Lignes régulières seulement : les bus touristiques (Open Tour, Big Bus…) sont écartés. */
const estUneLigneReguliere = (tags: Record<string, string>) =>
  !/tour|touris|big ?bus|sightseeing/i.test(`${tags.network ?? ''} ${tags.operator ?? ''} ${tags.name ?? ''}`) &&
  (Boolean(tags['network:wikidata']) || /^N?\d/.test(tags.ref ?? ''));

const TYPES_DE_PARKING: Record<string, string> = {
  underground: 'souterrain',
  'multi-storey': 'à étages',
  surface: 'en surface',
  rooftop: 'en toiture',
};

type ElementOsm = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string>; members?: { type: string; ref: number }[] };

/** Une requête à un serveur Overpass ; échoue si la réponse n'est pas un résultat complet. */
const interrogerUnServeur = async (serveur: string, requete: string, signal: AbortSignal): Promise<ElementOsm[]> => {
  const reponse = await fetch(serveur, {
    method: 'POST',
    headers: { 'User-Agent': AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ data: requete }),
    signal,
  });
  const texte = await reponse.text();
  // Un serveur saturé répond parfois « 200 » avec une page d'erreur au lieu du JSON attendu
  if (!reponse.ok || !texte.trimStart().startsWith('{')) {
    throw new Error(`HTTP ${reponse.status} ${texte.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)}`);
  }
  const resultat = JSON.parse(texte);
  // Requête interrompue côté serveur (délai, mémoire) : résultat partiel, on n'en veut pas
  if (/runtime error/i.test(resultat.remark ?? '')) throw new Error(resultat.remark);
  return resultat.elements ?? [];
};

/** Tous les serveurs, échelonnés : la première réponse valide l'emporte, les autres requêtes sont annulées. */
const premiereReponse = (requete: string, delai: number, erreurs: string[]) =>
  new Promise<ElementOsm[]>((resoudre, rejeter) => {
    const annulation = new AbortController();
    let suivant = 0;
    let enCours = 0;
    let termine = false;
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const lancerLeSuivant = () => {
      clearTimeout(minuterie);
      if (termine) return;
      if (suivant >= SERVEURS_OVERPASS.length) {
        if (enCours === 0) {
          termine = true;
          rejeter(new Error('aucun serveur disponible'));
        }
        return;
      }
      const serveur = SERVEURS_OVERPASS[suivant];
      suivant += 1;
      enCours += 1;
      interrogerUnServeur(serveur, requete, AbortSignal.any([annulation.signal, AbortSignal.timeout(delai)])).then(
        (elements) => {
          if (termine) return;
          termine = true;
          clearTimeout(minuterie);
          annulation.abort();
          resoudre(elements);
        },
        (erreur) => {
          enCours -= 1;
          if (!termine) erreurs.push(`${new URL(serveur).host} : ${(erreur as Error).message}`);
          lancerLeSuivant();
        }
      );
      minuterie = setTimeout(lancerLeSuivant, ECHELONNEMENT);
    };
    lancerLeSuivant();
  });

const interrogerOverpass = async (requete: string): Promise<ElementOsm[]> => {
  const erreurs: string[] = [];
  const debut = Date.now();
  const restant = () => DELAI_MAXIMUM - (Date.now() - debut);
  for (let tentative = 0; tentative <= PAUSES_ENTRE_TENTATIVES.length; tentative += 1) {
    if (tentative > 0) {
      const pause = PAUSES_ENTRE_TENTATIVES[tentative - 1];
      if (restant() < pause + 10000) break;
      await new Promise((fin) => setTimeout(fin, pause));
    }
    try {
      return await premiereReponse(requete, Math.min(60000, restant()), erreurs);
    } catch {
      // Tous les serveurs ont échoué : nouvelle tentative après une pause, si le temps le permet
    }
  }
  throw new Error(`OpenStreetMap ne répond pas (${erreurs.join(' ; ')})`);
};

type Proposition = Record<string, unknown> & { cle: string; distance: number; coche: boolean; dejaPresent?: boolean };

/** Ce qu'on trouve autour d'une position : stations (base Strapi) et accès OpenStreetMap. */
export const chercherAutour = async (strapi: Core.Strapi, centre: { latitude: number; longitude: number }) => {
  const { latitude: lat, longitude: lon } = centre;
  const requete = `[out:json][timeout:50];
(
  node(around:${RAYONS.arretsBus},${lat},${lon})[highway=bus_stop];
  nwr(around:${RAYONS.stationsVelib},${lat},${lon})[amenity=bicycle_rental];
  nwr(around:${RAYONS.parkings},${lat},${lon})[amenity=parking];
)->.pts;
.pts out center tags;
node.pts[highway=bus_stop]->.arrets;
rel(bn.arrets)[route=bus];
out body;`;
  const elements = await interrogerOverpass(requete);
  const position = (e: ElementOsm) => ({ latitude: arrondi(e.lat ?? e.center?.lat ?? 0), longitude: arrondi(e.lon ?? e.center?.lon ?? 0) });
  const relations = elements.filter((e) => e.type === 'relation' && e.tags);
  const points = elements.filter((e) => e.type !== 'relation' && e.tags);
  const avecDistance = <T extends Position>(p: T) => ({ ...p, distance: distance(centre, p) });

  // Arrêts de bus : les deux sens d'un même arrêt (même nom) n'en font qu'un.
  type Arret = { nom: string; lignes: Set<string>; desservi: boolean; osm: string[]; latitude: number; longitude: number; distance: number };
  const arrets = new Map<string, Arret>();
  for (const e of points.filter((p) => p.tags!.highway === 'bus_stop' && p.tags!.name)) {
    const passant = relations.filter((l) => l.members?.some((m) => m.type === 'node' && m.ref === e.id));
    const desservant = passant.filter((l) => estUneLigneReguliere(l.tags!)).map((l) => l.tags!.ref).filter(Boolean);
    // Arrêt desservi uniquement par des bus touristiques : écarté
    if (passant.length > 0 && desservant.length === 0) continue;
    const p = avecDistance(position(e));
    const cle = normaliser(e.tags!.name);
    const existant = arrets.get(cle);
    if (!existant) arrets.set(cle, { nom: e.tags!.name, lignes: new Set(desservant), desservi: passant.length > 0, osm: [`node/${e.id}`], ...p });
    else {
      desservant.forEach((l) => existant.lignes.add(l));
      existant.desservi ||= passant.length > 0;
      existant.osm.push(`node/${e.id}`);
      if (p.distance < existant.distance) Object.assign(existant, p);
    }
  }
  const arretsBus: Proposition[] = [...arrets.values()]
    // Arrêt sans aucune ligne connue dans OpenStreetMap : proposé, mais pas coché
    .map(({ lignes: l, desservi, osm, ...a }) => ({ ...a, lignes: [...l].sort(parNumero).join(', '), osm: osm.join(','), cle: osm[0], coche: desservi }))
    .sort((a, b) => a.distance - b.distance);

  // Stations Vélib' : données officielles (nom et position exacts) ; OpenStreetMap en secours
  let velib: (Record<string, unknown> & { cle: string; distance: number })[];
  try {
    velib = (await stationsVelibOfficielles())
      .map((s) => ({ ...s, distance: distance(centre, s), osm: null, cle: `velib-${s.numero}` }))
      .filter((s) => s.distance <= RAYONS.stationsVelib);
  } catch (erreur) {
    strapi.log.warn(`Données Vélib' indisponibles, repli sur OpenStreetMap : ${(erreur as Error).message}`);
    velib = points
      .filter((p) => p.tags!.amenity === 'bicycle_rental' && /v[ée]lib/i.test(`${p.tags!.network ?? ''} ${p.tags!.operator ?? ''} ${p.tags!.brand ?? ''}`))
      .map((e) => ({ nom: e.tags!.name ?? `Station ${e.tags!.ref ?? ''}`.trim(), numero: e.tags!.ref ?? null, ...avecDistance(position(e)), osm: `${e.type}/${e.id}`, cle: `${e.type}/${e.id}` }));
  }
  const stationsVelib: Proposition[] = velib
    .sort((a, b) => a.distance - b.distance)
    .map((s, rang) => ({ ...s, coche: rang < PRESELECTION.stationsVelibLesPlusProches }));

  const parkings: Proposition[] = [];
  const candidats = points
    .filter((p) => p.tags!.amenity === 'parking' && !['private', 'no'].includes(p.tags!.access ?? ''))
    .map((e) => {
      const t = e.tags!;
      const genre = TYPES_DE_PARKING[t.parking ?? ''];
      return {
        nom: t.name ?? (t.operator ? `Parking ${t.operator}` : `Parking${genre ? ` ${genre}` : ''}`),
        nomme: Boolean(t.name),
        exploitant: t.operator ?? null,
        ...avecDistance(position(e)),
        osm: `${e.type}/${e.id}`,
      };
    })
    .sort((a, b) => a.distance - b.distance);
  // Un même parking saisi deux fois dans OpenStreetMap (même nom, à moins de 150 m) n'en fait qu'un.
  for (const { nomme, ...c } of candidats) {
    const doublon = nomme && parkings.find((p) => p.nomme && normaliser(p.nom as string) === normaliser(c.nom) && distance(p as Position, c) < 150);
    if (doublon) doublon.osm = `${doublon.osm},${c.osm}`;
    else parkings.push({ ...c, nomme, cle: c.osm, coche: true });
  }
  parkings.forEach((p) => delete p.nomme);

  // Stations de métro et RER : base Strapi (positions Île-de-France Mobilités)
  const toutes = await strapi.db.query(STATION).findMany({
    where: { latitude: { $notNull: true }, longitude: { $notNull: true } },
    select: ['documentId', 'nom', 'latitude', 'longitude'],
    populate: { lignes: { select: ['nom', 'numero', 'couleur', 'typeTransport'], populate: { icone: { select: ['url'] } } } },
  });
  const stations: Proposition[] = toutes
    .map((s: any) => avecDistance(s))
    .filter((s: any) => s.distance <= RAYONS.stations)
    .sort((a: any, b: any) => a.distance - b.distance)
    .map((s: any) => ({
      cle: s.documentId,
      documentId: s.documentId,
      nom: s.nom,
      distance: s.distance,
      lignes: s.lignes.map((l: any) => ({ nom: l.nom, numero: l.numero, couleur: l.couleur, icone: l.icone?.url ?? null })),
      coche: s.distance <= PRESELECTION.stationsDansUnRayonDe,
    }));

  return { stations, arretsBus, stationsVelib, parkings };
};

/** Résultats de la recherche, croisés avec ce que la fiche contient déjà (coché d'office). */
export const propositionsPourLeLieu = async (strapi: Core.Strapi, documentId: string) => {
  const lieu: any = await strapi.db.query(LIEU).findOne({
    where: { documentId, publishedAt: null },
    populate: { adresse: true, stations: { select: ['documentId', 'nom', 'latitude', 'longitude'] }, arretsBus: true, stationsVelib: true, parkings: true },
  });
  if (!lieu) return { erreur: 'introuvable' as const };
  const centre = lieu.adresse;
  if (!estNombre(centre?.latitude) || !estNombre(centre?.longitude)) return { erreur: 'sansPosition' as const };

  const resultats = await chercherAutour(strapi, centre);

  // Stations déjà rattachées : cochées, et ajoutées si elles sont hors du rayon
  const dejaStations = new Set(lieu.stations.map((s: any) => s.documentId));
  for (const s of resultats.stations) if (dejaStations.has(s.cle)) Object.assign(s, { coche: true, dejaPresent: true });
  for (const s of lieu.stations) {
    if (!resultats.stations.some((r) => r.cle === s.documentId)) {
      resultats.stations.push({ cle: s.documentId, documentId: s.documentId, nom: s.nom, distance: estNombre(s.latitude) ? distance(centre, s) : 0, lignes: [], coche: true, dejaPresent: true });
    }
  }

  // Accès déjà présents : reconnus par leur numéro (Vélib') ou leur référence OpenStreetMap, sinon par leur nom
  for (const liste of ['arretsBus', 'stationsVelib', 'parkings'] as const) {
    for (const present of lieu[liste] as Point[]) {
      const refs = (present.osm ?? '').split(',').filter(Boolean);
      const numero = liste === 'stationsVelib' ? sansZerosInitiaux(present.numero) : '';
      const trouve = resultats[liste].find(
        (r) =>
          (numero && sansZerosInitiaux(r.numero) === numero) ||
          String(r.osm ?? '').split(',').some((ref) => refs.includes(ref)) ||
          normaliser(r.nom as string) === normaliser(present.nom)
      );
      if (trouve) Object.assign(trouve, { coche: true, dejaPresent: true, existant: present.id });
      else {
        const { id, ...valeurs } = present;
        resultats[liste].push({ ...valeurs, cle: `existant-${id}`, existant: id, distance: estNombre(present.latitude) ? distance(centre, present) : 0, coche: true, dejaPresent: true });
      }
    }
  }
  return { centre: { latitude: centre.latitude, longitude: centre.longitude }, ...resultats };
};

// ---------------------------------------------------------------------------
// 3. Application des choix à la fiche (brouillon)

const CHAMPS: Record<string, string[]> = {
  arretsBus: ['nom', 'lignes', 'latitude', 'longitude', 'osm'],
  stationsVelib: ['nom', 'numero', 'latitude', 'longitude', 'osm'],
  parkings: ['nom', 'exploitant', 'adresse', 'latitude', 'longitude', 'osm'],
};

/** Garde les champs attendus, au bon type ; une ligne déjà présente garde les retouches faites à la main. */
const nettoyer = (liste: string, choisi: any, existants: Map<number, Point>) => {
  const existant = choisi?.existant ? existants.get(Number(choisi.existant)) : undefined;
  const source = existant ?? choisi;
  const point: Record<string, unknown> = {};
  for (const champ of CHAMPS[liste]) {
    const valeur = source?.[champ];
    if (['latitude', 'longitude'].includes(champ)) point[champ] = estNombre(valeur) ? valeur : null;
    else point[champ] = typeof valeur === 'string' ? valeur.slice(0, 255) : null;
  }
  return point.nom ? point : null;
};

export const appliquerAuLieu = async (strapi: Core.Strapi, documentId: string, choix: any) => {
  const lieu: any = await strapi.db.query(LIEU).findOne({
    where: { documentId, publishedAt: null },
    populate: { arretsBus: true, stationsVelib: true, parkings: true },
  });
  if (!lieu) return null;
  const data: Record<string, unknown> = {};
  if (Array.isArray(choix?.stations)) {
    const voulues = choix.stations.filter((id: unknown) => typeof id === 'string');
    const existantes = await strapi.db.query(STATION).findMany({ where: { documentId: { $in: voulues } }, select: ['documentId'] });
    const connues = new Set(existantes.map((s: any) => s.documentId));
    data.stations = voulues.filter((id: string) => connues.has(id));
  }
  for (const liste of Object.keys(CHAMPS)) {
    if (!Array.isArray(choix?.[liste])) continue;
    const existants = new Map<number, Point>((lieu[liste] as Point[]).map((p) => [p.id as number, p]));
    data[liste] = choix[liste].map((c: unknown) => nettoyer(liste, c, existants)).filter(Boolean);
  }
  // Passe par le service des documents : positions et liens sont recalculés au passage.
  await strapi.documents(LIEU).update({ documentId, data } as any);
  return data;
};

// ---------------------------------------------------------------------------
// 4. Routes de l'administration

/** À appeler dans register(). */
export const exposerLaRechercheDesAcces = (strapi: Core.Strapi) => {
  const autorise = (ctx: any) => !ctx.state.userAbility?.cannot('plugin::content-manager.explorer.update', LIEU);
  strapi.server.routes({
    type: 'admin', // réservées aux utilisateurs connectés à l'administration
    prefix: '/urban-station',
    routes: [
      {
        method: 'POST',
        path: '/acces/rechercher',
        handler: async (ctx: any) => {
          const { documentId } = ctx.request.body ?? {};
          if (typeof documentId !== 'string') return ctx.badRequest('Lieu manquant.');
          if (!autorise(ctx)) return ctx.forbidden();
          try {
            const resultat = await propositionsPourLeLieu(strapi, documentId);
            if ('erreur' in resultat && resultat.erreur === 'introuvable') return ctx.notFound('Lieu introuvable.');
            if ('erreur' in resultat && resultat.erreur === 'sansPosition') {
              return ctx.badRequest("L'adresse du lieu n'est pas localisée : vérifiez-la, enregistrez, puis relancez la recherche.");
            }
            ctx.body = resultat;
          } catch (erreur) {
            strapi.log.warn(`Recherche des accès : ${(erreur as Error).message}`);
            ctx.status = 503;
            ctx.body = { error: { message: 'OpenStreetMap ne répond pas pour le moment. Réessayez dans quelques minutes.' } };
          }
        },
        config: { policies: [] },
      },
      {
        method: 'POST',
        path: '/acces/appliquer',
        handler: async (ctx: any) => {
          const { documentId, choix } = ctx.request.body ?? {};
          if (typeof documentId !== 'string' || typeof choix !== 'object') return ctx.badRequest('Choix manquants.');
          if (!autorise(ctx)) return ctx.forbidden();
          const data = await appliquerAuLieu(strapi, documentId, choix);
          if (!data) return ctx.notFound('Lieu introuvable.');
          ctx.body = { ok: true };
        },
        config: { policies: [] },
      },
    ],
  } as any);
};

// ---------------------------------------------------------------------------
// 5. Mise en page dans l'administration (posée une seule fois par version)

// 2 : liens Google Maps par nom, ville des stations
// 3 : coordonnées et références OpenStreetMap retirées des formulaires d'accès (calculées, toujours enregistrées)
// 4 : une seule liste de parkings (les « autres parkings » saisis à la main y sont ajoutés)
const VERSION_DES_VUES = 4;

const AIDES_DU_LIEU: Record<string, string> = {
  adresse: "La position et le lien Google Maps sont calculés à l'enregistrement d'après l'adresse.",
  stations: 'Stations de métro et RER proches, affichées avec les pictogrammes de leurs lignes.',
  arretsBus: 'Rempli par « Rechercher autour du lieu » (colonne de droite). Chaque ligne reste modifiable.',
  stationsVelib: "Rempli par « Rechercher autour du lieu » (colonne de droite). Pour en ajouter une à la main, le numéro de la station suffit : nom, position et lien sont repris des données officielles Vélib' à l'enregistrement.",
  parkings:
    "Remplie par « Rechercher autour du lieu ». Pour un parking absent de la recherche (BePark, Zenpark…), ajoutez une entrée : le nom tel qu'il apparaît dans Google Maps et l'adresse suffisent. Une nouvelle recherche le garde.",
};

const VUES_DES_COMPOSANTS: Record<string, { disposition: { name: string; size: number }[][]; lectureSeule: string[]; aides: Record<string, string> }> = {
  'commun.adresse': {
    disposition: [
      [{ name: 'rue', size: 8 }, { name: 'complement', size: 4 }],
      [{ name: 'codePostal', size: 4 }, { name: 'ville', size: 4 }, { name: 'pays', size: 4 }],
      [{ name: 'latitude', size: 4 }, { name: 'longitude', size: 4 }],
      [{ name: 'lienGoogleMaps', size: 12 }],
    ],
    lectureSeule: ['lienGoogleMaps'],
    aides: {
      latitude: "Calculée d'après l'adresse. Sert à la carte du site, à la recherche des accès et aux données structurées. À corriger seulement si le point tombe à côté.",
      lienGoogleMaps: "Calculé d'après l'adresse.",
    },
  },
  'acces.arret-bus': {
    disposition: [
      [{ name: 'nom', size: 6 }, { name: 'lignes', size: 6 }],
      [{ name: 'lienGoogleMaps', size: 12 }],
    ],
    lectureSeule: ['lienGoogleMaps', 'osm'],
    aides: { lignes: 'Numéros séparés par des virgules, par exemple : 26, 32, 43.', lienGoogleMaps: "Calculé à l'enregistrement : recherche du nom dans Google Maps, dans la ville du lieu." },
  },
  'acces.station-velib': {
    disposition: [
      [{ name: 'numero', size: 4 }, { name: 'nom', size: 8 }],
      [{ name: 'lienGoogleMaps', size: 12 }],
    ],
    lectureSeule: ['lienGoogleMaps', 'osm'],
    aides: {
      numero: 'Numéro de la station, par exemple 10005 : il suffit.',
      nom: "Laissé vide (ou « Vélib 10005 »), il est remplacé par le nom officiel à l'enregistrement.",
      lienGoogleMaps: "Calculé à l'enregistrement d'après les données officielles Vélib' : nom exact, code postal et ville.",
    },
  },
  'acces.parking': {
    disposition: [
      [{ name: 'nom', size: 6 }, { name: 'exploitant', size: 6 }],
      [{ name: 'adresse', size: 12 }],
      [{ name: 'lienGoogleMaps', size: 12 }],
    ],
    lectureSeule: ['lienGoogleMaps', 'osm'],
    aides: {
      adresse: "Indispensable pour un parking ajouté à la main : sa position et son lien en sont tirés à l'enregistrement.",
      lienGoogleMaps: "Calculé à l'enregistrement : recherche du nom dans Google Maps, dans la ville du lieu.",
    },
  },
};

/** À appeler dans bootstrap(). */
export const installerVuesAcces = async (strapi: Core.Strapi) => {
  const reglages = strapi.store({ type: 'core', name: 'urban-station' });
  if ((await reglages.get({ key: 'vues-acces' })) === VERSION_DES_VUES) return;
  const cm = strapi.plugin('content-manager');

  // Composants : disposition, champs calculés en lecture seule, aides
  const composants = cm.service('components');
  for (const [uid, vue] of Object.entries(VUES_DES_COMPOSANTS)) {
    const composant = composants.findComponent(uid);
    if (!composant) continue;
    const { settings, metadatas, layouts } = await composants.findConfiguration(composant);
    for (const champ of vue.lectureSeule) if (metadatas[champ]?.edit) metadatas[champ].edit.editable = false;
    for (const [champ, aide] of Object.entries(vue.aides)) if (metadatas[champ]?.edit) metadatas[champ].edit.description = aide;
    await composants.updateConfiguration(composant, { settings, metadatas, layouts: { ...layouts, edit: vue.disposition } });
  }

  // Lieu : les listes d'accès juste après les stations, le reste de la fiche inchangé
  const types = cm.service('content-types');
  const lieu = types.findContentType(LIEU);
  const config = await types.findConfiguration(lieu);
  const nouveaux = ['arretsBus', 'stationsVelib', 'parkings'];
  const lignes = config.layouts.edit
    .map((ligne: { name: string }[]) => ligne.filter((c) => !nouveaux.includes(c.name)))
    .filter((ligne: unknown[]) => ligne.length > 0);
  const rang = lignes.findIndex((ligne: { name: string }[]) => ligne.some((c) => c.name === 'stations'));
  const blocs = nouveaux.map((name) => [{ name, size: 12 }]);
  // Les stations passent sur toute la largeur, en tête du bloc « Comment s'y rendre »
  if (rang >= 0) {
    const autres = lignes[rang].filter((c: { name: string }) => c.name !== 'stations');
    const suivante: { name: string; size: number }[] | undefined = lignes[rang + 1];
    const largeur = (ligne: { size: number }[]) => ligne.reduce((total, c) => total + c.size, 0);
    // Ce qui partageait la ligne des stations (les services) rejoint la ligne suivante s'il y a la place
    if (autres.length && suivante && largeur(autres) + largeur(suivante) <= 12) {
      lignes.splice(rang, 2, [{ name: 'stations', size: 12 }], ...blocs, [...autres, ...suivante]);
    } else lignes.splice(rang, 1, [{ name: 'stations', size: 12 }], ...blocs, ...(autres.length ? [autres] : []));
  } else lignes.push(...blocs);
  for (const [champ, aide] of Object.entries(AIDES_DU_LIEU)) if (config.metadatas[champ]?.edit) config.metadatas[champ].edit.description = aide;
  await types.updateConfiguration(lieu, { settings: config.settings, metadatas: config.metadatas, layouts: { ...config.layouts, edit: lignes } });

  // Station : lien Google Maps en lecture seule, ville expliquée
  const station = types.findContentType(STATION);
  const configStation = await types.findConfiguration(station);
  const meta = configStation.metadatas;
  if (meta.lienGoogleMaps?.edit) {
    meta.lienGoogleMaps.edit.editable = false;
    meta.lienGoogleMaps.edit.description = "Calculé à l'enregistrement d'après le nom, les lignes et la ville de la station.";
  }
  if (meta.ville?.edit) meta.ville.edit.description = "Commune, trouvée d'après la position. Sert au lien Google Maps.";
  await types.updateConfiguration(station, { settings: configStation.settings, metadatas: meta, layouts: configStation.layouts });

  await reglages.set({ key: 'vues-acces', value: VERSION_DES_VUES });
  strapi.log.info("Mise en page « Comment s'y rendre » installée (lieu, adresse, accès, stations).");
};
