import type { Core } from '@strapi/strapi';
import type { ListeDAcces, Point } from './acces';
import { arrondi, interrogerOverpass, sansZerosInitiaux, stationsVelibOfficielles, type ElementOsm } from './acces-services';
import { distanceEnMetres, estLocalise, estNombre, LIEU, normaliser, peutModifier, STATION, type Position } from './outils';

/**
 * « Comment s'y rendre » : le bouton « Rechercher autour du lieu » de la fiche.
 *
 *  1. cherche autour de l'adresse les stations de métro et RER (base Strapi), les arrêts
 *     de bus et les parkings (OpenStreetMap) et les stations Vélib' (données officielles) ;
 *  2. croise les résultats avec ce que la fiche contient déjà ;
 *  3. applique à la fiche (brouillon) ce que le contributeur a coché.
 *
 * La fenêtre de choix est dans src/admin/acces.
 */

/** Rayons de recherche, en mètres. */
const RAYONS = { stations: 800, arretsBus: 400, stationsVelib: 400, parkings: 500 };
/** Éléments cochés d'office dans les résultats d'une nouvelle recherche. */
const PRESELECTION = { stationsDansUnRayonDe: 500, stationsVelibLesPlusProches: 3 };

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

const parNumero = (a: string, b: string) => a.localeCompare(b, 'fr', { numeric: true });

type Proposition = Record<string, unknown> & { cle: string; distance: number; coche: boolean; dejaPresent?: boolean };

/** Ce qu'on trouve autour d'une position : stations (base Strapi) et accès OpenStreetMap. */
const chercherAutour = async (strapi: Core.Strapi, centre: { latitude: number; longitude: number }) => {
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
  const avecDistance = <T extends Position>(p: T) => ({ ...p, distance: distanceEnMetres(centre, p) });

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
      .map((s) => ({ ...s, distance: distanceEnMetres(centre, s), osm: null, cle: `velib-${s.numero}` }))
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
    const doublon = nomme && parkings.find((p) => p.nomme && normaliser(p.nom as string) === normaliser(c.nom) && distanceEnMetres(p as Position, c) < 150);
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
const propositionsPourLeLieu = async (strapi: Core.Strapi, documentId: string) => {
  const lieu: any = await strapi.db.query(LIEU).findOne({
    where: { documentId, publishedAt: null },
    populate: { adresse: true, stations: { select: ['documentId', 'nom', 'latitude', 'longitude'] }, arretsBus: true, stationsVelib: true, parkings: true },
  });
  if (!lieu) return { erreur: 'introuvable' as const };
  const centre = lieu.adresse;
  if (!estLocalise(centre)) return { erreur: 'sansPosition' as const };

  const resultats = await chercherAutour(strapi, centre);

  // Stations déjà rattachées : cochées, et ajoutées si elles sont hors du rayon
  const dejaStations = new Set(lieu.stations.map((s: any) => s.documentId));
  for (const s of resultats.stations) if (dejaStations.has(s.cle)) Object.assign(s, { coche: true, dejaPresent: true });
  for (const s of lieu.stations) {
    if (!resultats.stations.some((r) => r.cle === s.documentId)) {
      resultats.stations.push({ cle: s.documentId, documentId: s.documentId, nom: s.nom, distance: estNombre(s.latitude) ? distanceEnMetres(centre, s) : 0, lignes: [], coche: true, dejaPresent: true });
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
        resultats[liste].push({ ...valeurs, cle: `existant-${id}`, existant: id, distance: estNombre(present.latitude) ? distanceEnMetres(centre, present) : 0, coche: true, dejaPresent: true });
      }
    }
  }
  return { centre: { latitude: centre.latitude, longitude: centre.longitude }, ...resultats };
};

// ---------------------------------------------------------------------------
// Application des choix à la fiche (brouillon)

const CHAMPS: Record<ListeDAcces, string[]> = {
  arretsBus: ['nom', 'lignes', 'latitude', 'longitude', 'osm'],
  stationsVelib: ['nom', 'numero', 'latitude', 'longitude', 'osm'],
  parkings: ['nom', 'exploitant', 'adresse', 'latitude', 'longitude', 'osm'],
};

/** Garde les champs attendus, au bon type ; une ligne déjà présente garde les retouches faites à la main. */
const nettoyer = (liste: ListeDAcces, choisi: any, existants: Map<number, Point>) => {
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

const appliquerAuLieu = async (strapi: Core.Strapi, documentId: string, choix: any) => {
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
  for (const liste of Object.keys(CHAMPS) as ListeDAcces[]) {
    if (!Array.isArray(choix?.[liste])) continue;
    const existants = new Map<number, Point>((lieu[liste] as Point[]).map((p) => [p.id as number, p]));
    data[liste] = choix[liste].map((c: unknown) => nettoyer(liste, c, existants)).filter(Boolean);
  }
  // Passe par le service des documents : positions et liens sont recalculés au passage.
  await strapi.documents(LIEU).update({ documentId, data } as any);
  return data;
};

// ---------------------------------------------------------------------------
// Routes de l'administration

/** À appeler dans register(). */
export const exposerLaRechercheDesAcces = (strapi: Core.Strapi) => {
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
          if (!(await peutModifier(strapi, ctx, LIEU, documentId))) return ctx.forbidden();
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
          if (!(await peutModifier(strapi, ctx, LIEU, documentId))) return ctx.forbidden();
          const data = await appliquerAuLieu(strapi, documentId, choix);
          if (!data) return ctx.notFound('Lieu introuvable.');
          ctx.body = { ok: true };
        },
        config: { policies: [] },
      },
    ],
  } as any);
};
