import { lireUnLien, lireUnLienExterne } from '@/lib/lien';
import { adresseDeLaPage, adresseDuLecteur, lireUneVideoHebergee } from '@/lib/video';

const YOUTUBE = 'dQw4w9WgXcQ';
const VIMEO = '76979871';

describe("l'adresse d'une vidéo YouTube ou Vimeo", () => {
  it.each([
    `https://www.youtube.com/watch?v=${YOUTUBE}`,
    `http://youtube.com/watch?v=${YOUTUBE}`,
    `https://m.youtube.com/watch?v=${YOUTUBE}`,
    `https://www.youtube.com/watch?app=desktop&v=${YOUTUBE}&list=PL123&index=2&t=1m30s#commentaires`,
    `https://youtu.be/${YOUTUBE}`,
    `https://youtu.be/${YOUTUBE}?si=AbCd&t=42`,
    `https://www.youtube.com/embed/${YOUTUBE}?start=10&autoplay=1`,
    `https://youtube-nocookie.com/embed/${YOUTUBE}`,
    `https://www.youtube.com/shorts/${YOUTUBE}/`,
    `https://www.youtube.com/live/${YOUTUBE}?feature=share`,
    `HTTPS://WWW.YOUTUBE.COM/watch?v=${YOUTUBE}`,
  ])('reconnaît YouTube : %s', (adresse) => {
    expect(lireUneVideoHebergee(adresse)).toEqual({ hebergeur: 'YouTube', id: YOUTUBE });
  });

  it.each([
    `https://vimeo.com/${VIMEO}`,
    `http://www.vimeo.com/${VIMEO}/`,
    `https://vimeo.com/${VIMEO}?share=copy#t=30s`,
    `https://player.vimeo.com/video/${VIMEO}?autoplay=1&title=0`,
  ])('reconnaît Vimeo : %s', (adresse) => {
    expect(lireUneVideoHebergee(adresse)).toEqual({ hebergeur: 'Vimeo', id: VIMEO });
  });

  it.each([
    ['un autre site', `https://exemple.test/watch?v=${YOUTUBE}`],
    ['un domaine qui commence pareil', `https://youtube.com.evil.test/watch?v=${YOUTUBE}`],
    ['un domaine qui finit pareil', `https://fauxyoutube.com/watch?v=${YOUTUBE}`],
    ['un sous-domaine inconnu', `https://evil.youtube.com/watch?v=${YOUTUBE}`],
    ['YouTube dans le chemin', `https://evil.test/youtube.com/watch?v=${YOUTUBE}`],
    ['YouTube en nom d’utilisateur', 'https://youtube.com@evil.test/'],
    ['YouTube en nom d’utilisateur, avec un id', `https://youtube.com@evil.test/watch?v=${YOUTUBE}`],
    ['un autre port', `https://youtube.com:8443/watch?v=${YOUTUBE}`],
    ['du script', `javascript:alert('https://youtu.be/${YOUTUBE}')`],
    ['des données', `data:text/html,https://youtu.be/${YOUTUBE}`],
    ['un autre protocole', `ftp://youtube.com/watch?v=${YOUTUBE}`],
    ['une adresse sans protocole', `//youtube.com/watch?v=${YOUTUBE}`],
    ['un id trop court', 'https://youtu.be/dQw4w9WgXc'],
    ['un id trop long', `https://youtu.be/${YOUTUBE}Q`],
    ['un id avec un signe interdit', 'https://www.youtube.com/watch?v=dQw4w9Wg"cQ'],
    ['un id encodé', 'https://youtu.be/dQw4w9Wg%22cQ'],
    ['un id suivi d’un retour à la ligne', `https://www.youtube.com/watch?v=${YOUTUBE}%0A`],
    ['un id suivi d’un autre chemin', `https://www.youtube.com/embed/${YOUTUBE}/../../autre`],
    ['une chaîne YouTube', 'https://www.youtube.com/@urbanstation'],
    ['une page YouTube sans id', 'https://www.youtube.com/watch'],
    ['un id Vimeo en lettres', 'https://vimeo.com/abcdef'],
    ['un id Vimeo sans fin', `https://vimeo.com/${'1'.repeat(100)}`],
    ['un texte', 'youtube'],
    ['un texte vide', ''],
    ['une adresse immense', `https://youtu.be/${'a'.repeat(1_000_000)}`],
  ])('refuse %s', (_cas, adresse) => {
    expect(lireUneVideoHebergee(adresse)).toBeNull();
  });

  // Sans sa clé, le lecteur refuserait une vidéo non répertoriée : le lien d'origine, lui, marche
  it.each([`https://vimeo.com/${VIMEO}/abcdef1234`, `https://player.vimeo.com/video/${VIMEO}?h=abcdef1234`])('ne prend pas une vidéo Vimeo à clé : %s', (adresse) => {
    expect(lireUneVideoHebergee(adresse)).toBeNull();
  });
});

it('construit les adresses à partir de l’id seulement', () => {
  const youtube = { hebergeur: 'YouTube', id: YOUTUBE } as const;
  const vimeo = { hebergeur: 'Vimeo', id: VIMEO } as const;
  // Le visiteur vient de cliquer : la lecture démarre sans un second clic dans le lecteur
  expect(adresseDuLecteur(youtube)).toBe(`https://www.youtube-nocookie.com/embed/${YOUTUBE}?autoplay=1`);
  expect(adresseDuLecteur(vimeo)).toBe(`https://player.vimeo.com/video/${VIMEO}?autoplay=1`);
  expect(adresseDeLaPage(youtube)).toBe(`https://www.youtube.com/watch?v=${YOUTUBE}`);
  expect(adresseDeLaPage(vimeo)).toBe(`https://vimeo.com/${VIMEO}`);
});

it('reconnaît l’adresse du lecteur sans cookie, telle que YouTube la donne à copier', () => {
  expect(lireUneVideoHebergee(`https://www.youtube-nocookie.com/embed/${YOUTUBE}`)).toEqual({ hebergeur: 'YouTube', id: YOUTUBE });
});

it('ne refuse pas une adresse pour une espace ou une tabulation autour d’elle', () => {
  expect(lireUnLienExterne(` https://youtu.be/${YOUTUBE}\t`)?.lien.href).toBe(`https://youtu.be/${YOUTUBE}`);
  expect(lireUnLien(' /contact ')).toEqual({ href: '/contact' });
});
