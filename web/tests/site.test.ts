import robots, { dynamic } from '@/app/robots';
import { estIndexable, lireLAdresseDuSite } from '@/lib/site';
import { SITE } from './reseau';

const FERMEES = [undefined, '', 'true', 'OUI', 'oui ', 'non'];

function regler(valeur: string | undefined) {
  if (valeur === undefined) delete process.env.INDEXATION;
  else process.env.INDEXATION = valeur;
}

describe("l'adresse du site", () => {
  it.each([SITE, `${SITE}/`])('se lit sans barre finale : %s', (adresse) => {
    process.env.SITE_URL = adresse;
    expect(lireLAdresseDuSite()).toBe(SITE);
  });

  it('garde le port', () => {
    process.env.SITE_URL = 'http://localhost:3100';
    expect(lireLAdresseDuSite()).toBe('http://localhost:3100');
  });

  it('nomme la variable absente', () => {
    delete process.env.SITE_URL;
    expect(lireLAdresseDuSite).toThrow("Variable d'environnement absente ou invalide : SITE_URL");
  });

  it.each(['', 'site.test', 'mailto:a@site.test', 'ftp://site.test', `${SITE}/chemin`, `${SITE}/?a=1`])('refuse « %s »', (adresse) => {
    process.env.SITE_URL = adresse;
    expect(lireLAdresseDuSite).toThrow("Variable d'environnement absente ou invalide : SITE_URL");
  });
});

describe("l'indexation", () => {
  it("n'est ouverte que par « oui »", () => {
    regler('oui');
    expect(estIndexable()).toBe(true);
  });

  it.each(FERMEES)('reste fermée avec « %s »', (valeur) => {
    regler(valeur);
    expect(estIndexable()).toBe(false);
  });
});

describe('robots.txt', () => {
  it('ouvre tout le site et donne le plan', () => {
    regler('oui');
    expect(robots()).toEqual({ rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE}/sitemap.xml` });
  });

  it.each(FERMEES)('ferme tout le site avec « %s », même sans adresse du site', (valeur) => {
    regler(valeur);
    delete process.env.SITE_URL;
    expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
  });

  it("n'est pas figé à la compilation", () => {
    expect(dynamic).toBe('force-dynamic');
  });
});
