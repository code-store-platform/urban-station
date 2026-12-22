'use strict';

/**
 * Conversions entre Markdown et le format « blocks » de Strapi 5 (éditeur de texte riche).
 *
 * Les modèles écrivent naturellement du Markdown : on leur demande du Markdown, puis on
 * le convertit en blocs. Dans l'autre sens, un champ blocks utilisé comme source est
 * envoyé au modèle sous forme de Markdown, plus compact et plus lisible que le JSON.
 * Couvre les titres, paragraphes, listes, citations, blocs de code, gras, italique,
 * barré, code en ligne et liens ; les listes imbriquées sont aplaties.
 */

const texte = (valeur, marques = {}) => ({ type: 'text', text: valeur, ...marques });

/** Texte en ligne Markdown → nœuds « text » et « link » des blocs. */
const enLigne = (source) => {
  const noeuds = [];
  // Ordre important : le code avant le gras, le gras avant l'italique.
  const motif = /(`[^`]+`)|(\[[^\]]+\]\((?:https?:\/\/|mailto:|\/)[^)\s]*\))|(\*\*[^*]+\*\*|__[^_]+__)|(~~[^~]+~~)|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let position = 0;
  let trouve;
  while ((trouve = motif.exec(source))) {
    if (trouve.index > position) noeuds.push(texte(source.slice(position, trouve.index)));
    const [jeton] = trouve;
    if (trouve[1]) noeuds.push(texte(jeton.slice(1, -1), { code: true }));
    else if (trouve[2]) {
      const [, libelle, url] = /^\[([^\]]+)\]\(([^)\s]*)\)$/.exec(jeton);
      noeuds.push({ type: 'link', url, children: enLigne(libelle) });
    } else if (trouve[3]) noeuds.push(...enLigne(jeton.slice(2, -2)).map((n) => (n.type === 'text' ? { ...n, bold: true } : n)));
    else if (trouve[4]) noeuds.push(...enLigne(jeton.slice(2, -2)).map((n) => (n.type === 'text' ? { ...n, strikethrough: true } : n)));
    else if (trouve[5]) noeuds.push(...enLigne(jeton.slice(1, -1)).map((n) => (n.type === 'text' ? { ...n, italic: true } : n)));
    position = trouve.index + jeton.length;
  }
  if (position < source.length) noeuds.push(texte(source.slice(position)));
  return noeuds.length ? noeuds : [texte('')];
};

/** Markdown → tableau de blocs Strapi. */
const markdownVersBlocs = (markdown) => {
  const lignes = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocs = [];
  let paragraphe = [];
  const fermerParagraphe = () => {
    if (paragraphe.length) blocs.push({ type: 'paragraph', children: enLigne(paragraphe.join(' ').trim()) });
    paragraphe = [];
  };
  for (let i = 0; i < lignes.length; i += 1) {
    const ligne = lignes[i];
    const cloture = /^\s*```/.exec(ligne);
    if (cloture) {
      fermerParagraphe();
      const code = [];
      for (i += 1; i < lignes.length && !/^\s*```/.test(lignes[i]); i += 1) code.push(lignes[i]);
      blocs.push({ type: 'code', children: [texte(code.join('\n'))] });
      continue;
    }
    const titre = /^\s*(#{1,6})\s+(.+?)\s*#*\s*$/.exec(ligne);
    if (titre) {
      fermerParagraphe();
      blocs.push({ type: 'heading', level: titre[1].length, children: enLigne(titre[2]) });
      continue;
    }
    const puce = /^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/.exec(ligne);
    if (puce) {
      fermerParagraphe();
      const format = puce[1] ? 'ordered' : 'unordered';
      const elements = [];
      for (; i < lignes.length; i += 1) {
        const suivante = /^\s*(?:[-*+]|(\d+)[.)])\s+(.*)$/.exec(lignes[i]);
        if (!suivante || (suivante[1] ? 'ordered' : 'unordered') !== format) break;
        elements.push({ type: 'list-item', children: enLigne(suivante[2].trim()) });
      }
      i -= 1;
      blocs.push({ type: 'list', format, children: elements });
      continue;
    }
    if (/^\s*>/.test(ligne)) {
      fermerParagraphe();
      const citation = [];
      for (; i < lignes.length && /^\s*>/.test(lignes[i]); i += 1) citation.push(lignes[i].replace(/^\s*>\s?/, ''));
      i -= 1;
      blocs.push({ type: 'quote', children: enLigne(citation.join(' ').trim()) });
      continue;
    }
    if (!ligne.trim()) fermerParagraphe();
    else paragraphe.push(ligne.trim());
  }
  fermerParagraphe();
  return blocs;
};

const enLigneVersMarkdown = (enfants = []) =>
  enfants
    .map((n) => {
      if (n.type === 'link') return `[${enLigneVersMarkdown(n.children)}](${n.url})`;
      let t = n.text ?? '';
      if (!t) return '';
      if (n.code) t = `\`${t}\``;
      if (n.bold) t = `**${t}**`;
      if (n.italic) t = `*${t}*`;
      if (n.strikethrough) t = `~~${t}~~`;
      return t;
    })
    .join('');

/** Blocs Strapi → Markdown (pour envoyer un champ blocks au modèle). */
const blocsVersMarkdown = (blocs) => {
  if (!Array.isArray(blocs)) return '';
  return blocs
    .map((bloc) => {
      switch (bloc?.type) {
        case 'heading':
          return `${'#'.repeat(Math.min(Math.max(bloc.level || 2, 1), 6))} ${enLigneVersMarkdown(bloc.children)}`;
        case 'list':
          return (bloc.children ?? []).map((el, n) => `${bloc.format === 'ordered' ? `${n + 1}.` : '-'} ${enLigneVersMarkdown(el.children)}`).join('\n');
        case 'quote':
          return `> ${enLigneVersMarkdown(bloc.children)}`;
        case 'code':
          return `\`\`\`\n${(bloc.children ?? []).map((c) => c.text ?? '').join('')}\n\`\`\``;
        case 'image':
          return `![${bloc.image?.alternativeText ?? ''}](${bloc.image?.url ?? ''})`;
        default:
          return enLigneVersMarkdown(bloc?.children);
      }
    })
    .filter((partie) => partie.trim())
    .join('\n\n');
};

/** Un tableau de blocs contient-il du texte ? */
const blocsVides = (blocs) => !Array.isArray(blocs) || !blocsVersMarkdown(blocs).replace(/[#>*_`~\-\d.\s[\]()!]/g, '').trim();

module.exports = { markdownVersBlocs, blocsVersMarkdown, blocsVides };
