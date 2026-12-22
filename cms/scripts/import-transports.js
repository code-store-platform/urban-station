'use strict';

/**
 * Importe les lignes de métro et de RER, leurs icônes et toutes leurs stations
 * dans Strapi, à partir de data/transports.json (open data Île-de-France Mobilités).
 *
 * Usage, depuis le dossier cms :   node scripts/import-transports.js
 *
 * Le script est rejouable sans risque : il crée ce qui manque et ne modifie ni
 * ne supprime ce qui existe déjà (une couleur ou un nom retouché dans l'admin est
 * conservé). Sur une station existante, il ajoute seulement les lignes manquantes,
 * et sa position et sa ville si elle n'en a pas encore.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

const LIGNE = 'api::ligne-metro.ligne-metro';
const STATION = 'api::station.station';
const DOSSIER_ICONES = 'Lignes de transport';

const dataDir = path.join(__dirname, '..', 'data');
const { lignes, stations } = JSON.parse(fs.readFileSync(path.join(dataDir, 'transports.json'), 'utf8'));

/** Retrouve ou crée le dossier de la médiathèque qui range les icônes. */
async function dossierIcones(strapi) {
  const existant = await strapi.db.query('plugin::upload.folder').findOne({ where: { name: DOSSIER_ICONES, parent: null } });
  return existant ?? strapi.plugin('upload').service('folder').create({ name: DOSSIER_ICONES, parent: null });
}

/** Envoie une icône SVG dans la médiathèque et renvoie le fichier créé. */
async function importerIcone(strapi, ligne, dossier) {
  const source = path.join(dataDir, 'icones-lignes', ligne.icone);
  // Copie de travail : le fichier versionné dans data/ n'est jamais touché par l'import.
  const copie = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'icone-ligne-')), ligne.icone);
  fs.copyFileSync(source, copie);
  try {
    const [fichier] = await strapi.plugin('upload').service('upload').upload({
      data: { fileInfo: { name: ligne.icone, alternativeText: ligne.nom, caption: '', folder: dossier.id } },
      files: { filepath: copie, originalFilename: ligne.icone, mimetype: 'image/svg+xml', size: fs.statSync(copie).size },
    });
    return fichier;
  } finally {
    fs.rmSync(path.dirname(copie), { recursive: true, force: true });
  }
}

async function main() {
  const strapi = await createStrapi(await compileStrapi()).load();
  const bilan = { lignesCreees: 0, iconesAjoutees: 0, stationsCreees: 0, stationsCompletees: 0 };

  try {
    // --- Lignes et icônes
    const dossier = await dossierIcones(strapi);
    const idLigne = new Map(); // nom de ligne -> documentId
    for (const ligne of lignes) {
      let doc = await strapi.documents(LIGNE).findFirst({ filters: { nom: ligne.nom }, populate: ['icone'] });
      if (!doc) {
        const { nom, numero, typeTransport, couleur } = ligne;
        doc = await strapi.documents(LIGNE).create({ data: { nom, numero, typeTransport, couleur } });
        bilan.lignesCreees += 1;
      }
      if (!doc.icone) {
        const fichier = await importerIcone(strapi, ligne, dossier);
        await strapi.documents(LIGNE).update({ documentId: doc.documentId, data: { icone: fichier.id } });
        bilan.iconesAjoutees += 1;
      }
      idLigne.set(ligne.nom, doc.documentId);
    }

    // --- Stations
    const existantes = new Map();
    for (const s of await strapi.documents(STATION).findMany({ populate: ['lignes'], limit: 100000 })) {
      existantes.set(s.slug, s);
    }
    for (const station of stations) {
      const voulues = station.lignes.map((nom) => idLigne.get(nom));
      const existante = existantes.get(station.slug);
      if (!existante) {
        const { nom, slug, latitude, longitude, ville } = station;
        await strapi.documents(STATION).create({ data: { nom, slug, latitude, longitude, ville, lignes: voulues } });
        bilan.stationsCreees += 1;
        continue;
      }
      const deja = new Set(existante.lignes.map((l) => l.documentId));
      const manquantes = voulues.filter((id) => !deja.has(id));
      const sansPosition = existante.latitude == null || existante.longitude == null;
      const complement = {
        ...(manquantes.length ? { lignes: { connect: manquantes } } : {}),
        // La position n'est posée que si la station n'en a pas : une correction faite dans l'admin est conservée.
        ...(sansPosition && station.latitude != null ? { latitude: station.latitude, longitude: station.longitude } : {}),
        ...(!existante.ville && station.ville ? { ville: station.ville } : {}),
      };
      if (Object.keys(complement).length) {
        await strapi.documents(STATION).update({ documentId: existante.documentId, data: complement });
        bilan.stationsCompletees += 1;
      }
    }

    const total = {
      lignes: await strapi.documents(LIGNE).count({}),
      stations: await strapi.documents(STATION).count({}),
    };
    console.log(`Import terminé : ${JSON.stringify(bilan)}`);
    console.log(`En base : ${total.lignes} lignes, ${total.stations} stations.`);
  } finally {
    await strapi.destroy();
  }
}

main().then(
  () => process.exit(0),
  (erreur) => {
    console.error('Import interrompu :', erreur);
    process.exit(1);
  }
);
