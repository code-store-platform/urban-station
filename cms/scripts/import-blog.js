'use strict';

/**
 * Migration du blog urbanstation.fr — étape 2 : import dans Strapi.
 *
 * Lit data/blog/articles.json (produit par scripts/blog-extraire.js), le complète
 * avec data/blog/redaction.json (rubrique, chapô, SEO, GEO, textes alternatifs) et crée :
 *   - les images dans la médiathèque, dossier « Blog », avec leur texte alternatif ;
 *   - les articles, publiés, avec leur corps en blocs (texte structuré et images à
 *     leur place), leurs rubriques, leurs blocs SEO et GEO ;
 *   - data/blog/correspondance-urls.csv : ancienne URL → nouvelle URL, pour les redirections.
 *
 * L'URL de chaque article est générée par Webtools à la création (voir src/urls.ts).
 *
 * Usage, depuis le dossier cms :
 *   npm run blog:importer                 crée les articles absents, ne touche pas aux autres
 *   npm run blog:importer -- --remplacer  supprime puis recrée les articles déjà importés
 *
 * Sans --remplacer le script est rejouable sans risque : un article déjà présent (même
 * slug) est laissé tel quel, avec les retouches faites entre-temps dans l'administration.
 */

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

const ARTICLE = 'api::article.article';
const RUBRIQUE = 'api::rubrique.rubrique';
const DOSSIER_MEDIAS = 'Blog';
const TYPES_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

const dossier = path.join(__dirname, '..', 'data', 'blog');
const articles = JSON.parse(fs.readFileSync(path.join(dossier, 'articles.json'), 'utf8'));
const redaction = JSON.parse(fs.readFileSync(path.join(dossier, 'redaction.json'), 'utf8'));
const remplacer = process.argv.includes('--remplacer');

/** Slug de l'article : celui de l'ancien site, débarrassé de ses tirets en trop. */
const slugDe = (article) => article.ancienSlug.replace(/-{2,}/g, '-').replace(/^-|-$/g, '');
const empreinte = (fichier) => crypto.createHash('sha1').update(fs.readFileSync(path.join(dossier, 'medias', fichier))).digest('hex');

/** Retrouve ou crée le dossier de la médiathèque qui range les images du blog. */
async function dossierMedias(strapi) {
  const existant = await strapi.db.query('plugin::upload.folder').findOne({ where: { name: DOSSIER_MEDIAS, parent: null } });
  return existant ?? strapi.plugin('upload').service('folder').create({ name: DOSSIER_MEDIAS, parent: null });
}

/**
 * Envoie une image dans la médiathèque (une seule fois, même si plusieurs articles
 * l'utilisent ou si le script est relancé) et renvoie l'identifiant du fichier.
 */
function creerMediatheque(strapi, cible) {
  const parEmpreinte = new Map();
  return async function envoyer(fichier, nom) {
    const cle = empreinte(fichier);
    if (parEmpreinte.has(cle)) return parEmpreinte.get(cle);

    const nomComplet = `${nom}${path.extname(fichier).toLowerCase()}`;
    const alternativeText = redaction.images[fichier];
    if (!alternativeText) throw new Error(`Texte alternatif manquant pour ${fichier} (data/blog/redaction.json)`);
    let media = await strapi.db.query('plugin::upload.file').findOne({ where: { name: nomComplet, folder: cible.id } });
    if (media && remplacer && media.alternativeText !== alternativeText) {
      await strapi.db.query('plugin::upload.file').update({ where: { id: media.id }, data: { alternativeText } });
    }
    if (!media) {
      // Copie de travail : le fichier conservé dans data/ n'est jamais touché par l'import.
      const copie = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'blog-')), nomComplet);
      fs.copyFileSync(path.join(dossier, 'medias', fichier), copie);
      try {
        [media] = await strapi.plugin('upload').service('upload').upload({
          data: { fileInfo: { name: nomComplet, alternativeText, caption: '', folder: cible.id } },
          files: { filepath: copie, originalFilename: nomComplet, mimetype: TYPES_MIME[path.extname(fichier).toLowerCase()], size: fs.statSync(copie).size },
        });
      } finally {
        fs.rmSync(path.dirname(copie), { recursive: true, force: true });
      }
    }
    parEmpreinte.set(cle, media.id);
    return media.id;
  };
}

/**
 * Corps de l'article : les blocs de texte qui se suivent forment un bloc « Texte riche »,
 * chaque image devient un bloc « Image » placé là où elle se trouvait.
 */
async function construireContenu(article, slug, envoyer) {
  const contenu = [];
  let texte = [];
  let rang = 0;
  const clore = () => {
    if (texte.length) contenu.push({ __component: 'blocs.texte-riche', texte });
    texte = [];
  };
  for (const bloc of article.blocs) {
    if (bloc.type !== 'image') {
      texte.push(bloc);
      continue;
    }
    clore();
    rang += 1;
    contenu.push({ __component: 'blocs.image', image: await envoyer(bloc.fichier, `${slug.slice(0, 70)}-${rang}`) });
  }
  clore();
  return contenu;
}

/** Slugs des autres articles du blog vers lesquels le corps de l'article renvoie. */
function articlesCites(article) {
  const liens = [];
  const visiter = (noeud) => {
    if (noeud.type === 'link') liens.push(noeud.url);
    (noeud.children || []).forEach(visiter);
  };
  article.blocs.forEach(visiter);
  return liens.map((url) => (url.match(/\/blog\/page\/([^/?#]+)/) || [])[1]).filter(Boolean);
}

async function main() {
  const strapi = await createStrapi(await compileStrapi()).load();
  try {
    const rubriques = Object.fromEntries((await strapi.documents(RUBRIQUE).findMany({})).map((r) => [r.slug, r.documentId]));
    const envoyer = creerMediatheque(strapi, await dossierMedias(strapi));
    const documents = strapi.documents(ARTICLE);
    const importes = new Map(); // ancien slug → documentId
    const nouveaux = []; // articles créés par cette exécution

    // 1. Création des brouillons (l'URL est générée à ce moment-là)
    for (const article of articles) {
      const slug = slugDe(article);
      const textes = redaction.articles[article.ancienSlug];
      if (!textes) throw new Error(`Rédaction manquante pour ${article.ancienSlug} (data/blog/redaction.json)`);

      const existant = await documents.findFirst({ filters: { slug } });
      if (existant && !remplacer) {
        importes.set(article.ancienSlug, existant.documentId);
        continue;
      }
      if (existant) await documents.delete({ documentId: existant.documentId });

      const cree = await documents.create({
        data: {
          titre: article.titre,
          slug,
          sousTitre: article.accroche || textes.sousTitre,
          // Date de publication sur l'ancien site : c'est elle que le site affiche
          datePublication: article.date,
          mediaPrincipal: article.visuel ? await envoyer(article.visuel.fichier, `${slug.slice(0, 70)}-visuel`) : null,
          contenu: await construireContenu(article, slug, envoyer),
          rubriques: textes.rubriques.map((r) => {
            if (!rubriques[r]) throw new Error(`Rubrique inconnue « ${r} » pour ${article.ancienSlug}`);
            return rubriques[r];
          }),
          seo: {
            // Méta-titre propre seulement quand le titre est trop long pour les résultats de recherche
            titreAuto: !textes.metaTitre,
            metaTitre: textes.metaTitre || article.titre,
            metaDescription: textes.metaDescription,
            imageAuto: true,
          },
          geo: {
            resume: textes.geo.resume,
            pointsCles: textes.geo.pointsCles.map((texte) => ({ texte })),
            // La FAQ déjà écrite dans l'article est reprise telle quelle ; sinon, celle de la rédaction
            faq: article.faq || textes.geo.faq || [],
            sources: textes.geo.sources || [],
            dateMiseAJour: article.date,
          },
        },
      });
      importes.set(article.ancienSlug, cree.documentId);
      nouveaux.push(article);
      console.log(`  ${String(nouveaux.length).padStart(2)}. ${article.titre}`);
    }

    // 2. Articles liés : ceux vers lesquels le texte renvoie déjà
    for (const article of nouveaux) {
      const documentId = importes.get(article.ancienSlug);
      const lies = [...new Set(articlesCites(article))].map((s) => importes.get(s)).filter((d) => d && d !== documentId);
      if (lies.length) await documents.update({ documentId, data: { articlesLies: lies } });
    }

    // 3. Publication, à la date de publication de l'ancien site
    for (const article of nouveaux) {
      const documentId = importes.get(article.ancienSlug);
      await documents.publish({ documentId });
      if (!article.date) continue;
      const date = new Date(`${article.date}T09:00:00.000Z`);
      await strapi.db.query(ARTICLE).updateMany({ where: { documentId }, data: { createdAt: date } });
      await strapi.db.query(ARTICLE).updateMany({ where: { documentId, publishedAt: { $notNull: true } }, data: { publishedAt: date } });
    }

    // Correspondance des URL, pour préparer les redirections de l'ancien site vers le nouveau.
    const lignes = ['ancienne_url;nouvelle_url'];
    for (const article of articles) {
      const doc = await documents.findOne({ documentId: importes.get(article.ancienSlug), populate: { url_alias: true } });
      lignes.push(`${new URL(article.source).pathname};${doc.url_alias?.[0]?.url_path ?? ''}`);
    }
    fs.writeFileSync(path.join(dossier, 'correspondance-urls.csv'), `${lignes.join('\n')}\n`);

    console.log(`\n${nouveaux.length} article(s) créé(s), ${articles.length - nouveaux.length} déjà présent(s) et laissé(s) tel(s) quel(s).`);
    console.log(`Base : ${await strapi.db.query(ARTICLE).count({ where: { publishedAt: { $notNull: true } } })} articles publiés, ${await strapi.db.query('plugin::upload.file').count({ where: { folder: { name: DOSSIER_MEDIAS } } })} images dans le dossier « ${DOSSIER_MEDIAS} ».`);
  } finally {
    await strapi.destroy();
  }
}

main().catch((erreur) => {
  console.error(erreur);
  process.exit(1);
});
