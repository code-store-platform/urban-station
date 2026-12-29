import { renderToStaticMarkup } from 'react-dom/server';
import { Article } from '@/components/Article';
import { lireUnArticle } from '@/lib/article';

const STRAPI = 'http://strapi.test:1337';
const IMAGE = { url: '/uploads/a.webp', alternativeText: 'Une salle', width: 1920, height: 1280, mime: 'image/webp' };
const TAILLES_COUVERTURE = '(max-width: 760px) 86vw, (max-width: 1120px) 88vw, 85vw';
// Une image du texte a la largeur du texte, environ la moitié de l'écran à côté du sommaire
const TAILLES_BLOC = '(max-width: 760px) 86vw, (max-width: 820px) 88vw, (max-width: 1288px) 646px, (max-width: 1742px) 50.2vw, 874px';

const texte = (text: string) => ({ type: 'text', text });
const paragraphe = (text: string) => ({ type: 'paragraph', children: [texte(text)] });
const titre = (level: number, text: string) => ({ type: 'heading', level, children: [texte(text)] });
const blocDeTexte = (...noeuds: unknown[]) => ({ __component: 'blocs.texte-riche', texte: noeuds });
const BLOC_IMAGE = { __component: 'blocs.image', image: IMAGE, legende: 'La salle' };

const ARTICLE = {
  titre: 'Trois lieux pour vos réunions',
  sousTitre: 'Bastille, Gare de Lyon et Daumesnil.',
  datePublication: '2025-06-03',
  rubriques: [{ nom: 'Salles de réunion' }, { nom: 'Événements' }],
  mediaPrincipal: IMAGE,
  contenu: [
    blocDeTexte(paragraphe('Organiser une réunion à Paris.'), titre(2, 'Bastille : l’espace lumineux')),
    BLOC_IMAGE,
    blocDeTexte(paragraphe('À deux pas de la place.'), titre(3, 'Accès'), titre(2, 'Accès'), titre(2, 'Contenu')),
    { __component: 'blocs.citation', texte: 'Un lieu rare.', auteur: 'Une cliente' },
    blocDeTexte(titre(2, 'Accès'), titre(2, ' '), titre(2, '???')),
  ],
};
const MINIMUM = { titre: 'Trois lieux' };

function rendre(brut: unknown) {
  const article = lireUnArticle(brut, STRAPI);
  if (!article) throw new Error('Un article était attendu');
  return renderToStaticMarkup(<Article article={article} />);
}

const valeurs = (html: string, motif: RegExp) => [...html.matchAll(motif)].map(([, valeur]) => valeur);
const identifiants = (html: string) => valeurs(html, / id="([^"]*)"/g);
const cibles = (html: string) => valeurs(html, / href="#([^"]*)"/g);

describe('le sommaire', () => {
  const html = rendre(ARTICLE);

  it('mène à chaque h2, par un identifiant unique dans la page', () => {
    expect(identifiants(html)).toEqual(['bastille-l-espace-lumineux', 'acces', 'contenu-2', 'acces-2', 'section-5']);
    // Deux fois la même liste : à côté du texte, et repliée au-dessus sur un petit écran
    expect(cibles(html)).toEqual([...identifiants(html), ...identifiants(html)]);
    expect(html).toContain('<h2 id="bastille-l-espace-lumineux">');
  });

  it('porte un nom, et se replie sans JavaScript', () => {
    expect(html.match(/<nav[^>]* aria-label="Dans cet article"/g)).toHaveLength(2);
    expect(html).toContain('<summary>Dans cet article</summary>');
  });

  it('compose ses titres comme ceux de la page', () => {
    expect(html).toContain('href="#bastille-l-espace-lumineux">Bastille\u00a0: l’espace lumineux</a>');
  });

  it('disparaît sans h2, mais pas l’invitation à prendre contact', () => {
    const sansTitre = rendre({ ...ARTICLE, contenu: [blocDeTexte(paragraphe('Texte seul.'), titre(3, 'Détail'))] });
    for (const absent of ['Dans cet article', '<nav', '<details', 'href="#']) expect(sansTitre).not.toContain(absent);
    for (const present of ['Texte seul.', 'Une visite, un devis\u00a0?', 'href="/contact-us"', 'href="tel:0187202020"']) expect(sansTitre).toContain(present);
  });
});

it.each([
  ['complet', ARTICLE],
  ['réduit à son titre', MINIMUM],
])('un article %s a un seul h1', (_cas, brut) => {
  expect(rendre(brut).match(/<h1[ >]/g)).toHaveLength(1);
});

it('affiche la date et le temps de lecture', () => {
  const html = rendre(ARTICLE);
  expect(html).toContain('<time dateTime="2025-06-03">3 juin 2025</time>');
  expect(html).toContain('1 min de lecture');
});

it('n’affiche aucune partie vide pour un article réduit à son titre', () => {
  const html = rendre(MINIMUM);
  for (const absent of ['min de lecture', 'Publié le', '<time', '<img', '<ul', '<p class="article-']) expect(html).not.toContain(absent);
});

it('demande des images à la largeur où elles s’affichent', () => {
  expect(valeurs(rendre(ARTICLE), / sizes="([^"]*)"/g)).toEqual([TAILLES_COUVERTURE, TAILLES_BLOC]);
});

it('affiche la date sans temps de lecture', () => {
  const html = rendre({ ...MINIMUM, datePublication: '2025-06-03' });
  expect(html).toContain('3 juin 2025');
  expect(html).not.toContain('min de lecture');
});

it('affiche le temps de lecture sans date', () => {
  const html = rendre({ ...MINIMUM, contenu: [blocDeTexte(paragraphe('Un mot.'))] });
  expect(html).toContain('1 min de lecture');
  expect(html).not.toContain('Publié le');
});

it('donne à la feuille de style les dimensions d’origine de chaque image', () => {
  expect(rendre(ARTICLE).match(/--largeur:1920;--hauteur:1280/g)).toHaveLength(2);
});

describe('la bande de contact', () => {
  const html = rendre(ARTICLE);
  const bande = html.slice(html.lastIndexOf('<section'));

  it('termine l’article, même réduit à son titre', () => {
    for (const page of [html, rendre(MINIMUM)]) expect(page).toMatch(/<\/article><section class="bande-contact">(?:(?!<section).)*<\/section>$/s);
  });

  it('mène à la page de contact et au téléphone', () => {
    expect(bande).toContain('<a class="bouton" href="/contact-us">Nous contacter</a>');
    expect(bande).toContain('href="tel:0187202020"');
    expect(bande).toContain('Une visite, un devis ou une question sur nos lieux\u00a0? Dites-nous ce que vous avez en tête.');
  });

  it('a un titre de niveau 2, sans nouveau h1 ni identifiant en double', () => {
    expect(bande).toContain('<h2>On en parle\u00a0?');
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(new Set(identifiants(html)).size).toBe(identifiants(html).length);
    expect(bande).not.toContain(' id="');
  });

  it('n’entre pas dans le sommaire', () => {
    expect(html.match(/On en parle/g)).toHaveLength(1);
  });
});
