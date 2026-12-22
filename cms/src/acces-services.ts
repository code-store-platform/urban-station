import { estNombre, type Position } from './outils';

/**
 * Services extérieurs utilisés pour les accès des lieux, tous gratuits et sans clé :
 *  - géocodage de l'IGN (Géoplateforme) : la position d'une adresse, la commune d'une position ;
 *  - données ouvertes Vélib' Métropole : nom et position officiels des stations ;
 *  - Overpass (OpenStreetMap) : arrêts de bus, parkings et stations autour d'une position.
 *
 * Données OpenStreetMap sous licence ODbL : le site doit afficher
 * « © les contributeurs d'OpenStreetMap ».
 */

const AGENT = 'UrbanStation-CMS/1.0 (recherche des acces autour des lieux)';

/** Coordonnée au millionième de degré (une dizaine de centimètres). */
export const arrondi = (x: number) => Math.round(x * 1e6) / 1e6;

// ---------------------------------------------------------------------------
// Géocodage : IGN (Géoplateforme)

const GEOCODAGE = 'https://data.geopf.fr/geocodage/search';

export const geocoder = async (texte: string): Promise<{ latitude: number; longitude: number } | null> => {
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

export type StationVelibOfficielle = { numero: string; nom: string; latitude: number; longitude: number };

const chargerLesStationsVelib = async (): Promise<StationVelibOfficielle[]> => {
  const reponse = await fetch(VELIB_STATIONS, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(10000) });
  if (!reponse.ok) throw new Error(`données Vélib' : HTTP ${reponse.status}`);
  const brutes = ((await reponse.json()) as { data?: { stations?: any[] } }).data?.stations ?? [];
  const stations = brutes
    .filter((s) => s?.stationCode && estNombre(s.lat) && estNombre(s.lon) && s.name)
    .map((s) => ({ numero: String(s.stationCode), nom: String(s.name).trim(), latitude: arrondi(s.lat), longitude: arrondi(s.lon) }));
  if (stations.length === 0) throw new Error("données Vélib' vides");
  return stations;
};

let velibEnCache: { jusqua: number; stations: Promise<StationVelibOfficielle[]> } | null = null;

/**
 * Liste officielle des stations, gardée une heure en mémoire. Un échec est retenu cinq
 * minutes : un lieu entouré de dix stations n'attend pas dix fois un service en panne.
 */
export const stationsVelibOfficielles = (): Promise<StationVelibOfficielle[]> => {
  if (velibEnCache && Date.now() < velibEnCache.jusqua) return velibEnCache.stations;
  const essai = { jusqua: Date.now() + 3600000, stations: chargerLesStationsVelib() };
  essai.stations.catch(() => {
    essai.jusqua = Date.now() + 300000;
  });
  velibEnCache = essai;
  return essai.stations;
};

export const sansZerosInitiaux = (numero: unknown) => String(numero ?? '').trim().replace(/^0+(?=\d)/, '');

// ---------------------------------------------------------------------------
// Overpass (OpenStreetMap)

/**
 * Serveurs interrogés, dans l'ordre de préférence : le serveur principal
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

export type ElementOsm = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string>; members?: { type: string; ref: number }[] };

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

export const interrogerOverpass = async (requete: string): Promise<ElementOsm[]> => {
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

