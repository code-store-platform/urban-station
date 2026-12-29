import { composerUnTitre, entreGuillemets, espacesInsecables } from '@/lib/typographie';

it.each([
  ['Bureaux : les critères', 'Bureaux\u00a0: les critères'],
  ['Oui ; non', 'Oui\u00a0; non'],
  ['Pourquoi ?', 'Pourquoi\u00a0?'],
  ['Enfin !', 'Enfin\u00a0!'],
  ['Le « bon » lieu', 'Le «\u00a0bon\u00a0» lieu'],
  ['« Où ? » : ici !', '«\u00a0Où\u00a0?\u00a0»\u00a0: ici\u00a0!'],
])('rend insécables les espaces de %j', (texte, attendu) => {
  expect(espacesInsecables(texte)).toBe(attendu);
});

it.each(['', 'Bien choisir ses bureaux', 'Déjà fait\u00a0: oui', 'https://x', 'Voir https://x ici'])('ne change pas %j', (texte) => {
  expect(espacesInsecables(texte)).toBe(texte);
});

it.each([
  ['au-delà', 'au-\u2060delà'],
  ['Nation-Philidor', 'Nation-\u2060Philidor'],
  ['À-État', 'À-\u2060État'],
  ['Va-t-il au-delà ?', 'Va-\u2060t-\u2060il au-\u2060delà\u00a0?'],
])('garde entier dans un titre le mot composé de %j', (texte, attendu) => {
  expect(composerUnTitre(texte)).toBe(attendu);
});

it.each(['', '-', '-delà', 'au-', 'Paris - Lyon', '2026-12', 'au-\u2060delà'])('ne change pas le titre %j', (texte) => {
  expect(composerUnTitre(texte)).toBe(texte);
});

it.each([
  ['Bien.', '«\u00a0Bien.\u00a0»'],
  ['Il a dit « oui » hier', '«\u00a0Il a dit «\u00a0oui\u00a0» hier\u00a0»'],
  ['Ils disent "oui"', '«\u00a0Ils disent "oui"\u00a0»'],
  ['  Une ligne\nune autre ', '«\u00a0Une ligne\nune autre\u00a0»'],
])('met %j entre guillemets', (texte, attendu) => {
  expect(entreGuillemets(texte)).toBe(attendu);
});

it.each([
  ['  « Bien. » ', '«\u00a0Bien.\u00a0»'],
  ['« Un lieu ».', '«\u00a0Un lieu\u00a0».'],
  ['« Il a dit « oui » »', '«\u00a0Il a dit «\u00a0oui\u00a0»\u00a0»'],
  ['“Un lieu.”', '“Un lieu.”'],
  ['"Un lieu".', '"Un lieu".'],
  ['"Oui" ou "non"', '"Oui" ou "non"'],
])('laisse tels quels les guillemets qui ouvrent déjà %j', (texte, attendu) => {
  expect(entreGuillemets(texte)).toBe(attendu);
});

it.each(['', ' \n '])('n’ajoute pas de guillemets autour de rien : %j', (texte) => {
  expect(entreGuillemets(texte)).toBe('');
});
