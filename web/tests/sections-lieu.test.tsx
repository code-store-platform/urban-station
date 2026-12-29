/** Les chiffres, les arguments et les témoignages de la page d'un lieu. */
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { Lieu } from '@/components/Lieu';
import { lireUnLieu, PARAMETRES_LIEU } from '@/lib/lieu';

const STRAPI = 'http://strapi.test:1337';
const IMAGE = { url: '/uploads/a.webp', alternativeText: 'Une image', width: 400, height: 200, mime: 'image/webp' };
const IMAGE_LUE = { url: `${STRAPI}/uploads/a.webp`, alt: 'Une image', largeur: 400, hauteur: 200 };
const PICTO = { ...IMAGE, url: '/uploads/picto.svg', mime: 'image/svg+xml' };

const CHIFFRE = { valeur: '2 400', unite: 'm²', libelle: 'de bureaux', source: 'Relevé interne' };
const ARGUMENT = { icone: PICTO, titre: 'Un bureau prêt à vivre', texte: 'Mobilier et Wi-Fi inclus.' };
const TEMOIGNAGE = {
  citation: 'Un réel plaisir.',
  auteur: 'Claire J.',
  fonction: 'Directrice',
  entreprise: 'Atelier Nord',
  note: 4,
  dateTemoignage: '2026-03-31',
  photo: IMAGE,
  logoEntreprise: { ...IMAGE, url: '/uploads/logo.webp' },
  accordPublication: true,
  noteInterne: 'Ne pas diffuser',
};
const REDUIT = { citation: 'Bien.', auteur: 'Marc D.', accordPublication: true };

const chiffres = (liste: unknown, reste = {}) => ({ __component: 'sections.chiffres-cles', titre: 'En chiffres', fond: 'gris', chiffres: liste, ...reste });
const args = (liste: unknown, reste = {}) => ({ __component: 'sections.arguments', titre: 'Tout est prêt', fond: 'gris', arguments: liste, ...reste });
const temoignages = (liste: unknown, reste = {}) => ({ __component: 'sections.temoignages', titre: 'Ils en parlent', fond: 'gris', temoignages: liste, ...reste });

function lireLeLieu(...contenu: unknown[]) {
  const lieu = lireUnLieu({ nom: 'Daumesnil', adresse: { rue: '9 rue Brahms', codePostal: '75012', ville: 'Paris' }, contenu }, STRAPI);
  if (!lieu) throw new Error('Un lieu était attendu');
  return lieu;
}
const lire = (section: unknown) => lireLeLieu(section).sections;
const rendre = (section: unknown) => renderToStaticMarkup(<Lieu lieu={lireLeLieu(section)} />);
const compter = (html: string, motif: string) => html.split(motif).length - 1;
const repeter = (nombre: number, element: object) => Array.from({ length: nombre }, () => element);

describe('la lecture', () => {
  it('lit des chiffres, sans leur source', () => {
    expect(lire(chiffres([CHIFFRE, { valeur: '12', libelle: 'salles' }, { valeur: '7', unite: null, libelle: 'jours' }]))).toEqual([
      {
        type: 'chiffres-cles',
        cle: '0',
        titre: 'En chiffres',
        fond: 'gris',
        chiffres: [
          { valeur: '2 400', unite: 'm²', libelle: 'de bureaux' },
          { valeur: '12', unite: null, libelle: 'salles' },
          { valeur: '7', unite: null, libelle: 'jours' },
        ],
      },
    ]);
  });

  it('lit des arguments', () => {
    expect(lire(args([ARGUMENT, { titre: 'Seul' }, { titre: 'Vide', texte: null, icone: null }]))).toEqual([
      {
        type: 'arguments',
        cle: '0',
        titre: 'Tout est prêt',
        fond: 'gris',
        arguments: [
          { icone: { ...IMAGE_LUE, url: `${STRAPI}/uploads/picto.svg` }, titre: 'Un bureau prêt à vivre', texte: 'Mobilier et Wi-Fi inclus.' },
          { icone: null, titre: 'Seul', texte: null },
          { icone: null, titre: 'Vide', texte: null },
        ],
      },
    ]);
  });

  it('lit des témoignages, sans leur note interne', () => {
    const vide = { fonction: null, entreprise: null, note: null, date: null, photo: null, logo: null };
    const nuls = { ...REDUIT, fonction: null, entreprise: null, note: null, dateTemoignage: null, photo: null, logoEntreprise: null };
    expect(lire(temoignages([TEMOIGNAGE, REDUIT, nuls]))).toEqual([
      {
        type: 'temoignages',
        cle: '0',
        titre: 'Ils en parlent',
        fond: 'gris',
        temoignages: [
          {
            citation: 'Un réel plaisir.',
            auteur: 'Claire J.',
            fonction: 'Directrice',
            entreprise: 'Atelier Nord',
            note: 4,
            date: '2026-03-31',
            photo: IMAGE_LUE,
            logo: { ...IMAGE_LUE, url: `${STRAPI}/uploads/logo.webp` },
          },
          { citation: 'Bien.', auteur: 'Marc D.', ...vide },
          { citation: 'Bien.', auteur: 'Marc D.', ...vide },
        ],
      },
    ]);
  });

  /** L'entrée valable de chaque liste : elle se distingue de celles à écarter. */
  const GARDE = {
    chiffre: { ...CHIFFRE, valeur: 'gardé' },
    argument: { ...ARGUMENT, titre: 'gardé' },
    temoignage: { ...TEMOIGNAGE, citation: 'gardé' },
  };

  it.each([
    ['un chiffre sans valeur', chiffres([{ ...CHIFFRE, valeur: ' ' }, GARDE.chiffre])],
    ['un chiffre sans libellé', chiffres([{ ...CHIFFRE, libelle: null }, GARDE.chiffre])],
    ['un argument sans titre', args([{ ...ARGUMENT, titre: '' }, GARDE.argument])],
    ['un témoignage sans citation', temoignages([{ ...TEMOIGNAGE, citation: null }, GARDE.temoignage])],
    ['un témoignage sans auteur', temoignages([{ ...TEMOIGNAGE, auteur: ' ' }, GARDE.temoignage])],
    ['un témoignage mal formé', temoignages([null, 3, 'x', [], GARDE.temoignage])],
    ['un témoignage sans accord', temoignages([{ ...TEMOIGNAGE, accordPublication: false }, GARDE.temoignage])],
    ['un témoignage dont l’accord est null', temoignages([{ ...TEMOIGNAGE, accordPublication: null }, GARDE.temoignage])],
    ['un témoignage dont l’accord est absent', temoignages([{ ...TEMOIGNAGE, accordPublication: undefined }, GARDE.temoignage])],
    ['un témoignage dont l’accord n’est pas un booléen', temoignages([{ ...TEMOIGNAGE, accordPublication: 'true' }, { ...TEMOIGNAGE, accordPublication: 1 }, GARDE.temoignage])],
  ])('écarte %s et garde les autres', (_cas, section) => {
    const [lue] = lire(section);
    if (lue?.type === 'chiffres-cles') expect(lue.chiffres.map(({ valeur }) => valeur)).toEqual(['gardé']);
    else if (lue?.type === 'arguments') expect(lue.arguments.map(({ titre }) => titre)).toEqual(['gardé']);
    else if (lue?.type === 'temoignages') expect(lue.temoignages.map(({ citation }) => citation)).toEqual(['gardé']);
    else throw new Error('Une section était attendue');
  });

  it.each([null, undefined, [], 'x', {}, [{}], [{ ...TEMOIGNAGE, accordPublication: false }]])('écarte une section où rien ne sert : %j', (liste) => {
    expect(lire(chiffres(liste))).toEqual([]);
    expect(lire(args(liste))).toEqual([]);
    expect(lire(temoignages(liste))).toEqual([]);
  });

  it.each([
    ['sombre', 'sombre'],
    [null, 'clair'],
    ['x" onload="', 'clair'],
  ])('lit le fond %j comme « %s »', (fond, attendu) => {
    for (const section of [chiffres([CHIFFRE], { fond }), args([ARGUMENT], { fond }), temoignages([TEMOIGNAGE], { fond })]) {
      expect(lire(section)[0]).toMatchObject({ fond: attendu });
    }
  });

  it.each(['https://ailleurs.test/uploads/a.webp', '/admin/a.webp', '/uploads/../admin/a.webp', 'javascript:alert(1)', null])('écarte l’image %j, pas l’élément', (url) => {
    const image = { ...IMAGE, url };
    expect(lire(args([{ ...ARGUMENT, icone: image }]))).toMatchObject([{ arguments: [{ icone: null, titre: ARGUMENT.titre }] }]);
    expect(lire(temoignages([{ ...TEMOIGNAGE, photo: image, logoEntreprise: image }]))).toMatchObject([{ temoignages: [{ photo: null, logo: null, auteur: 'Claire J.' }] }]);
  });

  it.each([0, 6, -1, 4.5, '4', null, Number.NaN])('écarte la note %j', (note) => {
    expect(lire(temoignages([{ ...TEMOIGNAGE, note }]))).toMatchObject([{ temoignages: [{ note: null }] }]);
  });

  it.each([1, 5])('garde la note %d', (note) => {
    expect(lire(temoignages([{ ...TEMOIGNAGE, note }]))).toMatchObject([{ temoignages: [{ note }] }]);
  });

  it('écarte une date illisible', () => {
    expect(lire(temoignages([{ ...TEMOIGNAGE, dateTemoignage: 'hier' }]))).toMatchObject([{ temoignages: [{ date: null }] }]);
  });
});

describe('les champs demandés à Strapi', () => {
  /** Les valeurs demandées sous une section, par chemin sans le rang final. */
  function demander(nom: string) {
    const debut = `populate[contenu][on][sections.${nom}]`;
    const champs: Record<string, string[]> = {};
    for (const [cle, valeur] of PARAMETRES_LIEU.filter(([cle]) => cle.startsWith(debut))) {
      const chemin = cle.slice(debut.length).replace(/\[\d+\]$/, '');
      champs[chemin] = [...(champs[chemin] ?? []), valeur];
    }
    return champs;
  }
  const CHAMPS_IMAGE = ['url', 'alternativeText', 'width', 'height', 'mime'];

  it('sont nommés un par un', () => {
    expect(demander('chiffres-cles')).toEqual({ '[fields]': ['titre', 'fond'], '[populate][chiffres][fields]': ['valeur', 'unite', 'libelle'] });
    expect(demander('arguments')).toEqual({
      '[fields]': ['titre', 'fond'],
      '[populate][arguments][fields]': ['titre', 'texte'],
      '[populate][arguments][populate][icone][fields]': CHAMPS_IMAGE,
    });
    expect(demander('temoignages')).toEqual({
      '[fields]': ['titre', 'fond'],
      '[populate][temoignages][fields]': ['citation', 'auteur', 'fonction', 'entreprise', 'note', 'dateTemoignage', 'accordPublication'],
      '[populate][temoignages][populate][photo][fields]': CHAMPS_IMAGE,
      '[populate][temoignages][populate][logoEntreprise][fields]': CHAMPS_IMAGE,
    });
  });

  it.each(['noteInterne', 'source', '*'])('ne contiennent pas %s', (nom) => {
    expect(PARAMETRES_LIEU.flat().filter((texte) => texte === nom || texte.includes(`[${nom}]`))).toEqual([]);
  });
});

describe('les chiffres', () => {
  it.each([2, 3, 4, 5, 6])('sont une liste qui annonce son nombre, %d, aux styles', (nombre) => {
    const html = rendre(chiffres(repeter(nombre, CHIFFRE)));
    expect(html).toContain(`<ul role="list" data-nombre="${nombre}">`);
    expect(compter(html, '<li>')).toBeGreaterThanOrEqual(nombre);
    expect(compter(html, 'class="valeur"')).toBe(nombre);
  });

  // Strapi en demande de deux à six : hors de ces bornes, ce sont des colonnes ordinaires, sans mise en page propre
  it.each([1, 7])('s’affichent aussi à %d, en colonnes ordinaires', (nombre) => {
    const html = rendre(chiffres(repeter(nombre, CHIFFRE)));
    expect(html).toContain(`<ul role="list" data-nombre="${nombre}"><li><p class="valeur">`);
    expect(compter(html, 'class="valeur"')).toBe(nombre);
    expect(readFileSync('components/SectionChiffres.module.css', 'utf8')).not.toContain(`data-nombre="${nombre}"`);
  });

  it('portent leur unité, sans couper un nombre', () => {
    expect(rendre(chiffres([CHIFFRE]))).toContain('<p class="valeur">2\u00a0400 <span class="unite">m²</span></p><p class="libelle">de bureaux</p>');
  });

  it("n'ont pas d'unité vide", () => {
    const html = rendre(chiffres([{ valeur: '12', libelle: 'salles' }]));
    expect(html).toContain('<p class="valeur">12</p><p class="libelle">salles</p>');
    expect(html).not.toContain('unite');
  });

  it('ont un titre, ou aucun', () => {
    expect(rendre(chiffres([CHIFFRE]))).toMatch(/<section class="chiffres fond-gris"><h2 class="titreEtSymbole">En chiffres<svg/);
    expect(rendre(chiffres([CHIFFRE], { titre: null }))).toContain('<section class="chiffres fond-gris"><ul');
  });

  it("n'affichent jamais leur source", () => {
    expect(rendre(chiffres([CHIFFRE]))).not.toContain('Relevé interne');
  });
});

describe('les arguments', () => {
  const NU = { titre: 'Sans icône' };

  it('portent leur icône, décorative, leur titre et leur texte', () => {
    const html = rendre(args([ARGUMENT]));
    expect(html).toContain('<section class="arguments fond-gris"><h2>Tout est prêt</h2><ul class="avecIcones" role="list">');
    expect(html).toMatch(/<li><img [^>]*alt=""[^>]*\/><div><h3>Un bureau prêt à vivre<\/h3><p>Mobilier et Wi-Fi inclus\.<\/p><\/div><\/li>/);
    // Comme les icônes des services : un SVG n'est pas redimensionné par Next.js
    expect(html).toContain(`src="${STRAPI}/uploads/picto.svg"`);
  });

  it('gardent la colonne des icônes dès que l’un en a une', () => {
    const html = rendre(args([NU, ARGUMENT]));
    expect(html).toContain('<ul class="avecIcones" role="list"><li><div><h3>Sans icône</h3></div></li>');
  });

  it("n'ont pas de colonne d'icônes si aucun n'en a", () => {
    const html = rendre(args([NU, NU]));
    expect(html).toContain('<ul role="list"><li><div><h3>Sans icône</h3></div></li>');
    expect(html).not.toContain('<img');
  });

  it('posent leur icône sur une pastille que donne le fond sombre, et lui seul', () => {
    const fonds = [...readFileSync('components/commun.module.css', 'utf8').matchAll(/:where\(\.fond-(\w+)\) \{([^}]*)\}/g)];
    expect(fonds.map(([, fond]) => fond)).toEqual(['clair', 'gris', 'sombre', 'accent']);
    expect(fonds.filter(([, , regles]) => regles?.includes('--pastille:')).map(([, fond]) => fond)).toEqual(['sombre']);
    const [clair, sombre] = ['clair', 'sombre'].map((fond) => rendre(args([ARGUMENT, NU], { fond })));
    expect(sombre).toBe(clair?.replace('fond-clair', 'fond-sombre'));
  });

  it('se passent de titre de section', () => {
    expect(rendre(args([NU], { titre: null }))).toContain('<section class="arguments fond-gris"><ul');
  });
});

describe('les témoignages', () => {
  const nommer = (nombre: number) => Array.from({ length: nombre }, (_, rang) => ({ ...REDUIT, auteur: `Auteur ${rang}` }));

  it('montre un témoignage seul en grand', () => {
    const html = rendre(temoignages(nommer(1)));
    expect(html).toMatch(/<h2 class="titreEtSymbole">Ils en parlent<\/h2><div class="seul"><svg class="symbole symbole"[^>]*aria-hidden="true">.*?<\/svg><figure><blockquote>«\u00a0Bien\.\u00a0»<\/blockquote><figcaption/);
    expect(html).not.toContain('tabindex');
    expect(html).not.toContain('colonnes-');
  });

  it('réduit une longue citation seule', () => {
    const citation = (longueur: number) => temoignages([{ ...REDUIT, citation: 'a'.repeat(longueur) }]);
    expect(rendre(citation(160))).toContain('<div class="seul">');
    expect(rendre(citation(161))).toContain('<div class="seul long">');
  });

  it.each([2, 3])('en montre %d en cartes', (nombre) => {
    const html = rendre(temoignages(nommer(nombre)));
    expect(html).toMatch(new RegExp(`<ul class="[^"]*\\bcolonnes-${nombre}\\b[^"]*" role="list"><li><figure>`));
    expect(compter(html, '<figure>')).toBe(nombre);
    expect(html).not.toContain('tabindex');
  });

  it.each([4, 5])('en montre %d dans une bande qui défile au clavier', (nombre) => {
    const html = rendre(temoignages(nommer(nombre)));
    expect(html).toMatch(/<section class="bande" aria-label="Ils en parlent" tabindex="0"><ul class="[^"]*" role="list"><li><figure>/i);
    expect(compter(html, '<figure>')).toBe(nombre);
    expect(html).not.toContain('colonnes-');
  });

  it('nomme la bande même sans titre de section', () => {
    expect(rendre(temoignages(nommer(4), { titre: null }))).toContain('aria-label="Témoignages"');
  });

  it.each([1, 2, 5])('écrit la note en toutes lettres et cache ses étoiles, avec %d témoignages', (nombre) => {
    const html = rendre(temoignages(repeter(nombre, TEMOIGNAGE)));
    expect(html).toMatch(/<p class="note"><svg [^>]*aria-hidden="true"[^>]*>.*?<\/svg>4\/5<\/p>/);
    expect(compter(html, '4/5')).toBe(nombre);
    // Quatre étoiles pleines, une vide
    expect(html.match(/<p class="note">.*?<\/p>/)?.[0].match(/fill="none"/g)).toHaveLength(1);
  });

  it.each([1, 2, 5])("n'affiche rien pour ce qui manque, avec %d témoignages", (nombre) => {
    const html = rendre(temoignages(repeter(nombre, REDUIT)));
    for (const absent of ['/5', 'class="note"', 'class="haut"', '<img', '<time', '<span']) expect(html).not.toContain(absent);
    expect(compter(html, 'Marc D.')).toBe(nombre);
  });

  it.each([
    [{ fonction: 'Directrice', entreprise: 'Atelier Nord' }, '<span>Directrice, Atelier Nord</span>'],
    [{ fonction: 'Directrice' }, '<span>Directrice</span>'],
    [{ entreprise: 'Atelier Nord' }, '<span>Atelier Nord</span>'],
  ])('signe avec %j', (reste, attendu) => {
    expect(rendre(temoignages([{ ...REDUIT, ...reste }, REDUIT]))).toContain(`<strong>Marc D.</strong>${attendu}`);
  });

  it('donne le mois et l’année, sans décalage de fuseau', () => {
    expect(rendre(temoignages([{ ...REDUIT, dateTemoignage: '2026-03-01' }]))).toContain('<time dateTime="2026-03">mars 2026</time>');
  });

  it('montre la photo et le logo, décoratifs quand un texte dit la même chose', () => {
    const html = rendre(temoignages([TEMOIGNAGE, REDUIT]));
    expect(html).toMatch(/<img [^>]*alt=""[^>]*class="portrait"/);
    expect(html).toMatch(/<img [^>]*alt=""[^>]*class="logo"/);
    expect(rendre(temoignages([{ ...TEMOIGNAGE, entreprise: null }]))).toMatch(/<img [^>]*alt="Une image"[^>]*class="logo"/);
  });

  it('ne double pas les guillemets déjà saisis', () => {
    expect(rendre(temoignages([{ ...REDUIT, citation: '« Bien. »' }]))).toContain('<blockquote>«\u00a0Bien.\u00a0»</blockquote>');
  });

  it("n'affiche jamais la note interne ni un témoignage sans accord", () => {
    const html = rendre(temoignages([TEMOIGNAGE, { ...REDUIT, auteur: 'Sans accord', accordPublication: false }]));
    expect(html).toContain('Claire J.');
    expect(html).not.toContain('Ne pas diffuser');
    expect(html).not.toContain('Sans accord');
  });

  it('échappe un texte qui ressemble à du HTML', () => {
    const html = rendre(temoignages([{ ...REDUIT, citation: '<script>alert(1)</script>', auteur: '<b>A</b>' }]));
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
  });
});

it('accepte deux fois le même élément, et garde l’ordre de Strapi avant le formulaire', () => {
  const html = renderToStaticMarkup(
    <Lieu lieu={lireLeLieu(chiffres([CHIFFRE, CHIFFRE]), args([ARGUMENT, ARGUMENT]), temoignages([REDUIT, REDUIT]), { __component: 'sections.formulaire', titre: 'On visite ?' })} />,
  );
  const rangs = ['En chiffres', 'Tout est prêt', 'Ils en parlent', 'On visite'].map((repere) => html.indexOf(repere));
  expect(rangs).not.toContain(-1);
  expect(rangs).toEqual([...rangs].sort((a, b) => a - b));
});
