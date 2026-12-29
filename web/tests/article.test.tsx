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
  for (const absent of ['min de lecture', 'Publié le', '<time', '<img', '<ul', '<p class="sousTitre"', '<p class="date"']) expect(html).not.toContain(absent);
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
    for (const page of [html, rendre(MINIMUM)]) expect(page).toMatch(/<\/article><section class="bande">(?:(?!<section).)*<\/section>$/s);
  });

  it('mène à la page de contact et au téléphone', () => {
    expect(bande).toContain('<a class="bouton" href="/contact-us">Nous contacter</a>');
    expect(bande).toContain('href="tel:0187202020"');
    expect(bande).toContain('Une visite, un devis ou une question sur nos lieux\u00a0? Dites-nous ce que vous avez en tête.');
  });

  it('a un titre de niveau 2, sans nouveau h1 ni identifiant en double', () => {
    expect(bande).toContain('<h2 class="titreEtSymbole">On en parle\u00a0?');
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(new Set(identifiants(html)).size).toBe(identifiants(html).length);
    expect(bande).not.toContain(' id="');
  });

  it('n’entre pas dans le sommaire', () => {
    expect(html.match(/On en parle/g)).toHaveLength(1);
  });
});

describe('le résumé, les points clés, les questions et les sources', () => {
  const GEO = {
    resume: 'Trois lieux : lequel choisir ?',
    pointsCles: [{ texte: 'Bastille est le plus grand.' }, { texte: 'Daumesnil est le plus calme.' }],
    faq: [
      { question: 'Où se réunir ?', reponse: 'À Bastille.' },
      { question: 'Pour quel prix ?', reponse: 'Sur devis.' },
    ],
    sources: [
      { titre: 'Une étude', url: 'https://www.etude.test/rapport?page=2' },
      { titre: 'Une page piégée', url: 'javascript:alert(1)' },
      { titre: 'Une page sans adresse', url: null },
      { titre: 'Un courriel', url: 'mailto:contact@etude.test' },
      { titre: 'Une page du site', url: '/ailleurs' },
      { titre: ' ', url: 'https://sans-titre.test' },
    ],
    dateMiseAJour: '2026-11-03',
  };
  const TITRES = ['En bref', 'À retenir', 'Questions fréquentes', 'Sources'];
  const avec = (geo: unknown) => rendre({ ...ARTICLE, geo });
  const titres = (html: string) => valeurs(html, /<h2[^>]*>([^<]*)<\/h2>/g).filter((nom) => nom !== undefined && TITRES.includes(nom));
  const sansBalises = (html: string) => html.replace(/<[^>]*>/g, ' ');
  const html = avec(GEO);

  it('encadrent le texte, dans l’article', () => {
    const reperes = ['>En bref</h2>', '<summary>', 'class="corps"', '>À retenir</h2>', '>Questions fréquentes</h2>', '>Sources</h2>', '</article>'];
    const rangs = reperes.map((repere) => html.indexOf(repere));
    expect(rangs).not.toContain(-1);
    expect(rangs).toEqual([...rangs].sort((a, b) => a - b));
  });

  it('s’affichent en entier, questions en h3', () => {
    expect(html).toContain('<p>Trois lieux\u00a0: lequel choisir\u00a0?</p>');
    expect(html).toContain('<li>Bastille est le plus grand.</li><li>Daumesnil est le plus calme.</li>');
    expect(html).toContain('<h3>Où se réunir\u00a0?</h3><p>À Bastille.</p>');
    expect(html).toContain('<h3>Pour quel prix\u00a0?</h3><p>Sur devis.</p>');
    // Le seul élément replié reste le sommaire
    expect(html.match(/<details/g)).toHaveLength(1);
  });

  it('ne montrent jamais le mot « GEO »', () => {
    expect(sansBalises(html)).not.toMatch(/\bgeo\b/i);
  });

  it('citent une source par un lien simple et son seul domaine', () => {
    expect(html).toMatch(/<a href="https:\/\/www\.etude\.test\/rapport\?page=2"[^>]*>Une étude<\/a>/);
    expect(sansBalises(html)).toMatch(/Une étude\s+etude\.test\s/);
    for (const absent of ['nofollow', 'target=']) expect(html).not.toContain(absent);
  });

  it('citent sans lien une source dont l’adresse est refusée, absente ou n’est pas celle d’un autre site, et écartent une source sans titre', () => {
    expect(html).toContain('<li>Une page piégée</li><li>Une page sans adresse</li><li>Un courriel</li><li>Une page du site</li>');
    for (const absent of ['javascript:', 'mailto:', '/ailleurs', 'sans-titre.test']) expect(html).not.toContain(absent);
  });

  it('n’affichent qu’une fois une saisie répétée', () => {
    const point = { texte: 'Bastille est le plus grand.' };
    const question = { question: 'Où se réunir ?', reponse: 'À Bastille.' };
    const source = { titre: 'Une étude', url: 'https://www.etude.test/rapport' };
    const double = avec({ pointsCles: [point, point], faq: [question, question], sources: [source, source] });
    for (const repere of [point.texte, '<h3>Où', 'href="https://www.etude.test/rapport"']) expect(double.split(repere)).toHaveLength(2);
  });

  it('ajoutent deux entrées au sommaire, après celles du texte', () => {
    const attendues = [...cibles(rendre(ARTICLE)).slice(0, 5), 'a-retenir', 'questions-frequentes'];
    expect(cibles(html)).toEqual([...attendues, ...attendues]);
    expect(html).toContain('<h2 id="a-retenir" class="grandTitre">À retenir</h2>');
    expect(html).toContain('<h2 id="questions-frequentes" class="grandTitre">Questions fréquentes</h2>');
  });

  it('gardent leur ancre quand le texte a un titre identique', () => {
    const page = rendre({ ...ARTICLE, contenu: [blocDeTexte(titre(2, 'À retenir'), titre(2, 'Questions fréquentes'))], geo: GEO });
    expect(identifiants(page)).toEqual(['a-retenir-2', 'questions-frequentes-2', 'a-retenir', 'questions-frequentes']);
    expect(cibles(page)).toEqual([...identifiants(page), ...identifiants(page)]);
  });

  it.each([
    ['resume', ' ', 'En bref'],
    ['pointsCles', [], 'À retenir'],
    ['pointsCles', [{ texte: '' }, null], 'À retenir'],
    ['faq', [], 'Questions fréquentes'],
    ['faq', [{ question: 'Sans réponse ?', reponse: null }, { question: '', reponse: 'Sans question.' }], 'Questions fréquentes'],
    ['sources', [], 'Sources'],
    ['sources', [{ titre: null, url: 'https://etude.test' }], 'Sources'],
  ])('une partie vide disparaît avec son titre et son entrée : %s = %j', (champ, valeur, absent) => {
    const page = avec({ ...GEO, [champ]: valeur });
    expect(titres(page)).toEqual(TITRES.filter((nom) => nom !== absent));
    expect(sansBalises(page)).not.toContain(absent);
  });

  it.each([
    ['absent', undefined],
    ['nul', null],
    ['mal formé', 'texte'],
    ['vide', { resume: null, pointsCles: [], faq: [], sources: [], dateMiseAJour: null }],
  ])('n’ajoutent rien à la page quand le composant est %s', (_cas, geo) => {
    const page = avec(geo);
    expect(page).toBe(rendre(ARTICLE));
    expect(titres(page)).toEqual([]);
    expect(page).not.toMatch(/class="(bref|fin|rang)/);
  });

  it('datent la mise à jour, entre la publication et le temps de lecture', () => {
    expect(sansBalises(html).replace(/\s+/g, ' ')).toContain('Publié le 3 juin 2025 Mis à jour le 3 novembre 2026 1 min de lecture');
    expect(html).toContain('<time dateTime="2026-11-03">3 novembre 2026</time>');
  });

  it.each([
    ['égale à la publication', '2025-06-03', '2025-06-03'],
    ['antérieure à la publication', '2025-06-03', '2025-06-02'],
    ['invalide', '2025-06-03', 'hier'],
    ['sans date de publication', null, '2026-11-03'],
  ])('ne datent pas une mise à jour %s', (_cas, datePublication, dateMiseAJour) => {
    expect(rendre({ ...ARTICLE, datePublication, geo: { ...GEO, dateMiseAJour } })).not.toContain('Mis à jour le');
  });
});
