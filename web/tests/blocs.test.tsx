import { renderToStaticMarkup } from 'react-dom/server';
import { Article } from '@/components/Article';
import { Bloc } from '@/components/Bloc';
import { LecteurHeberge } from '@/components/LecteurVideo';
import { lireUnArticle } from '@/lib/article';
import { lireUnBloc } from '@/lib/contenu';

const STRAPI = 'http://strapi.test:1337';
const IMAGE = { url: '/uploads/a.webp', alternativeText: 'Une salle', width: 1500, height: 1000, mime: 'image/webp' };
const FILM = { url: '/uploads/visite.mp4', mime: 'video/mp4' };
const image = (rang: number, reste = {}) => ({ ...IMAGE, url: `/uploads/${rang}.webp`, alternativeText: `Salle ${rang}`, ...reste });
const imageLue = (rang: number) => ({ url: `${STRAPI}/uploads/${rang}.webp`, alt: `Salle ${rang}`, largeur: 1500, hauteur: 1000 });

const APPEL = { __component: 'blocs.appel-a-l-action', titre: 'On en parle ?', texte: 'Sous 24 heures.', libelleBouton: 'Demander un devis', lien: '/contact-us' };
const VIDEO = { __component: 'blocs.video', url: 'https://youtu.be/dQw4w9WgXcQ?t=3', fichier: null, legende: 'La visite.' };
const GALERIE = { __component: 'blocs.galerie', medias: [image(1), image(2), image(3)], legende: 'Les salles.' };

const lire = (brut: Record<string, unknown>) => lireUnBloc(brut, 4, STRAPI);
function rendre(brut: Record<string, unknown>) {
  const bloc = lire(brut);
  return bloc && renderToStaticMarkup(<Bloc bloc={bloc} />);
}
const compter = (html: string | null, motif: RegExp) => html?.match(motif)?.length ?? 0;
const HORS_DE_STRAPI = ['https://ailleurs.test/uploads/a', 'http://strapi.test:1337/admin/a', '/uploads/../admin/a', '//ailleurs.test/uploads/a', 'javascript:alert(1)', 'http://', 3, null];

describe('la lecture d’un appel à l’action', () => {
  it('lit tous ses champs', () => {
    expect(lire(APPEL)).toEqual({ type: 'appel', cle: '4', titre: 'On en parle ?', texte: 'Sous 24 heures.', bouton: { libelle: 'Demander un devis', lien: { href: '/contact-us' } } });
  });

  it('accepte des champs vides', () => {
    expect(lire({ ...APPEL, titre: null, texte: ' ' })).toMatchObject({ titre: null, texte: null });
  });

  it.each([{ lien: null }, { lien: 'javascript:alert(1)' }, { lien: '//ailleurs.test' }, { libelleBouton: '' }, { lien: 3 }])('garde la carte sans bouton avec %j', (reste) => {
    expect(lire({ ...APPEL, ...reste })).toMatchObject({ titre: 'On en parle ?', bouton: null });
  });

  it.each([{}, { titre: 3, texte: [], libelleBouton: {}, lien: 'x' }, { libelleBouton: 'Seul' }])('écarte %j, où rien ne sert', (reste) => {
    expect(lire({ __component: APPEL.__component, ...reste })).toBeNull();
  });
});

describe('la lecture d’une vidéo', () => {
  it('reconnaît un hébergeur, et ne garde que son nom et l’id', () => {
    expect(lire(VIDEO)).toEqual({ type: 'video', cle: '4', video: { type: 'hebergee', hebergeur: 'YouTube', id: 'dQw4w9WgXcQ' }, legende: 'La visite.' });
  });

  it('préfère le fichier à l’adresse', () => {
    expect(lire({ ...VIDEO, fichier: FILM, legende: null })).toEqual({ type: 'video', cle: '4', video: { type: 'fichier', url: `${STRAPI}/uploads/visite.mp4` }, legende: null });
  });

  it('garde une autre adresse comme lien, avec son domaine', () => {
    const url = 'https://www.replay.test/table-ronde?id=3';
    expect(lire({ ...VIDEO, url })).toMatchObject({ video: { type: 'lien', lien: { href: url, rel: 'noopener noreferrer' }, domaine: 'replay.test' } });
  });

  it.each([null, '', 3, {}, 'javascript:alert(1)', 'data:text/html,a', 'mailto:a@b.test', '/une-page', '//youtu.be/dQw4w9WgXcQ', 'ftp://a.test/b'])('écarte tout le bloc avec l’adresse %j', (url) => {
    expect(lire({ ...VIDEO, url })).toBeNull();
  });

  it.each(HORS_DE_STRAPI)('n’accepte un fichier que des médias de Strapi, pas %j', (url) => {
    expect(lire({ ...VIDEO, url: null, fichier: { ...FILM, url } })).toBeNull();
  });

  it.each([{ ...FILM, mime: 'image/webp' }, { ...FILM, mime: null }, [], 'film', 3])('ignore %j, qui n’est pas une vidéo, et prend l’adresse', (fichier) => {
    expect(lire({ ...VIDEO, fichier })).toMatchObject({ video: { type: 'hebergee' } });
  });
});

describe('la lecture d’une galerie', () => {
  it('lit ses images dans l’ordre', () => {
    expect(lire(GALERIE)).toEqual({ type: 'galerie', cle: '4', images: [imageLue(1), imageLue(2), imageLue(3)], legende: 'Les salles.' });
  });

  it('écarte les vidéos et ce qui n’est pas un média', () => {
    expect(lire({ ...GALERIE, legende: null, medias: [FILM, image(1), null, 3, { ...IMAGE, width: null }, image(2)] })).toMatchObject({ images: [imageLue(1), imageLue(2)], legende: null });
  });

  it.each(HORS_DE_STRAPI)('n’accepte que les médias de Strapi, pas %j', (url) => {
    expect(lire({ ...GALERIE, medias: [image(1), { ...IMAGE, url }] })).toMatchObject({ images: [imageLue(1)] });
  });

  it.each([null, [], {}, 'a', [FILM]])('écarte une galerie sans image : %j', (medias) => {
    expect(lire({ ...GALERIE, medias })).toBeNull();
  });
});

describe('un appel à l’action', () => {
  it('montre une carte, sans titre de partie', () => {
    const html = rendre(APPEL);
    expect(html).toContain('carte');
    expect(html).toContain('>On en parle\u00a0?</p>');
    expect(html).toContain('>Sous 24 heures.</p>');
    expect(html).toContain('<a class="bouton" href="/contact-us">Demander un devis</a>');
    expect(html).not.toMatch(/<h\d/);
  });

  it('garde la carte sans bouton', () => {
    const html = rendre({ ...APPEL, lien: 'javascript:alert(1)' });
    expect(html).toContain('carte');
    for (const absent of ['<a', 'javascript', 'Demander un devis']) expect(html).not.toContain(absent);
  });

  it('montre le bouton seul, sans carte', () => {
    const html = rendre({ ...APPEL, titre: null, texte: null });
    expect(html).toContain('class="bouton"');
    for (const absent of ['carte', '<p']) expect(html).not.toContain(absent);
  });
});

describe('une vidéo hébergée ailleurs', () => {
  const html = rendre(VIDEO) ?? '';

  it('annonce l’hébergeur et ce que la lecture charge', () => {
    expect(html).toContain('>YouTube</p>');
    expect(html).toMatch(/<button type="button"[^>]*>.*Lire la vidéo<\/button>/);
    expect(html).toContain('La lecture charge le lecteur de YouTube, qui peut déposer des cookies et recevoir votre adresse IP.');
    expect(html).toContain('La visite.');
    // Le bouton est décrit par l'avis
    expect(html).toContain(`id="${html.match(/aria-describedby="([^"]+)"/)?.[1]}"`);
  });

  it.each([
    ['YouTube', VIDEO.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['Vimeo', 'https://player.vimeo.com/video/76979871?autoplay=1', 'https://vimeo.com/76979871'],
  ])('ne contient rien de %s avant le clic, sauf le lien vers sa page', (nom, url, page) => {
    const attente = rendre({ ...VIDEO, url }) ?? '';
    expect(attente).toMatch(new RegExp(`<a [^>]*>Voir sur ${nom}</a>`));
    expect(attente.match(/https?:[^"]*/g)).toEqual([page]);
    for (const absent of ['<iframe', '<img', '<link', '<script', 'youtube-nocookie', 'ytimg', 'player.vimeo']) expect(attente).not.toContain(absent);
  });

  it('garde le lien sans légende', () => {
    expect(rendre({ ...VIDEO, legende: null })).toContain('Voir sur YouTube');
  });

  it('charge après le clic un lecteur dont l’adresse est la nôtre', () => {
    const lecteur = renderToStaticMarkup(<LecteurHeberge video={{ hebergeur: 'YouTube', id: 'dQw4w9WgXcQ' }} legende="La visite." />);
    expect(lecteur).toMatch(/^<iframe [^>]*><\/iframe>$/);
    expect(lecteur).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1"');
    expect(lecteur).toContain('title="Lecteur YouTube : La visite."');
    // Mot pour mot : un droit de plus, comme allow-top-navigation, ne doit pas passer inaperçu
    for (const attribut of [
      'allow="autoplay; encrypted-media; fullscreen; picture-in-picture"',
      'referrerPolicy="strict-origin-when-cross-origin"',
      'loading="lazy"',
      'sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"',
    ])
      expect(lecteur).toContain(attribut);
    expect(renderToStaticMarkup(<LecteurHeberge video={{ hebergeur: 'Vimeo', id: '76979871' }} legende={null} />)).toContain('title="Lecteur Vimeo"');
  });
});

describe('une autre vidéo', () => {
  it('se lit dans la page quand c’est un fichier de Strapi', () => {
    const html = rendre({ ...VIDEO, fichier: FILM });
    expect(html).toMatch(/<video [^>]*controls=""/);
    expect(html).toContain('preload="metadata"');
    expect(html).toContain(`src="${STRAPI}/uploads/visite.mp4`);
    expect(html).toContain('La visite.');
    for (const absent of ['YouTube', 'autoPlay', '<button']) expect(html).not.toContain(absent);
  });

  it('n’a pas de légende vide', () => {
    expect(rendre({ ...VIDEO, fichier: FILM, legende: null })).not.toContain('<figcaption');
  });

  it('devient un lien ailleurs que chez YouTube et Vimeo', () => {
    const html = rendre({ ...VIDEO, url: 'https://www.replay.test/table-ronde' });
    expect(html).toMatch(/<a [^>]*href="https:\/\/www\.replay\.test\/table-ronde"[^>]*>/);
    expect(html).toContain('Voir la vidéo');
    expect(html).toContain('replay.test');
    for (const absent of ['<iframe', '<button', '<video', 'Voir sur']) expect(html).not.toContain(absent);
  });

  it('n’affiche rien pour une adresse refusée, même avec une légende', () => {
    expect(rendre({ ...VIDEO, url: 'javascript:alert(1)' })).toBeNull();
  });
});

describe('une galerie', () => {
  const de = (nombre: number) => Array.from({ length: nombre }, (_, rang) => image(rang + 1));

  it('d’une image est un bloc Image', () => {
    const html = rendre({ ...GALERIE, medias: [image(1), FILM] });
    expect(html).toBe(rendre({ __component: 'blocs.image', image: image(1), legende: 'Les salles.' }));
  });

  it('de deux images les met côte à côte, sans défilement ni nombre', () => {
    const html = rendre({ ...GALERIE, medias: de(2) });
    expect(html).toContain('class="paire"');
    expect(compter(html, /<img /g)).toBe(2);
    for (const absent of ['tabindex', 'photos']) expect(html).not.toContain(absent);
  });

  it('de cinq images défile au clavier, sous un nom', () => {
    const html = rendre({ ...GALERIE, medias: [...de(2), FILM, ...de(3)] });
    expect(html).toMatch(/<section class="bande" aria-label="Galerie : Les salles\." tabindex="0">/i);
    expect(compter(html, /<img /g)).toBe(5);
    expect(html).toContain('5 photos');
    expect(html).toContain('alt="Salle 2"');
    expect(html).not.toContain('<video');
  });

  it('a un nom et un nombre sans légende', () => {
    const html = rendre({ ...GALERIE, legende: null });
    expect(html).toContain('aria-label="Galerie"');
    expect(html).toContain('3 photos');
  });

  it('demande chaque image à la largeur où elle s’affiche', () => {
    const tailles = (medias: unknown[]) => [...(rendre({ ...GALERIE, medias }) ?? '').matchAll(/ sizes="([^"]*)"/g)].map(([, valeur]) => valeur);
    // Hauteur de 200 px, 27vw puis 460 px ; une image très large s'arrête à la largeur du texte
    expect(tailles([image(1), image(2, { width: 1000, height: 2000 }), image(3, { width: 3000, height: 100 })])).toEqual([
      '(max-width: 740px) 300px, (max-width: 1703px) 41vw, 690px',
      '(max-width: 740px) 100px, (max-width: 1703px) 14vw, 230px',
      '(max-width: 740px) 400px, (max-width: 1703px) 54vw, 920px',
    ]);
    // À deux, chacune a sa part de la largeur du texte
    expect(tailles([image(1), image(2)])).toEqual(['(max-width: 760px) 50vw, 320px', '(max-width: 760px) 50vw, 320px']);
  });
});

it('un article garde ses blocs dans l’ordre, et son sommaire sans eux', () => {
  const article = lireUnArticle({ titre: 'Un article', contenu: [GALERIE, APPEL, { __component: 'blocs.inconnu' }, VIDEO] }, STRAPI);
  const html = article && renderToStaticMarkup(<Article article={article} />);
  const rangs = ['3 photos', 'On en parle\u00a0?</p>', 'Lire la vidéo'].map((repere) => html?.indexOf(repere) ?? -1);
  expect(rangs).not.toContain(-1);
  expect(rangs).toEqual([...rangs].sort((a, b) => a - b));
  expect(html).not.toContain('Dans cet article');
});
