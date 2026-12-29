import Link from 'next/link';
import { isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { generateMetadata } from '@/app/[[...chemin]]/page';
import { villeCourte } from '@/components/adresse';
import { Lieu } from '@/components/Lieu';
import { lireUnLieu } from '@/lib/lieu';
import { lireLaPage } from '@/lib/strapi';
import { appels, simulerStrapi } from './reseau';

const CHEMIN = '/lieux/daumesnil';
const STRAPI = 'http://strapi.test:1337';
const ALIAS = { data: [{ contenttype: 'api::lieu.lieu' }] };
const IMAGE = { url: '/uploads/a.webp', alternativeText: 'Un bureau', width: 800, height: 600, mime: 'image/webp' };
const IMAGE_LUE = { url: `${STRAPI}/uploads/a.webp`, alt: 'Un bureau', largeur: 800, hauteur: 600 };
const ADRESSE = { rue: '9 rue Brahms', codePostal: '75012', ville: 'Paris' };
const MINIMUM = { nom: 'Daumesnil', adresse: ADRESSE };
const ligne = (nom: string, typeTransport: string, reste = {}) => ({ nom, numero: nom.split(' ')[1], typeTransport, couleur: '#82DC73', ...reste });

const LIEU = {
  nom: 'Daumesnil',
  adresse: { ...ADRESSE, lienGoogleMaps: 'https://maps.exemple/daumesnil' },
  galerie: [IMAGE, { ...IMAGE, mime: 'video/mp4' }],
  rubriques: [{ nom: 'Bureaux', url_alias: [{ url_path: '/bureaux-a-paris' }] }, { nom: 'Événements' }],
  seo: { metaTitre: 'Titre SEO', metaDescription: 'Description SEO' },
  services: [{ nom: 'Accueil', icone: IMAGE }, { nom: 'Vestiaire', icone: null }],
  stations: [{ nom: 'Nation', lignes: [ligne('RER A', 'rer'), ligne('Métro 6', 'metro', { icone: IMAGE })] }],
  arretsBus: [{ nom: 'Daumesnil', lignes: '29, 46' }],
  parkings: [{ nom: 'Parking', adresse: null }],
  stationsVelib: [{ nom: 'Brahms' }, { nom: null }],
  contenu: [
    {
      __component: 'sections.texte-image',
      texte: [{ type: 'heading', level: 2, children: [{ type: 'text', text: 'Des bureaux' }] }],
      image: IMAGE,
      libelleBouton: 'Parler de mon projet',
      lien: '/contact-us',
    },
    { __component: 'sections.inconnue', titre: 'Invisible' },
    { __component: 'sections.cartes', titre: 'La journée', fond: 'accent', colonnes: 3, cartes: [{ titre: 'Réunion', texte: 'À plusieurs.', image: IMAGE }, { titre: '' }] },
    { __component: 'blocs.citation', texte: 'Bien.' },
    {
      __component: 'sections.selection-lieux',
      titre: 'Autre adresse',
      fond: 'gris',
      lieux: [
        { nom: 'Philidor', url_alias: [{ url_path: '/lieux/philidor' }], adresse: { ...ADRESSE, codePostal: '75020' }, rubriques: [{ nom: 'Bureaux' }] },
        { nom: 'Sans page', url_alias: [] },
      ],
    },
    { __component: 'sections.formulaire', titre: 'On visite ?', texte: 'Notre équipe vous attend.' },
  ],
};

/** Le lieu lu, ou une erreur : la suite du test n'a pas à traiter null. */
function lire(brut: unknown) {
  const lieu = lireUnLieu(brut, STRAPI);
  if (!lieu) throw new Error('Un lieu était attendu');
  return lieu;
}

const rendre = (reste = {}) => renderToStaticMarkup(<Lieu lieu={lire({ ...MINIMUM, ...reste })} />);

/**
 * Les clés présentes deux fois dans une même liste. Le rendu serveur ne les signale pas, seul le navigateur le fait :
 * on parcourt donc l'arbre, en appelant nos composants (ils n'ont pas de hook, contrairement à Link).
 */
function clesEnDouble(noeud: ReactNode): string[] {
  if (Array.isArray(noeud)) {
    const cles = noeud.flatMap((enfant) => (isValidElement(enfant) && enfant.key !== null ? [enfant.key] : []));
    return [...cles.filter((cle, rang) => cles.indexOf(cle) !== rang), ...noeud.flatMap(clesEnDouble)];
  }
  if (!isValidElement<{ children?: ReactNode }>(noeud)) return [];
  const { type, props } = noeud;
  if (typeof type !== 'function' || Object.is(type, Link)) return clesEnDouble(props.children);
  return clesEnDouble((type as (proprietes: object) => ReactNode)(props));
}

describe('la lecture', () => {
  it('lit un lieu publié à son adresse, champ par champ', async () => {
    simulerStrapi(ALIAS, { data: [LIEU] });
    expect(await lireLaPage(CHEMIN)).toEqual({
      type: 'lieu',
      nom: 'Daumesnil',
      adresse: ADRESSE,
      itineraire: { href: 'https://maps.exemple/daumesnil', rel: 'noopener noreferrer' },
      galerie: [IMAGE_LUE],
      rubrique: { nom: 'Bureaux', lien: { href: '/bureaux-a-paris' } },
      metaTitre: 'Titre SEO',
      metaDescription: 'Description SEO',
      imagePartage: null,
      donneesStructurees: null,
      services: [{ nom: 'Accueil', icone: IMAGE_LUE }, { nom: 'Vestiaire', icone: null }],
      dessertes: [
        { station: 'Nation', transport: 'metro', lignes: [{ nom: 'Métro 6', numero: '6', couleur: '#82DC73', icone: IMAGE_LUE }] },
        { station: 'Nation', transport: 'rer', lignes: [{ nom: 'RER A', numero: 'A', couleur: '#82DC73', icone: null }] },
      ],
      arretsBus: [{ nom: 'Daumesnil', lignes: '29, 46' }],
      parkings: [{ nom: 'Parking', adresse: null }],
      stationsVelib: ['Brahms'],
      sections: [
        {
          type: 'texte-image',
          cle: '0',
          noeuds: LIEU.contenu[0]?.texte,
          image: IMAGE_LUE,
          bouton: { libelle: 'Parler de mon projet', lien: { href: '/contact-us' } },
        },
        { type: 'cartes', cle: '2', titre: 'La journée', fond: 'accent', colonnes: 3, cartes: [{ titre: 'Réunion', texte: 'À plusieurs.', image: IMAGE_LUE, bouton: null }] },
        { type: 'citation', cle: '3', texte: 'Bien.', auteur: null, fonction: null },
        {
          type: 'selection-lieux',
          cle: '4',
          titre: 'Autre adresse',
          fond: 'gris',
          lieux: [{ nom: 'Philidor', lien: { href: '/lieux/philidor' }, adresse: { ...ADRESSE, codePostal: '75020' }, image: null, rubriques: ['Bureaux'] }],
        },
        { type: 'formulaire', cle: '5', titre: 'On visite ?', texte: 'Notre équipe vous attend.' },
      ],
    });
    const [, lieu] = appels();
    expect(lieu?.url.pathname).toBe('/api/lieux');
    expect(lieu?.url.searchParams.has('status')).toBe(false);
    expect(lieu?.url.search).not.toContain('*');
  });

  it("répond null quand le lieu n'est pas publié", async () => {
    simulerStrapi(ALIAS, { data: [] });
    expect(await lireLaPage(CHEMIN)).toBeNull();
  });

  it.each([
    ['le nom', { ...MINIMUM, nom: ' ' }],
    ["l'adresse", { nom: 'Daumesnil' }],
    ['la rue', { ...MINIMUM, adresse: { ...ADRESSE, rue: null } }],
    ['le code postal', { ...MINIMUM, adresse: { ...ADRESSE, codePostal: null } }],
    ['la ville', { ...MINIMUM, adresse: { ...ADRESSE, ville: null } }],
  ])('refuse un lieu auquel il manque %s', async (_champ, lieu) => {
    simulerStrapi(ALIAS, { data: [lieu] });
    await expect(lireLaPage(CHEMIN)).rejects.toThrow('Contenu inattendu dans la réponse de Strapi (lieux)');
  });

  it('écarte ce qui est mal formé, et borne le fond et les colonnes', () => {
    const cartes = { __component: 'sections.cartes', fond: 'x" onload="', colonnes: 40, cartes: [{ titre: 'A' }] };
    const lieu = lire({
      ...MINIMUM,
      galerie: 'x',
      services: [null, {}],
      stations: [{ nom: 'Nation', lignes: [ligne('Métro 1', 'metro', { couleur: 'red;position:fixed' }), ligne('X', 'fusée')] }, { nom: 'Sans ligne' }],
      contenu: [cartes, { ...cartes, cartes: [] }, { __component: 'sections.selection-lieux', lieux: null }, 3],
    });
    expect(lieu).toMatchObject({ galerie: [], services: [], rubrique: null, itineraire: null });
    expect(lieu.dessertes).toEqual([{ station: 'Nation', transport: 'metro', lignes: [{ nom: 'Métro 1', numero: '1', couleur: null, icone: null }] }]);
    expect(lieu.sections).toHaveLength(1);
    expect(lieu.sections[0]).toMatchObject({ fond: 'clair', colonnes: 4 });
  });

  it('porte à deux un nombre de colonnes trop petit', () => {
    const lieu = lire({ ...MINIMUM, contenu: [{ __component: 'sections.cartes', colonnes: 0, cartes: [{ titre: 'A' }] }] });
    expect(lieu.sections[0]).toMatchObject({ colonnes: 2 });
  });

  it('garde une couleur à trois chiffres', () => {
    const lieu = lire({ ...MINIMUM, stations: [{ nom: 'Nation', lignes: [ligne('Métro 1', 'metro', { couleur: '#fC0' })] }] });
    expect(lieu.dessertes[0]?.lignes[0]?.couleur).toBe('#fC0');
  });

  it.each(['//exemple.fr', '/\\exemple.fr'])("refuse l'alias %s d'une rubrique et d'un lieu choisi", (url_path) => {
    const url_alias = [{ url_path }];
    const lieu = lire({
      ...MINIMUM,
      rubriques: [{ nom: 'Bureaux', url_alias }],
      contenu: [{ __component: 'sections.selection-lieux', lieux: [{ nom: 'Philidor', url_alias }] }],
    });
    expect(lieu.rubrique).toEqual({ nom: 'Bureaux', lien: null });
    // Le seul lieu choisi est refusé : la section disparaît avec lui
    expect(lieu.sections).toEqual([]);
  });
});

describe('le rendu', () => {
  it('place les services et les accès avant les sections qui concluent la page', () => {
    const html = rendre(LIEU);
    const reperes = ['<h1 class="titreEtSymbole">Daumesnil', 'Des bureaux', 'La journée', 'Bien.', 'Les services', 'venir ?', 'Philidor', 'On visite'];
    const rangs = reperes.map((repere) => html.indexOf(repere));
    expect(rangs).not.toContain(-1);
    expect(rangs).toEqual([...rangs].sort((a, b) => a - b));
    expect(html).not.toContain('Invisible');
    expect(html).toContain('9 rue Brahms, Paris 12ᵉ');
    expect(html).toContain('alt="Ligne 6"');
    expect(html).toContain('aria-label="Ligne A"');
  });

  it("n'affiche aucune partie vide pour un lieu réduit au minimum", () => {
    const html = rendre();
    expect(html).toContain('9 rue Brahms, 75012 Paris');
    for (const absent of ['class="galerie"', 'Les services', 'itinéraire', '<dl>', '<dt>', 'class="bande"']) expect(html).not.toContain(absent);
  });

  it("n'affiche rien pour des listes vides, ni pour une sélection dont aucun lieu n'a de page", () => {
    const vide = rendre();
    expect(rendre({ contenu: [], galerie: [], services: [] })).toBe(vide);
    expect(rendre({ contenu: [{ __component: 'sections.selection-lieux', titre: 'Autre adresse', lieux: [{ nom: 'Sans page' }] }] })).toBe(vide);
  });

  it('invite à une visite dans la bande de contact, seulement si la section est saisie', () => {
    const bande = /<section class="bande"><h2 class="titreEtSymbole">On visite\u00a0\?<svg class="symbole symbole".*?<\/svg><\/h2><div><p>Notre équipe vous attend\.<\/p><a class="bouton" href="\/contact-us">Demander une visite<\/a><a class="telephone telephone" href="tel:0187202020">01 87 20 20 20<\/a><\/div><\/section>/;
    expect(rendre(LIEU)).toMatch(bande);
    expect(rendre()).not.toContain('class="bande"');
  });

  it('écrit en simple texte une rubrique sans lien', () => {
    expect(rendre({ rubriques: [{ nom: 'Bureaux' }] })).toContain('<li>Bureaux</li>');
  });

  it('accepte deux fois la même photo, le même service, la même ligne et le même lieu', () => {
    const metro = ligne('Métro 6', 'metro');
    const philidor = { nom: 'Philidor', url_alias: [{ url_path: '/lieux/philidor' }] };
    const lieu = {
      galerie: [IMAGE, IMAGE],
      services: [{ nom: 'Accueil' }, { nom: 'Accueil' }],
      stations: [{ nom: 'Nation', lignes: [metro, metro] }],
      contenu: [{ __component: 'sections.selection-lieux', lieux: [philidor, philidor] }],
    };
    expect(clesEnDouble(<Lieu lieu={lire({ ...MINIMUM, ...lieu })} />)).toEqual([]);
    const html = rendre(lieu);
    for (const repere of ['alt="Un bureau"', 'Accueil</li>', 'aria-label="Ligne 6"', 'href="/lieux/philidor"']) expect(html.split(repere)).toHaveLength(3);
  });

  it.each(['javascript:alert(1)', '//exemple.fr', 'data:text/html,a'])('ne rend pas le lien refusé %s', (lien) => {
    const html = rendre({
      adresse: { ...ADRESSE, lienGoogleMaps: lien },
      contenu: [
        { __component: 'sections.texte-image', texte: [], libelleBouton: 'Bouton refusé', lien },
        { __component: 'sections.cartes', cartes: [{ titre: 'Carte', libelleBouton: 'Bouton refusé', lien }] },
      ],
    });
    expect(html).toContain('Carte');
    expect(html).not.toContain(lien);
    expect(html).not.toContain('Bouton refusé');
    expect(html).not.toContain('itinéraire');
  });
});

it.each([
  ['75001', 'Paris', 'Paris 1ᵉʳ'],
  ['75020', 'Paris', 'Paris 20ᵉ'],
  ['75116', 'Paris', 'Paris 16ᵉ'],
  ['75021', 'Paris', 'Paris'],
  ['92400', 'Courbevoie', 'Courbevoie'],
])('abrège %s %s en « %s »', (codePostal, ville, attendu) => {
  expect(villeCourte({ rue: '', codePostal, ville })).toBe(attendu);
});

it.each([
  ['le méta-titre', LIEU, { title: 'Titre SEO', description: 'Description SEO' }],
  ['le nom, sans méta-titre', MINIMUM, { title: 'Daumesnil', description: null }],
])("donne à l'onglet %s", async (_cas, lieu, attendu) => {
  simulerStrapi(ALIAS, { data: [lieu] });
  expect(await generateMetadata({ params: Promise.resolve({ chemin: ['lieux', 'daumesnil'] }) })).toMatchObject(attendu);
});
