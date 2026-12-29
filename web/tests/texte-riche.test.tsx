import { renderToStaticMarkup } from 'react-dom/server';
import { TexteRiche } from '@/components/TexteRiche';
import { lireLeSommaire } from '@/lib/sommaire';

const texte = (text: string, styles = {}) => ({ type: 'text', text, ...styles });
const noeud = (type: string, children: unknown[], reste = {}) => ({ type, children, ...reste });

/** Le HTML des nœuds, sans le bloc qui les entoure. */
const rendre = (...noeuds: unknown[]) =>
  renderToStaticMarkup(<TexteRiche noeuds={noeuds} />).replace(/^<div class="texte-riche">|<\/div>$/g, '');

const lien = (url: unknown) => rendre(noeud('paragraph', [noeud('link', [texte('ici')], { url })]));

it('rend les paragraphes et les citations', () => {
  expect(rendre(noeud('paragraph', [texte('Bonjour')]), noeud('quote', [texte('Cité')]))).toBe('<p>Bonjour</p><blockquote>Cité</blockquote>');
});

it.each([
  ['bold', 'strong'],
  ['italic', 'em'],
  ['underline', 'u'],
  ['strikethrough', 's'],
  ['code', 'code'],
])('rend le style %s', (style, balise) => {
  expect(rendre(texte('mot', { [style]: true }))).toBe(`<${balise}>mot</${balise}>`);
});

it('cumule les styles', () => {
  expect(rendre(texte('mot', { bold: true, italic: true }))).toBe('<em><strong>mot</strong></em>');
});

it.each([
  [1, 2],
  [2, 2],
  [6, 6],
  [9, 6],
  ['3', 2],
])('rend un intertitre de niveau %p en h%i', (level, attendu) => {
  expect(rendre(noeud('heading', [texte('Titre')], { level }))).toBe(`<h${attendu}>Titre</h${attendu}>`);
});

it('rend insécables les espaces des intertitres, liens compris, mais pas ceux des paragraphes', () => {
  const enfants = [texte('Où ? '), noeud('link', [texte('Ici !')], { url: '/a?b= !' })];
  expect(rendre(noeud('heading', enfants, { level: 2 }))).toBe('<h2>Où\u00a0? <a href="/a?b= !">Ici\u00a0!</a></h2>');
  expect(rendre(noeud('paragraph', enfants))).toBe('<p>Où ? <a href="/a?b= !">Ici !</a></p>');
});

it('place une sous-liste dans l’élément qui la précède', () => {
  const sousListe = noeud('list', [noeud('list-item', [texte('a')])], { format: 'ordered' });
  const liste = noeud('list', [noeud('list-item', [texte('1')]), sousListe, noeud('list-item', [texte('2')])], { format: 'unordered' });
  expect(rendre(liste)).toBe('<ul><li>1<ol><li>a</li></ol></li><li>2</li></ul>');
  expect(rendre(noeud('list', [sousListe], { format: 'unordered' }))).toBe('<ul><li><ol><li>a</li></ol></li></ul>');
});

it.each(['/bureaux', '/bureaux?a=1#b', 'mailto:a@exemple.fr', 'tel:0102030405'])('garde le lien %s', (url) => {
  expect(lien(url)).toBe(`<p><a href="${url}">ici</a></p>`);
});

it.each(['https://exemple.fr/a', 'http://exemple.fr'])('protège le lien externe %s', (url) => {
  expect(lien(url)).toBe(`<p><a href="${url}" rel="noopener noreferrer">ici</a></p>`);
});

it.each([
  'javascript:alert(1)',
  ' JavaScript:alert(1)',
  'java\nscript:alert(1)',
  'data:text/html,a',
  'ftp://exemple.fr',
  '//exemple.fr',
  '/\\exemple.fr',
  '/\t/exemple.fr',
  'exemple.fr',
  '',
  undefined,
])('rend en simple texte un lien refusé : %j', (url) => {
  expect(lien(url)).toBe('<p>ici</p>');
});

it('échappe le HTML saisi dans le texte', () => {
  expect(rendre(noeud('paragraph', [texte('<script>x</script>')]))).toBe('<p>&lt;script&gt;x&lt;/script&gt;</p>');
});

it('ignore ce qu’il ne connaît pas', () => {
  expect(rendre(noeud('inconnu', [texte('x')]), null, 'x', texte('ok'), { type: 'paragraph' }, { type: 'text' })).toBe('ok<p></p>');
  expect(rendre()).toBe('');
});

describe('les ancres des intertitres', () => {
  const titre = (level: number, text: string) => noeud('heading', [texte(text)], { level });
  const noeuds = [titre(2, 'Un'), titre(3, 'Détail'), titre(2, ' '), titre(2, 'Deux')];

  it('donne à chaque h2 du sommaire son identifiant, et aucun aux autres titres', () => {
    const sommaire = lireLeSommaire([{ type: 'texte-riche', cle: '0', noeuds }]);
    expect(renderToStaticMarkup(<TexteRiche noeuds={noeuds} sommaire={sommaire} />)).toBe(
      '<div class="texte-riche"><h2 id="un">Un</h2><h3>Détail</h3><h2> </h2><h2 id="deux">Deux</h2></div>',
    );
  });

  it('n’en donne aucun sans sommaire', () => {
    expect(rendre(...noeuds)).toBe('<h2>Un</h2><h3>Détail</h3><h2> </h2><h2>Deux</h2>');
  });
});
