import type { Bloc } from '@/lib/contenu';
import { lireLeSommaire, tempsDeLecture } from '@/lib/sommaire';

const texte = (text: string, styles = {}) => ({ type: 'text', text, ...styles });
const paragraphe = (text: string) => ({ type: 'paragraph', children: [texte(text)] });
const titre = (level: number, ...children: unknown[]) => ({ type: 'heading', level, children });
const h2 = (text: string) => titre(2, texte(text));
const blocDeTexte = (...noeuds: unknown[]): Bloc => ({ type: 'texte-riche', cle: '0', noeuds });

const IMAGE: Bloc = { type: 'image', cle: '1', image: { url: '/a.webp', alt: '', largeur: 800, hauteur: 600 }, legende: 'Une légende' };
const CITATION: Bloc = { type: 'citation', cle: '2', texte: 'Une citation', auteur: null, fonction: null };

const lire = (...blocs: Bloc[]) => [...lireLeSommaire(blocs).values()];
const ancres = (...titres: string[]) => lire(blocDeTexte(...titres.map(h2))).map(({ ancre }) => ancre);
const mots = (nombre: number) => Array(nombre).fill('mot').join(' ');

describe('le sommaire', () => {
  it('garde les seuls h2, dans l’ordre, d’un bloc à l’autre', () => {
    const blocs = [blocDeTexte(paragraphe('Début'), h2('Un'), titre(3, texte('Détail'))), IMAGE, CITATION, blocDeTexte(h2('Deux'), h2('Trois'))];
    expect(lire(...blocs)).toEqual([
      { ancre: 'un', titre: 'Un' },
      { ancre: 'deux', titre: 'Deux' },
      { ancre: 'trois', titre: 'Trois' },
    ]);
  });

  it('compte comme h2 un titre de niveau 1, que la page rend en h2', () => {
    expect(lire(blocDeTexte(titre(1, texte('Un'))))).toEqual([{ ancre: 'un', titre: 'Un' }]);
  });

  it('associe chaque entrée au nœud de son titre', () => {
    const [premier, second] = [h2('Un'), h2('Un')];
    const sommaire = lireLeSommaire([blocDeTexte(premier), blocDeTexte(second)]);
    expect(sommaire.get(premier)?.ancre).toBe('un');
    expect(sommaire.get(second)?.ancre).toBe('un-2');
  });

  it('lit le texte d’un titre qui contient un lien et du gras', () => {
    const lien = { type: 'link', url: '/bastille', children: [texte('la '), texte('Bastille', { bold: true })] };
    expect(lire(blocDeTexte(titre(2, texte('Voir '), lien, texte(' de près'))))).toEqual([
      { ancre: 'voir-la-bastille-de-pres', titre: 'Voir la Bastille de près' },
    ]);
  });

  it.each([
    ['1. Bastille – L’espace lumineux au cœur d’un site historique', '1-bastille-l-espace-lumineux-au-coeur-d-un-site-historique'],
    ['  Où aller ?  ', 'ou-aller'],
    ['Paris 12ᵉ : 104 m²', 'paris-12e-104-m2'],
    ['"><script>', 'script'],
  ])('tire de %j une ancre sans accent, espace ni ponctuation', (saisi, attendu) => {
    expect(ancres(saisi)).toEqual([attendu]);
  });

  it('donne des ancres différentes à des titres identiques', () => {
    expect(ancres('Accès', 'Accès', 'Accès')).toEqual(['acces', 'acces-2', 'acces-3']);
    expect(ancres('Accès 2', 'Accès', 'Accès')).toEqual(['acces-2', 'acces', 'acces-3']);
  });

  it('ne reprend pas l’identifiant du contenu de la page', () => {
    expect(ancres('Contenu')).toEqual(['contenu-2']);
  });

  it('se termine par les parties qui suivent le texte, dont l’ancre est réservée', () => {
    const partie = { ancre: 'a-retenir', titre: 'À retenir' };
    expect([...lireLeSommaire([blocDeTexte(h2('À retenir'), h2('???'))], [partie]).values()]).toEqual([
      { ancre: 'a-retenir-2', titre: 'À retenir' },
      { ancre: 'section-2', titre: '???' },
      partie,
    ]);
    expect(ancres('À retenir')).toEqual(['a-retenir']);
  });

  it('écarte un titre vide, et donne une ancre de secours à un titre sans lettre', () => {
    expect(lire(blocDeTexte(h2('Un'), h2(''), h2('  '), titre(2), h2('Deux'), h2('???')))).toEqual([
      { ancre: 'un', titre: 'Un' },
      { ancre: 'deux', titre: 'Deux' },
      { ancre: 'section-3', titre: '???' },
    ]);
  });

  it('est vide sans h2', () => {
    expect(lire()).toEqual([]);
    expect(lire(IMAGE, CITATION, blocDeTexte(paragraphe('Texte'), titre(3, texte('Détail')), null, 'x'))).toEqual([]);
  });
});

describe('le temps de lecture', () => {
  it.each([
    [1, 1],
    [199, 1],
    [200, 1],
    [201, 2],
  ])('pour %i mots, donne %i min', (nombre, minutes) => {
    expect(tempsDeLecture([blocDeTexte(paragraphe(mots(nombre)))])).toBe(minutes);
  });

  it('est nul sans aucun mot', () => {
    expect(tempsDeLecture([])).toBeNull();
    expect(tempsDeLecture([IMAGE, CITATION, blocDeTexte(paragraphe(' '), paragraphe('?'))])).toBeNull();
  });

  it('additionne les blocs, sépare les éléments d’une liste et ne compte pas la ponctuation isolée', () => {
    const element = (text: string) => ({ type: 'list-item', children: [texte(text)] });
    const liste = { type: 'list', format: 'unordered', children: Array(100).fill(element('mot')) };
    expect(tempsDeLecture([blocDeTexte(liste), blocDeTexte(paragraphe(`${mots(100)} : ?`))])).toBe(1);
    expect(tempsDeLecture([blocDeTexte(liste), blocDeTexte(paragraphe(mots(101)))])).toBe(2);
  });

  it('ne coupe pas un mot en partie en gras', () => {
    const paragrapheStyle = { type: 'paragraph', children: [texte(mots(200)), texte('s', { bold: true })] };
    expect(tempsDeLecture([blocDeTexte(paragrapheStyle)])).toBe(1);
  });
});

describe('les cas limites du sommaire', () => {
  it('écarte un titre fait de caractères invisibles', () => {
    expect(lire(blocDeTexte(h2('\u200b'), h2('\u00a0\u00a0'), h2(' \u200b\u2060\ufeff\u00ad '), h2('Un')))).toEqual([{ ancre: 'un', titre: 'Un' }]);
  });

  it('limite une ancre à 80 caractères, sans couper un mot', () => {
    const [ancre] = ancres('Mot '.repeat(30));
    expect(ancre).toBe(Array(20).fill('mot').join('-'));
    // Le trait d'union suit exactement le 80e caractère : rien de plus n'est retiré
    expect(ancres(`${'a'.repeat(80)} b`)).toEqual(['a'.repeat(80)]);
    expect(ancres(`${'a'.repeat(78)} bcd`)).toEqual(['a'.repeat(78)]);
  });

  it('coupe un mot plus long que la limite', () => {
    expect(ancres('a'.repeat(200))).toEqual(['a'.repeat(80)]);
  });

  it('garde des ancres uniques et courtes après la coupe', () => {
    const obtenues = ancres(`${'mot '.repeat(30)}un`, `${'mot '.repeat(30)}deux`, 'a'.repeat(90), 'a'.repeat(91));
    expect(new Set(obtenues).size).toBe(4);
    for (const ancre of obtenues) expect(ancre).toMatch(/^(?=.{1,80}$)[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('ne reprend pas le texte d’un nœud que la page n’affiche pas', () => {
    const inconnu = { type: 'inconnu', children: [texte(' caché')] };
    const elementSansListe = { type: 'list-item', children: [texte(' perdu')] };
    expect(lire(blocDeTexte(titre(2, texte('Visible'), inconnu, elementSansListe), titre(2, inconnu)))).toEqual([{ ancre: 'visible', titre: 'Visible' }]);
    expect(tempsDeLecture([blocDeTexte(inconnu)])).toBeNull();
  });

  it('écrit « ae » pour « æ »', () => {
    expect(ancres('Curriculum vitæ')).toEqual(['curriculum-vitae']);
  });

  it('ignore un titre placé dans une citation', () => {
    expect(lire(blocDeTexte({ type: 'quote', children: [h2('Cité')] }))).toEqual([]);
  });
});
