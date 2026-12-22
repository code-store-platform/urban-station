import type { Core } from '@strapi/strapi';
import { arrondi, communeDe, communeEtCodePostalDe, geocoder, sansZerosInitiaux, stationsVelibOfficielles, type StationVelibOfficielle } from './acces-services';
import { estLocalise, LIEU, normaliser, STATION, type Operation, type Position } from './outils';
import { ligne, poserLesVues, type Vue } from './vues';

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
 * élément. La recherche est dans acces-recherche.ts, les appels aux services
 * extérieurs dans acces-services.ts.
 */

type Adresse = Position & { rue?: string; complement?: string; codePostal?: string; ville?: string; pays?: string; lienGoogleMaps?: string | null };
export type Point = Position & { id?: number; nom?: string; adresse?: string | null; osm?: string | null; lienGoogleMaps?: string | null; [champ: string]: unknown };

// ---------------------------------------------------------------------------
// Liens Google Maps (format « Maps URLs » de Google : sans clé, ouvre le site ou l'application)
//
// Le lien lance une recherche par nom (« Arrêt de bus Square Montholon, Paris »),
// pas par coordonnées : Google ouvre alors la fiche du lieu (nom, horaires,
// itinéraire) au lieu d'une simple épingle. Quand le nom est ambigu, Google affiche
// une courte liste centrée sur le bon endroit. Un lien exact à 100 % demanderait
// l'identifiant Google du lieu (place_id), donc l'API Places, payante.
// Les coordonnées ne servent qu'en dernier recours, pour un point sans nom.

const rechercheGoogleMaps = (texte: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texte)}`;

const lienGoogleMaps = (position: Position) => (estLocalise(position) ? rechercheGoogleMaps(`${position.latitude},${position.longitude}`) : null);

const avecVille = (texte: string, ville?: string | null) => (ville?.trim() ? `${texte}, ${ville.trim()}` : texte);

/** Station de métro ou de RER : « Station de métro Poissonnière, Paris », « Gare La Défense, Puteaux ». */
const lienGoogleMapsStation = (station: Position & { nom?: string | null; ville?: string | null }, typesDeTransport: string[]) => {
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

const LISTES_D_ACCES = ['arretsBus', 'stationsVelib', 'parkings'] as const;
export type ListeDAcces = (typeof LISTES_D_ACCES)[number];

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

/** « Vélib 10005 », « Station 10005 », « n° 10005 » : nom provisoire, remplacé par le nom officiel. */
const estUnNomDeVelibProvisoire = (nom?: string | null) => !nom?.trim() || /^(station\s+)?(v[ée]lib['’]?\s*)?(n[°o]\s*)?\d+$/i.test(nom.trim());

const memePosition = (a: Position = {}, b: Position = {}) => a.latitude === b.latitude && a.longitude === b.longitude;

// ---------------------------------------------------------------------------
// À chaque enregistrement : positions et liens

/** Complète l'adresse du lieu : position (si l'adresse a changé ou n'est pas localisée) et lien. */
const completerAdresse = async (strapi: Core.Strapi, adresse: Adresse, avant: Adresse | undefined) => {
  const texte = adresseSurUneLigne(adresse);
  const sansPosition = !estLocalise(adresse);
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
 * Une station déjà complète et inchangée est laissée telle quelle, sans appel extérieur.
 */
const completerStationVelib = async (strapi: Core.Strapi, point: Point, avant: Point | undefined, villeDuLieu: string) => {
  const inchangee = avant && ['numero', 'nom', 'latitude', 'longitude'].every((champ) => point[champ] === undefined || point[champ] === avant[champ]);
  if (inchangee && avant.lienGoogleMaps && avant.numero && estLocalise(avant) && !estUnNomDeVelibProvisoire(avant.nom)) {
    point.lienGoogleMaps = avant.lienGoogleMaps;
    return;
  }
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
  if (liste === 'stationsVelib') return completerStationVelib(strapi, point, avant, ville);
  const adresse = (point.adresse ?? '').trim();
  const sansPosition = !estLocalise(point);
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

/** À appeler dans register(). */
export const calculerPositionsEtLiens = (strapi: Core.Strapi) => {
  strapi.documents.use(async (contexte, suivant) => {
    const { uid, action, params } = contexte as Operation;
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
// Mise en page dans l'administration (celle de la fiche du lieu est dans catalogue.ts)

// 2 : liens Google Maps par nom, ville des stations
// 3 : coordonnées et références OpenStreetMap retirées des formulaires d'accès (calculées, toujours enregistrées)
// 4 : une seule liste de parkings (les « autres parkings » saisis à la main y sont ajoutés)
const VERSION_DES_VUES = 4;

/** Calculées ou reprises d'OpenStreetMap : toujours enregistrées, jamais affichées. */
const HORS_FICHE = ['latitude', 'longitude', 'osm'];
const LECTURE_SEULE = ['lienGoogleMaps', 'osm'];
const AIDE_DU_LIEN = "Calculé à l'enregistrement : recherche du nom dans Google Maps, dans la ville du lieu.";

const VUES: Record<string, Vue> = {
  'commun.adresse': {
    fiche: [
      ligne(['rue', 8], ['complement', 4]),
      ligne(['codePostal', 4], ['ville', 4], ['pays', 4]),
      ligne(['latitude', 4], ['longitude', 4]),
      ligne(['lienGoogleMaps', 12]),
    ],
    lectureSeule: ['lienGoogleMaps'],
    aides: {
      latitude: "Calculée d'après l'adresse. Sert à la carte du site, à la recherche des accès et aux données structurées. À corriger seulement si le point tombe à côté.",
      lienGoogleMaps: "Calculé d'après l'adresse.",
    },
  },
  'acces.arret-bus': {
    fiche: [ligne(['nom', 6], ['lignes', 6]), ligne(['lienGoogleMaps', 12])],
    horsFiche: HORS_FICHE,
    lectureSeule: LECTURE_SEULE,
    aides: { lignes: 'Numéros séparés par des virgules, par exemple : 26, 32, 43.', lienGoogleMaps: AIDE_DU_LIEN },
  },
  'acces.station-velib': {
    fiche: [ligne(['numero', 4], ['nom', 8]), ligne(['lienGoogleMaps', 12])],
    horsFiche: HORS_FICHE,
    lectureSeule: LECTURE_SEULE,
    aides: {
      numero: 'Numéro de la station, par exemple 10005 : il suffit.',
      nom: "Laissé vide (ou « Vélib 10005 »), il est remplacé par le nom officiel à l'enregistrement.",
      lienGoogleMaps: "Calculé à l'enregistrement d'après les données officielles Vélib' : nom exact, code postal et ville.",
    },
  },
  'acces.parking': {
    fiche: [ligne(['nom', 6], ['exploitant', 6]), ligne(['adresse', 12]), ligne(['lienGoogleMaps', 12])],
    horsFiche: HORS_FICHE,
    lectureSeule: LECTURE_SEULE,
    aides: {
      adresse: "Indispensable pour un parking ajouté à la main : sa position et son lien en sont tirés à l'enregistrement.",
      lienGoogleMaps: AIDE_DU_LIEN,
    },
  },
  [STATION]: {
    lectureSeule: ['lienGoogleMaps'],
    aides: {
      lienGoogleMaps: "Calculé à l'enregistrement d'après le nom, les lignes et la ville de la station.",
      ville: "Commune, trouvée d'après la position. Sert au lien Google Maps.",
    },
  },
};

/** À appeler dans bootstrap(). */
export const installerVuesAcces = (strapi: Core.Strapi) =>
  poserLesVues(strapi, { cle: 'vues-acces', version: VERSION_DES_VUES, vues: VUES, titre: 'adresses, accès et stations' });
