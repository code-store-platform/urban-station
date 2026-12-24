import { composerUnTitre, espacesInsecables } from '@/lib/typographie';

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
