/**
 * Lecture du formulaire de l'écran d'édition (valeurs à l'écran, même non enregistrées).
 */

import type { ZoneVisee } from './api';

type Valeurs = Record<string, unknown>;

/** Valeur à un chemin « a », « a.b » ou « contenu.3.legende » (index d'une liste). */
export const lireChemin = (valeurs: Valeurs | undefined, chemin: string): unknown =>
  chemin.split('.').reduce<unknown>((v, cle) => (v && typeof v === 'object' ? (v as Valeurs)[cle] : undefined), valeurs);

/** Copie des valeurs avec une valeur remplacée, à n'importe quelle profondeur (listes comprises). */
export const ecrireChemin = (valeurs: Valeurs, chemin: string, valeur: unknown): Valeurs => {
  const ecrire = (cible: unknown, [cle, ...reste]: string[]): unknown => {
    const suite = reste.length ? ecrire(cible && typeof cible === 'object' ? (cible as Valeurs)[cle] : undefined, reste) : valeur;
    if (Array.isArray(cible)) {
      const copie = [...cible];
      copie[Number(cle)] = suite;
      return copie;
    }
    return { ...(cible && typeof cible === 'object' ? (cible as Valeurs) : {}), [cle]: suite };
  };
  return ecrire(valeurs, chemin.split('.')) as Valeurs;
};

/** Positions des blocs d'une zone dynamique qui sont du composant visé. */
export const blocsDeLaZone = (valeurs: Valeurs | undefined, zone: ZoneVisee): number[] => {
  const blocs = valeurs?.[zone.racine];
  return Array.isArray(blocs) ? blocs.flatMap((bloc, n) => ((bloc as { __component?: string })?.__component === zone.composant ? [n] : [])) : [];
};

/** Chemin du champ visé dans le bloc n (« contenu.3.legende »). */
export const cheminDansLaZone = (zone: ZoneVisee, n: number) => `${zone.racine}.${n}.${zone.enfant}`;

const texteDesBlocs = (noeuds: unknown): string =>
  Array.isArray(noeuds)
    ? noeuds.map((n) => (n && typeof n === 'object' ? `${(n as { text?: string }).text ?? ''}${texteDesBlocs((n as { children?: unknown }).children)}` : '')).join('')
    : '';

const CLES_TECHNIQUES = ['id', 'documentId', '__temp_key__', '__component'];

/** Un champ est vide s'il ne contient aucun texte ni aucune valeur. */
export const estVide = (valeur: unknown, type: string): boolean => {
  if (valeur === null || valeur === undefined) return true;
  if (typeof valeur === 'string') return !valeur.trim();
  if (type === 'blocks') return !texteDesBlocs(valeur).trim();
  if (Array.isArray(valeur)) return valeur.length === 0;
  if (typeof valeur === 'object') {
    const entrees = Object.entries(valeur as Valeurs).filter(([cle]) => !CLES_TECHNIQUES.includes(cle));
    if (type === 'json') return entrees.length === 0;
    return entrees.every(([, v]) => estVide(v, Array.isArray(v) && v[0]?.type ? 'blocks' : 'autre'));
  }
  return false;
};

/** Seules les racines utiles à la règle sont envoyées au serveur. */
export const choisirRacines = (valeurs: Valeurs | undefined, racines: string[]): Valeurs =>
  Object.fromEntries(racines.filter((r) => valeurs && r in valeurs).map((r) => [r, (valeurs as Valeurs)[r]]));

/**
 * Valeur à placer dans le formulaire : un composant simple garde son identifiant et
 * les champs que le modèle ne produit pas (médias, relations).
 */
export const valeurAInjecter = (actuelle: unknown, generee: unknown, type: string, repetable: boolean) => {
  if (type === 'component' && !repetable && actuelle && typeof actuelle === 'object' && generee && typeof generee === 'object') {
    return { ...(actuelle as Valeurs), ...(generee as Valeurs) };
  }
  return generee;
};

/** Fichiers d'un champ média à l'écran (un seul ou plusieurs). */
export type FichierDuFormulaire = { id: number; name?: string; mime?: string; url?: string; alternativeText?: string | null; caption?: string | null; formats?: { thumbnail?: { url?: string } } | null };

export const fichiersDuChamp = (valeur: unknown): FichierDuFormulaire[] =>
  (Array.isArray(valeur) ? valeur : valeur ? [valeur] : []).filter(
    (f): f is FichierDuFormulaire => Boolean(f) && typeof f === 'object' && Number.isInteger((f as FichierDuFormulaire).id)
  );
