import { distanceEnMetres, enSlug, estLocalise, normaliser, sansAccents } from '../src/outils';

describe('textes', () => {
  it.each([
    ['Été', 'ete'],
    ['ÇA où', 'ca ou'],
    ['', ''],
  ])('sansAccents(%j)', (texte, attendu) => {
    expect(sansAccents(texte)).toBe(attendu);
  });

  it.each([
    ["L'Été à Paris 12e", 'l-ete-a-paris-12e'],
    ['Œuvre & cæcum', 'oeuvre-caecum'],
    ['  --Déjà--  ', 'deja'],
    ['!?', ''],
    ['', ''],
  ])('enSlug(%j)', (texte, attendu) => {
    expect(enSlug(texte)).toBe(attendu);
  });

  it('normaliser donne la même forme à deux écritures du même nom', () => {
    expect(normaliser('Gare-du-Nord')).toBe('gare du nord');
    expect(normaliser(' gare  du NORD ')).toBe('gare du nord');
  });

  it('normaliser accepte un nom absent', () => {
    expect(normaliser()).toBe('');
  });
});

describe('positions', () => {
  const NOTRE_DAME = { latitude: 48.853, longitude: 2.3499 };
  const TOUR_EIFFEL = { latitude: 48.8584, longitude: 2.2945 };

  it('estLocalise accepte une position complète, zéro compris', () => {
    expect(estLocalise(NOTRE_DAME)).toBe(true);
    expect(estLocalise({ latitude: 0, longitude: 0 })).toBe(true);
  });

  it.each([[null], [undefined], [{}], [{ latitude: 48.8 }], [{ latitude: 48.8, longitude: null }], [{ latitude: Number.NaN, longitude: 2 }]])(
    'estLocalise refuse %j',
    (position) => {
      expect(estLocalise(position)).toBe(false);
    }
  );

  it('distanceEnMetres vaut zéro entre deux points identiques', () => {
    expect(distanceEnMetres(NOTRE_DAME, NOTRE_DAME)).toBe(0);
  });

  it('distanceEnMetres mesure la même distance dans les deux sens', () => {
    const distance = distanceEnMetres(NOTRE_DAME, TOUR_EIFFEL);
    expect(distance).toBeGreaterThan(4050);
    expect(distance).toBeLessThan(4150);
    expect(distanceEnMetres(TOUR_EIFFEL, NOTRE_DAME)).toBe(distance);
  });

  it('distanceEnMetres compte 111 km par degré de latitude', () => {
    expect(distanceEnMetres({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 })).toBe(111195);
  });
});
