/** Un lieu tel que le site l'affiche, lu champ par champ dans la réponse de Strapi. */
import { type Bloc, type Bouton, CHAMPS_IMAGE, champs, type Image, lireLeReferencement, lireUnBloc, lireUnBouton, lireUneImage, PARAMETRES_COMMUNS, type Referencement } from './contenu';
import { estUnObjet, lireChaque, lireLesNoms, lireUneDate, lireUneListe, lireUnTexte } from './gardes';
import { type LienSaisi, lireLAlias, lireUnLien } from './lien';

const FONDS = ['clair', 'gris', 'sombre', 'accent'] as const;
const TRANSPORTS = ['metro', 'rer', 'tramway', 'bus'] as const;

export type Fond = (typeof FONDS)[number];
export type Transport = (typeof TRANSPORTS)[number];
export type Adresse = { rue: string; codePostal: string; ville: string };
export type Ligne = { nom: string; numero: string | null; couleur: string | null; icone: Image | null };
/** Une station desservie par le métro et le RER donne deux dessertes. */
export type Desserte = { station: string; transport: Transport; lignes: Ligne[] };
export type Carte = { image: Image | null; titre: string; texte: string | null; bouton: Bouton | null };
export type Chiffre = { valeur: string; unite: string | null; libelle: string };
export type Argument = { icone: Image | null; titre: string; texte: string | null };
export type Temoignage = {
  citation: string;
  auteur: string;
  fonction: string | null;
  entreprise: string | null;
  /** De 1 à 5. */
  note: number | null;
  date: string | null;
  photo: Image | null;
  logo: Image | null;
};
export type LieuChoisi = { nom: string; adresse: Adresse | null; image: Image | null; rubriques: string[]; lien: LienSaisi };

export type Section =
  | Bloc
  | { type: 'texte-image'; cle: string; noeuds: unknown[]; image: Image | null; bouton: Bouton | null }
  | { type: 'cartes'; cle: string; titre: string | null; fond: Fond; colonnes: number; cartes: Carte[] }
  | { type: 'chiffres-cles'; cle: string; titre: string | null; fond: Fond; chiffres: Chiffre[] }
  | { type: 'arguments'; cle: string; titre: string | null; fond: Fond; arguments: Argument[] }
  | { type: 'temoignages'; cle: string; titre: string | null; fond: Fond; temoignages: Temoignage[] }
  | { type: 'selection-lieux'; cle: string; titre: string | null; fond: Fond; lieux: LieuChoisi[] }
  | { type: 'formulaire'; cle: string; titre: string | null; texte: string | null };

/** Une section d'un type donné, pour le composant qui la rend. */
export type SectionDeType<T extends Section['type']> = Extract<Section, { type: T }>;

export type DonneesStructurees = Record<string, unknown> | unknown[];

export type Lieu = Referencement & {
  type: 'lieu';
  nom: string;
  adresse: Adresse;
  itineraire: LienSaisi | null;
  galerie: Image[];
  rubrique: { nom: string; lien: LienSaisi | null } | null;
  sections: Section[];
  services: { nom: string; icone: Image | null }[];
  dessertes: Desserte[];
  arretsBus: { nom: string; lignes: string | null }[];
  parkings: { nom: string; adresse: string | null }[];
  stationsVelib: string[];
  donneesStructurees: DonneesStructurees | null;
};

const CHAMPS_ADRESSE = ['rue', 'codePostal', 'ville'];
const section = (nom: string) => `populate[contenu][on][sections.${nom}]`;
const TEMOIGNAGES = `${section('temoignages')}[populate][temoignages]`;
const LIEUX_CHOISIS = `${section('selection-lieux')}[populate][lieux]`;

/** Champs demandés à Strapi : seulement ceux que lit lireUnLieu. */
export const PARAMETRES_LIEU: [string, string][] = [
  ...champs('fields', ['nom']),
  ...champs('populate[adresse][fields]', [...CHAMPS_ADRESSE, 'lienGoogleMaps']),
  ...champs('populate[galerie][fields]', CHAMPS_IMAGE),
  ...champs('populate[rubriques][fields]', ['nom']),
  ...champs('populate[rubriques][populate][url_alias][fields]', ['url_path']),
  ...champs('populate[services][fields]', ['nom']),
  ...champs('populate[services][populate][icone][fields]', CHAMPS_IMAGE),
  ...champs('populate[stations][fields]', ['nom']),
  ...champs('populate[stations][populate][lignes][fields]', ['nom', 'numero', 'typeTransport', 'couleur']),
  ...champs('populate[stations][populate][lignes][populate][icone][fields]', CHAMPS_IMAGE),
  ...champs('populate[arretsBus][fields]', ['nom', 'lignes']),
  ...champs('populate[parkings][fields]', ['nom', 'adresse']),
  ...champs('populate[stationsVelib][fields]', ['nom']),
  ...champs('populate[donneesStructurees][fields]', ['jsonLd']),
  ...PARAMETRES_COMMUNS,
  ...champs(`${section('texte-image')}[fields]`, ['texte', 'libelleBouton', 'lien']),
  ...champs(`${section('texte-image')}[populate][image][fields]`, CHAMPS_IMAGE),
  ...champs(`${section('cartes')}[fields]`, ['titre', 'fond', 'colonnes']),
  ...champs(`${section('cartes')}[populate][cartes][fields]`, ['titre', 'texte', 'libelleBouton', 'lien']),
  ...champs(`${section('cartes')}[populate][cartes][populate][image][fields]`, CHAMPS_IMAGE),
  ...champs(`${section('chiffres-cles')}[fields]`, ['titre', 'fond']),
  // Sans « source » : privée dans Strapi, l'API ne la donne pas
  ...champs(`${section('chiffres-cles')}[populate][chiffres][fields]`, ['valeur', 'unite', 'libelle']),
  ...champs(`${section('arguments')}[fields]`, ['titre', 'fond']),
  ...champs(`${section('arguments')}[populate][arguments][fields]`, ['titre', 'texte']),
  ...champs(`${section('arguments')}[populate][arguments][populate][icone][fields]`, CHAMPS_IMAGE),
  ...champs(`${section('temoignages')}[fields]`, ['titre', 'fond']),
  ...champs(`${TEMOIGNAGES}[fields]`, ['citation', 'auteur', 'fonction', 'entreprise', 'note', 'dateTemoignage', 'accordPublication']),
  ...champs(`${TEMOIGNAGES}[populate][photo][fields]`, CHAMPS_IMAGE),
  ...champs(`${TEMOIGNAGES}[populate][logoEntreprise][fields]`, CHAMPS_IMAGE),
  ...champs(`${section('selection-lieux')}[fields]`, ['titre', 'fond']),
  ...champs(`${LIEUX_CHOISIS}[fields]`, ['nom']),
  ...champs(`${LIEUX_CHOISIS}[populate][adresse][fields]`, CHAMPS_ADRESSE),
  ...champs(`${LIEUX_CHOISIS}[populate][mediaPrincipal][fields]`, CHAMPS_IMAGE),
  ...champs(`${LIEUX_CHOISIS}[populate][rubriques][fields]`, ['nom']),
  ...champs(`${LIEUX_CHOISIS}[populate][url_alias][fields]`, ['url_path']),
  ...champs(`${section('formulaire')}[fields]`, ['titre', 'texte']),
];

const lireLeFond = (brut: unknown): Fond => FONDS.find((fond) => fond === brut) ?? 'clair';

/** Le JSON-LD de Strapi, inséré tel quel dans la page. Un champ JSON accepte aussi un texte ou un nombre : ce n'en est pas. */
function lireLesDonneesStructurees(brut: unknown): DonneesStructurees | null {
  const jsonLd = estUnObjet(brut) ? brut.jsonLd : null;
  return estUnObjet(jsonLd) || Array.isArray(jsonLd) ? jsonLd : null;
}

function lireUneAdresse(brut: unknown): Adresse | null {
  if (!estUnObjet(brut)) return null;
  const [rue, codePostal, ville] = [lireUnTexte(brut.rue), lireUnTexte(brut.codePostal), lireUnTexte(brut.ville)];
  return rue !== null && codePostal !== null && ville !== null ? { rue, codePostal, ville } : null;
}

function lireUneCarte(brut: Record<string, unknown>, adresseDeStrapi: string): Carte | null {
  const titre = lireUnTexte(brut.titre);
  return titre === null
    ? null
    : { titre, texte: lireUnTexte(brut.texte), image: lireUneImage(brut.image, adresseDeStrapi), bouton: lireUnBouton(brut) };
}

function lireUnChiffre(brut: Record<string, unknown>): Chiffre | null {
  const [valeur, libelle] = [lireUnTexte(brut.valeur), lireUnTexte(brut.libelle)];
  return valeur === null || libelle === null ? null : { valeur, unite: lireUnTexte(brut.unite), libelle };
}

function lireUnArgument(brut: Record<string, unknown>, adresseDeStrapi: string): Argument | null {
  const titre = lireUnTexte(brut.titre);
  return titre === null ? null : { titre, texte: lireUnTexte(brut.texte), icone: lireUneImage(brut.icone, adresseDeStrapi) };
}

/** Null sans l'accord de l'auteur : Strapi refuse déjà de publier un tel témoignage, le site vérifie à son tour. */
function lireUnTemoignage(brut: Record<string, unknown>, adresseDeStrapi: string): Temoignage | null {
  const [citation, auteur] = [lireUnTexte(brut.citation), lireUnTexte(brut.auteur)];
  if (brut.accordPublication !== true || citation === null || auteur === null) return null;
  return {
    citation,
    auteur,
    fonction: lireUnTexte(brut.fonction),
    entreprise: lireUnTexte(brut.entreprise),
    note: [1, 2, 3, 4, 5].find((note) => note === brut.note) ?? null,
    date: lireUneDate(brut.dateTemoignage),
    photo: lireUneImage(brut.photo, adresseDeStrapi),
    logo: lireUneImage(brut.logoEntreprise, adresseDeStrapi),
  };
}

function lireUnLieuChoisi(brut: Record<string, unknown>, adresseDeStrapi: string): LieuChoisi | null {
  const nom = lireUnTexte(brut.nom);
  const lien = lireLAlias(brut.url_alias);
  if (nom === null || lien === null) return null;
  return {
    nom,
    lien,
    adresse: lireUneAdresse(brut.adresse),
    image: lireUneImage(brut.mediaPrincipal, adresseDeStrapi),
    rubriques: lireLesNoms(brut.rubriques),
  };
}

function lireUneSection(brut: Record<string, unknown>, rang: number, adresseDeStrapi: string): Section | null {
  const cle = String(rang);
  const titre = lireUnTexte(brut.titre);
  switch (brut.__component) {
    case 'sections.texte-image':
      return {
        type: 'texte-image',
        cle,
        noeuds: lireUneListe(brut.texte),
        image: lireUneImage(brut.image, adresseDeStrapi),
        bouton: lireUnBouton(brut),
      };
    case 'sections.cartes': {
      const cartes = lireChaque(brut.cartes, (carte) => lireUneCarte(carte, adresseDeStrapi));
      const colonnes = typeof brut.colonnes === 'number' ? Math.min(Math.max(Math.trunc(brut.colonnes), 2), 4) : 3;
      return cartes.length === 0 ? null : { type: 'cartes', cle, titre, fond: lireLeFond(brut.fond), colonnes, cartes };
    }
    case 'sections.chiffres-cles': {
      const chiffres = lireChaque(brut.chiffres, lireUnChiffre);
      return chiffres.length === 0 ? null : { type: 'chiffres-cles', cle, titre, fond: lireLeFond(brut.fond), chiffres };
    }
    case 'sections.arguments': {
      const liste = lireChaque(brut.arguments, (argument) => lireUnArgument(argument, adresseDeStrapi));
      return liste.length === 0 ? null : { type: 'arguments', cle, titre, fond: lireLeFond(brut.fond), arguments: liste };
    }
    case 'sections.temoignages': {
      const temoignages = lireChaque(brut.temoignages, (temoignage) => lireUnTemoignage(temoignage, adresseDeStrapi));
      return temoignages.length === 0 ? null : { type: 'temoignages', cle, titre, fond: lireLeFond(brut.fond), temoignages };
    }
    case 'sections.selection-lieux': {
      const lieux = lireChaque(brut.lieux, (lieu) => lireUnLieuChoisi(lieu, adresseDeStrapi));
      return lieux.length === 0 ? null : { type: 'selection-lieux', cle, titre, fond: lireLeFond(brut.fond), lieux };
    }
    case 'sections.formulaire':
      return { type: 'formulaire', cle, titre, texte: lireUnTexte(brut.texte) };
    default:
      return lireUnBloc(brut, rang, adresseDeStrapi);
  }
}

function lireLesDessertes(brut: unknown, adresseDeStrapi: string): Desserte[] {
  return lireChaque(brut, ({ nom, lignes }) => {
    const station = lireUnTexte(nom);
    if (station === null) return null;
    return TRANSPORTS.map((transport) => ({
      station,
      transport,
      lignes: lireChaque(lignes, (ligne): Ligne | null => {
        const nomDeLigne = lireUnTexte(ligne.nom);
        if (nomDeLigne === null || ligne.typeTransport !== transport) return null;
        const couleur = lireUnTexte(ligne.couleur);
        return {
          nom: nomDeLigne,
          numero: lireUnTexte(ligne.numero),
          // Finit dans un attribut style : une couleur hexadécimale, rien d'autre
          couleur: couleur !== null && /^#([\da-f]{3}|[\da-f]{6})$/i.test(couleur) ? couleur : null,
          icone: lireUneImage(ligne.icone, adresseDeStrapi),
        };
      }),
    })).filter((desserte) => desserte.lignes.length > 0);
  }).flat();
}

/** Null s'il manque le nom ou l'adresse, obligatoires dans Strapi. */
export function lireUnLieu(brut: unknown, adresseDeStrapi: string): Lieu | null {
  if (!estUnObjet(brut)) return null;
  const nom = lireUnTexte(brut.nom);
  const adresse = lireUneAdresse(brut.adresse);
  if (nom === null || adresse === null) return null;
  const [rubrique] = lireChaque(brut.rubriques, ({ nom: nomBrut, url_alias }) => {
    const nomDeRubrique = lireUnTexte(nomBrut);
    return nomDeRubrique === null ? null : { nom: nomDeRubrique, lien: lireLAlias(url_alias) };
  });
  return {
    type: 'lieu',
    nom,
    adresse,
    itineraire: estUnObjet(brut.adresse) ? lireUnLien(brut.adresse.lienGoogleMaps) : null,
    galerie: lireChaque(brut.galerie, (image) => lireUneImage(image, adresseDeStrapi)),
    rubrique: rubrique ?? null,
    ...lireLeReferencement(brut.seo, adresseDeStrapi),
    donneesStructurees: lireLesDonneesStructurees(brut.donneesStructurees),
    sections: lireChaque(brut.contenu, (element, rang) => lireUneSection(element, rang, adresseDeStrapi)),
    services: lireChaque(brut.services, (service) => {
      const nomDeService = lireUnTexte(service.nom);
      return nomDeService === null ? null : { nom: nomDeService, icone: lireUneImage(service.icone, adresseDeStrapi) };
    }),
    dessertes: lireLesDessertes(brut.stations, adresseDeStrapi),
    arretsBus: lireChaque(brut.arretsBus, (arret) => {
      const nomDArret = lireUnTexte(arret.nom);
      return nomDArret === null ? null : { nom: nomDArret, lignes: lireUnTexte(arret.lignes) };
    }),
    parkings: lireChaque(brut.parkings, (parking) => {
      const nomDeParking = lireUnTexte(parking.nom);
      return nomDeParking === null ? null : { nom: nomDeParking, adresse: lireUnTexte(parking.adresse) };
    }),
    stationsVelib: lireLesNoms(brut.stationsVelib),
  };
}
