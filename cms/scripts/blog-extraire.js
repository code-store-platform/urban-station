'use strict';

/**
 * Migration du blog urbanstation.fr — étape 1 : extraction.
 *
 * Lit les articles de l'ancien site et écrit, dans data/blog/ :
 *   - articles.json : un article par entrée (titre, date, étiquettes, visuel, corps
 *     découpé en blocs de texte structuré et en images) ;
 *   - medias/       : les images, téléchargées telles quelles ;
 *   - source/       : la copie des pages lues (relancer le script ne sollicite
 *                     plus le site ; supprimer ce dossier pour tout relire).
 *
 * La rédaction ajoutée à la main (rubrique, chapô, SEO, GEO, textes alternatifs)
 * vit dans data/blog/redaction.json : ce script n'y touche jamais.
 * L'import dans Strapi est fait par scripts/import-blog.js.
 *
 * Usage : npm run blog:extraire
 */

const fs = require('fs');
const path = require('path');
const { parseDocument } = require('htmlparser2');

const SITE = 'https://urbanstation.fr';
const DOSSIER = path.join(__dirname, '..', 'data', 'blog');
const SOURCE = path.join(DOSSIER, 'source');
const MEDIAS = path.join(DOSSIER, 'medias');
const AGENT = 'Mozilla/5.0 (compatible; migration-cms)';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Lit une page, depuis la copie locale si elle existe. */
const lire = async (nom, url, options = {}) => {
  const fichier = path.join(SOURCE, nom);
  if (fs.existsSync(fichier)) return fs.readFileSync(fichier, 'utf8');
  const reponse = await fetch(url, { ...options, headers: { 'User-Agent': AGENT, ...(options.headers || {}) } });
  if (!reponse.ok) throw new Error(`${url} : HTTP ${reponse.status}`);
  const texte = await reponse.text();
  fs.writeFileSync(fichier, texte);
  await pause(300);
  return texte;
};

/** Télécharge un média s'il n'est pas déjà là ; renvoie son nom de fichier. */
const telecharger = async (src) => {
  const url = new URL(src, SITE);
  const nom = decodeURIComponent(path.basename(url.pathname));
  const fichier = path.join(MEDIAS, nom);
  if (!fs.existsSync(fichier)) {
    const reponse = await fetch(url, { headers: { 'User-Agent': AGENT } });
    if (!reponse.ok) throw new Error(`${url} : HTTP ${reponse.status}`);
    fs.writeFileSync(fichier, Buffer.from(await reponse.arrayBuffer()));
    await pause(150);
  }
  return nom;
};

// ---------------------------------------------------------------- arbre HTML

const classes = (noeud) => (noeud.attribs?.class || '').split(/\s+/).filter(Boolean);
const aClasse = (noeud, classe) => classes(noeud).includes(classe);
const trouverTous = (noeud, test, trouves = []) => {
  for (const enfant of noeud.children || []) {
    if (enfant.type === 'tag' && test(enfant)) trouves.push(enfant);
    trouverTous(enfant, test, trouves);
  }
  return trouves;
};
const trouver = (noeud, test) => trouverTous(noeud, test)[0];
const texteDe = (noeud) =>
  noeud.type === 'text' ? noeud.data : (noeud.children || []).map(texteDe).join('');
const propre = (texte) => texte.replace(/[\s ]+/g, ' ').trim();

// ------------------------------------------- HTML → blocs de texte structuré

const TITRES = { h1: 2, h2: 2, h3: 3, h4: 4, h5: 4, h6: 4 };
const BLOCS = new Set(['p', 'div', 'section', 'article', 'blockquote', 'table', 'tr', 'td', 'th', 'figure', 'figcaption']);
const PUCE = /^\s*[•·◦▪●■‣➢➤✓✔→*-]\s+/;
const PUCE_TIRET = /^\s*[–—]\s+/;

/**
 * Convertit un fragment de page en suite de blocs :
 *   { type: 'paragraph' | 'heading' | 'list' | 'quote', … }  (format « Blocks » de Strapi)
 *   { type: 'image', src, alt, title }                        (image du corps de l'article)
 */
const convertir = (racine) => {
  const blocs = [];
  let ligne = []; // morceaux de texte du paragraphe en cours

  const ajouterTexte = (texte, marques, lien) => {
    if (!texte) return;
    const dernier = ligne[ligne.length - 1];
    const cle = JSON.stringify([marques, lien]);
    if (dernier && dernier.cle === cle) dernier.texte += texte;
    else ligne.push({ texte, marques, lien, cle });
  };

  /** Transforme les morceaux accumulés en nœuds Strapi, espaces nettoyés. */
  const enNoeuds = (morceaux) => {
    let texteComplet = morceaux.map((m) => m.texte).join('').replace(/[\s ]+/g, ' ');
    if (!texteComplet.trim()) return null;
    // Nettoyage morceau par morceau, en gardant une seule espace aux jonctions.
    const noeuds = [];
    let precedentFinitParEspace = true;
    morceaux.forEach((m, i) => {
      let t = m.texte.replace(/[\s ]+/g, ' ');
      if (precedentFinitParEspace) t = t.replace(/^ /, '');
      if (i === morceaux.length - 1) t = t.replace(/ $/, '');
      if (!t) return;
      precedentFinitParEspace = t.endsWith(' ');
      const texte = { type: 'text', text: t, ...m.marques };
      if (m.lien) {
        const dernier = noeuds[noeuds.length - 1];
        if (dernier && dernier.type === 'link' && dernier.url === m.lien) dernier.children.push(texte);
        else noeuds.push({ type: 'link', url: m.lien, children: [texte] });
      } else noeuds.push(texte);
    });
    // Dernière espace éventuelle
    const fin = noeuds[noeuds.length - 1];
    const dernierTexte = fin && (fin.type === 'link' ? fin.children[fin.children.length - 1] : fin);
    if (dernierTexte) dernierTexte.text = dernierTexte.text.replace(/ $/, '');
    return noeuds.filter((n) => (n.type === 'link' ? n.children.some((c) => c.text) : n.text));
  };

  const clore = (type = 'paragraph', extra = {}) => {
    const noeuds = enNoeuds(ligne);
    ligne = [];
    if (noeuds && noeuds.length) blocs.push({ type, ...extra, children: noeuds });
  };

  const parcourir = (noeud, marques, lien) => {
    if (noeud.type === 'text') return ajouterTexte(noeud.data, marques, lien);
    if (noeud.type !== 'tag') return undefined;
    const nom = noeud.name;
    if (nom === 'script' || nom === 'style') return undefined;
    if (nom === 'br') return clore();
    if (nom === 'img') {
      clore();
      return blocs.push({
        type: 'image',
        src: noeud.attribs.src,
        alt: propre(noeud.attribs.alt || ''),
        title: propre(noeud.attribs.title || ''),
      });
    }
    if (TITRES[nom]) {
      clore();
      noeud.children.forEach((e) => parcourir(e, {}, lien)); // un titre n'a pas besoin de gras
      return clore('heading', { level: TITRES[nom] });
    }
    if (nom === 'ul' || nom === 'ol') {
      clore();
      const elements = [];
      for (const li of noeud.children.filter((e) => e.type === 'tag' && e.name === 'li')) {
        const sous = convertir(li).filter((b) => b.type !== 'image');
        const enfants = sous.flatMap((b, i) => (b.type === 'list' ? b.children.flatMap((x) => x.children) : i ? [{ type: 'text', text: ' ' }, ...b.children] : b.children));
        if (enfants.length) elements.push({ type: 'list-item', children: enfants });
      }
      if (elements.length) blocs.push({ type: 'list', format: nom === 'ol' ? 'ordered' : 'unordered', children: elements });
      return undefined;
    }
    if (nom === 'blockquote') {
      clore();
      noeud.children.forEach((e) => parcourir(e, marques, lien));
      return clore('quote');
    }
    if (BLOCS.has(nom)) {
      clore();
      noeud.children.forEach((e) => parcourir(e, marques, lien));
      return clore();
    }
    let m = marques;
    if (nom === 'b' || nom === 'strong') m = { ...m, bold: true };
    if (nom === 'i' || nom === 'em') m = { ...m, italic: true };
    if (nom === 'u') m = { ...m, underline: true };
    let l = lien;
    if (nom === 'a' && noeud.attribs.href && !/^(javascript:|#)/i.test(noeud.attribs.href)) {
      l = new URL(noeud.attribs.href.trim(), SITE).href;
    }
    return noeud.children.forEach((e) => parcourir(e, m, l));
  };

  racine.children.forEach((e) => parcourir(e, {}, null));
  clore();
  return regrouperLesPuces(blocs);
};

/** Les listes de l'ancien site sont des paragraphes commençant par « • » : on en fait de vraies listes. */
const regrouperLesPuces = (blocs) => {
  const resultat = [];
  for (const bloc of blocs) {
    const premier = bloc.type === 'paragraph' && bloc.children[0];
    const texte = premier && (premier.type === 'link' ? premier.children[0].text : premier.text);
    const motif = texte && (PUCE.test(texte) ? PUCE : PUCE_TIRET.test(texte) ? PUCE_TIRET : null);
    if (!motif) {
      resultat.push(bloc);
      continue;
    }
    const cible = premier.type === 'link' ? premier.children[0] : premier;
    cible.text = cible.text.replace(motif, '');
    const enfants = bloc.children.filter((n) => (n.type === 'link' ? n.children.some((c) => c.text) : n.text));
    if (!enfants.length) continue;
    const precedent = resultat[resultat.length - 1];
    const element = { type: 'list-item', children: enfants };
    if (precedent && precedent.type === 'list' && precedent.depuisPuces) precedent.children.push(element);
    else resultat.push({ type: 'list', format: 'unordered', depuisPuces: true, children: [element] });
  }
  return resultat.map(({ depuisPuces, ...bloc }) => bloc);
};

// ------------------------------------------- mise en forme : titres et FAQ

const texteDuBloc = (bloc) =>
  (bloc.children || [])
    .map((n) => (n.type === 'link' || n.type === 'list-item' ? texteDuBloc(n) : n.text))
    .join('')
    .trim();
const enGras = (bloc) => bloc.type === 'paragraph' && bloc.children.every((n) => n.type === 'text' && n.bold);
const sansGras = (enfants) => enfants.map(({ bold, ...n }) => (n.type === 'link' ? { ...n, children: sansGras(n.children) } : n));

/** Étiquettes d'encadré (« À retenir », « Bon réflexe »…) : du gras, pas des titres. */
const ETIQUETTE = /^(à retenir|bon réflexe|le réflexe pratique|bon à savoir|astuce|exemple|en bref)\b/i;
/** Pictogrammes décoratifs en tête de titre : lus à voix haute par les lecteurs d'écran, on les retire. */
const PICTOGRAMME = /^[\p{Extended_Pictographic}\uFE0F\s]+/u;

/**
 * Met le corps de l'article en forme :
 *  - un premier titre qui répète le titre de l'article devient l'accroche ;
 *  - les courts paragraphes tout en gras qui servent d'intertitres deviennent de vrais titres ;
 *  - la section « FAQ » est sortie du corps (elle ira dans le bloc GEO de l'article) ;
 *  - la hiérarchie est continue : H2 pour les parties, H3 pour les sous-parties, sans saut de niveau.
 */
const mettreEnForme = (article) => {
  let blocs = article.blocs;

  // Premier titre = titre de l'article (éventuellement suivi d'un sous-titre)
  const premier = blocs[0];
  if (premier && premier.type === 'heading') {
    const t = texteDuBloc(premier);
    const titre = article.titre.replace(/\s*[?!.]+$/, '');
    if (t.toLowerCase().startsWith(titre.toLowerCase())) {
      const suite = t.slice(titre.length).replace(/^[\s:–—-]+/, '');
      if (suite) article.accroche = suite.charAt(0).toUpperCase() + suite.slice(1);
      blocs = blocs.slice(1);
    }
  }

  // Intertitres écrits en gras
  let niveauReel = 1; // niveau du dernier vrai titre rencontré
  blocs = blocs.map((bloc, i) => {
    if (bloc.type === 'heading') {
      // Une phrase entière balisée comme titre (souvent une invitation à prendre contact) redevient du texte.
      if (texteDuBloc(bloc).length > 110) return { type: 'paragraph', children: bloc.children.map((n) => (n.type === 'text' ? { ...n, bold: true } : n)) };
      niveauReel = bloc.level;
      return { ...bloc, children: sansGras(bloc.children) };
    }
    if (!enGras(bloc)) return bloc;
    const t = texteDuBloc(bloc);
    const suivant = blocs[i + 1];
    const intertitre = t.length <= 100 && !/[.:…,;]$/.test(t) && !ETIQUETTE.test(t) && suivant && suivant.type !== 'heading';
    if (!intertitre) return bloc;
    return { type: 'heading', level: Math.min(Math.max(niveauReel + 1, 2), 4), depuisGras: true, children: sansGras(bloc.children) };
  });

  // Section FAQ : questions (titres ou paragraphes en gras finissant par « ? ») et leurs réponses
  const debut = blocs.findIndex((b) => b.type === 'heading' && /^(faq|foire aux questions|questions fréquentes)/i.test(texteDuBloc(b)));
  if (debut >= 0) {
    const niveau = blocs[debut].level;
    let fin = blocs.findIndex((b, i) => i > debut && b.type === 'heading' && b.level <= niveau && !b.depuisGras);
    if (fin < 0) fin = blocs.length;
    const faq = [];
    for (const bloc of blocs.slice(debut + 1, fin)) {
      const t = texteDuBloc(bloc);
      if ((bloc.type === 'heading' || enGras(bloc)) && /\?$/.test(t)) faq.push({ question: t, reponse: '' });
      else if (faq.length && bloc.type !== 'image') {
        const texte = bloc.type === 'list' ? bloc.children.map((li) => `– ${texteDuBloc(li)}`).join('\n') : t;
        const derniere = faq[faq.length - 1];
        derniere.reponse = derniere.reponse ? `${derniere.reponse}\n${texte}` : texte;
      }
    }
    if (faq.length && faq.every((q) => q.reponse)) {
      article.faq = faq;
      blocs = [...blocs.slice(0, debut), ...blocs.slice(fin)];
    }
  }

  // Hiérarchie continue, à partir de H2
  const titres = blocs.filter((b) => b.type === 'heading');
  const decalage = titres.length ? Math.min(...titres.map((b) => b.level)) - 2 : 0;
  let precedent = 1;
  article.blocs = blocs
    .map((bloc) => {
      if (bloc.type !== 'heading') return bloc;
      const { depuisGras, ...titre } = bloc;
      const cible = titre.children[0].type === 'link' ? titre.children[0].children[0] : titre.children[0];
      cible.text = cible.text.replace(PICTOGRAMME, '');
      titre.level = Math.min(titre.level - decalage, precedent + 1);
      precedent = titre.level;
      return titre;
    })
    .filter((bloc) => bloc.type === 'image' || texteDuBloc(bloc));
  return article;
};

// ------------------------------------------------------------------ articles

const extraireArticle = (html, chemin) => {
  const page = parseDocument(html);
  const titre = propre(texteDe(trouver(page, (n) => n.name === 'h1')));
  const entete = trouver(page, (n) => aClasse(n, 'blog-single-heading'));
  const date = (texteDe(entete).match(/(\d{2})\/(\d{2})\/(\d{4})/) || []).slice(1);
  const visuel = trouver(trouver(page, (n) => aClasse(n, 'blog-single-image')) || page, (n) => n.name === 'img');
  const contenu = trouver(page, (n) => aClasse(n, 'blog-content'));
  return {
    source: `${SITE}${chemin}`,
    ancienSlug: path.basename(chemin),
    titre,
    date: date.length ? `${date[2]}-${date[1]}-${date[0]}` : null,
    etiquettes: trouverTous(entete, (n) => aClasse(n, 'blog-card-tag')).map((n) => propre(texteDe(n))),
    visuel: visuel ? { src: visuel.attribs.src, alt: propre(visuel.attribs.alt || '') } : null,
    blocs: convertir(contenu),
  };
};

const main = async () => {
  fs.mkdirSync(SOURCE, { recursive: true });
  fs.mkdirSync(MEDIAS, { recursive: true });

  // La liste est paginée côté navigateur : on rejoue la requête de pagination jusqu'à une page vide.
  const chemins = [];
  for (let page = 1; ; page += 1) {
    const html = await lire(`liste-${page}.html`, `${SITE}/blog/ajax/title`, { method: 'POST', body: JSON.stringify({ page: String(page) }) });
    const trouves = [...html.matchAll(/href="(?:https?:\/\/urbanstation\.fr)?(\/blog\/page\/[^"]+)"/g)].map((m) => m[1]);
    if (!trouves.length) break;
    for (const c of trouves) if (!chemins.includes(c)) chemins.push(c);
  }

  const articles = [];
  for (const chemin of chemins) {
    const html = await lire(`${path.basename(chemin)}.html`, `${SITE}${chemin}`);
    const article = mettreEnForme(extraireArticle(html, chemin));
    if (article.visuel) article.visuel.fichier = await telecharger(article.visuel.src);
    for (const bloc of article.blocs) if (bloc.type === 'image') bloc.fichier = await telecharger(bloc.src);
    articles.push(article);
  }

  fs.writeFileSync(path.join(DOSSIER, 'articles.json'), `${JSON.stringify(articles, null, 2)}\n`);
  const images = articles.reduce((n, a) => n + a.blocs.filter((b) => b.type === 'image').length + (a.visuel ? 1 : 0), 0);
  console.log(`${articles.length} articles extraits, ${images} images, ${fs.readdirSync(MEDIAS).length} fichiers dans data/blog/medias.`);
};

main().catch((erreur) => {
  console.error(erreur);
  process.exit(1);
});
