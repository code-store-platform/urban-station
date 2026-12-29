/** Le remplaçant de tests/css.js accepte n'importe quel nom : ici, chaque classe demandée doit exister dans sa feuille. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const RACINE = resolve(__dirname, '..');
const lister = (extension: string) =>
  ['app', 'components'].flatMap((dossier) =>
    readdirSync(join(RACINE, dossier), { recursive: true, encoding: 'utf8' })
      .filter((nom) => nom.endsWith(extension))
      .map((nom) => join(RACINE, dossier, nom)),
  );

/** Les classes locales d'une feuille : sans les commentaires, les chaînes ni les noms de :global(). */
const lireLesClasses = (feuille: string) =>
  existsSync(feuille)
    ? [...readFileSync(feuille, 'utf8').replace(/\/\*.*?\*\/|'[^']*'|"[^"]*"|:global\([^)]*\)/gs, '').matchAll(/\.([a-z][\w-]*)/gi)].map(([, nom]) => nom ?? '')
    : [];

/** « @/ » part de la racine, le reste du fichier qui importe. */
const trouver = (chemin: string, depuis: string) => (chemin.startsWith('@/') ? join(RACINE, chemin.slice(2)) : join(dirname(depuis), chemin));

/** Les noms qu'un composant demande à ses feuilles et qui n'y sont pas. Un nom calculé, `fond-${fond}`, doit convenir à une classe au moins. */
function chercherLesAbsentes(source: string, fichier: string) {
  const code = source.replace(/^import .*$/gm, '');
  return [...source.matchAll(/import (\w+) from '([^']+\.module\.css)'/g)].flatMap(([, objet = '', chemin = '']) => {
    const classes = lireLesClasses(trouver(chemin, fichier));
    const demandes = [...code.matchAll(new RegExp(`\\b${objet}(?:\\.(\\w+)|\\[(['"\`])(.+?)\\2\\])`, 'g'))].map(([, nom, , calcule]) => nom ?? calcule ?? '');
    return demandes
      .filter((nom) => !classes.some((classe) => new RegExp(`^${nom.replace(/\$\{.+?\}/g, '\\w+')}$`).test(classe)))
      .map((nom) => `${objet}.${nom}`);
  });
}

const composants = lister('.tsx').filter((fichier) => readFileSync(fichier, 'utf8').includes('.module.css'));
const feuilles = lister('.module.css').filter((fichier) => readFileSync(fichier, 'utf8').includes('composes:'));
const nommer = (fichier: string): [string, string] => [relative(RACINE, fichier), fichier];

it('repère un nom absent, écrit ou calculé', () => {
  const source = `import commun from './commun.module.css';
    commun.colonne; commun.colone; commun[\`fond-\${fond}\`]; commun[\`fonds-\${fond}\`]; commun.bouton;`;
  expect(chercherLesAbsentes(source, join(RACINE, 'components/Exemple.tsx'))).toEqual(['commun.colone', `commun.fonds-\${fond}`, 'commun.bouton']);
});

it.each(composants.map(nommer))('%s ne demande que des classes qui existent', (_nom, fichier) => {
  expect(chercherLesAbsentes(readFileSync(fichier, 'utf8'), fichier)).toEqual([]);
});

it.each(feuilles.map(nommer))('%s ne compose que des classes qui existent', (_nom, fichier) => {
  const absentes = [...readFileSync(fichier, 'utf8').matchAll(/composes: ([^;]+) from '([^']+)'/g)].flatMap(([, noms = '', chemin = '']) => {
    const classes = lireLesClasses(trouver(chemin, fichier));
    return noms.split(' ').filter((nom) => !classes.includes(nom));
  });
  expect(absentes).toEqual([]);
});
