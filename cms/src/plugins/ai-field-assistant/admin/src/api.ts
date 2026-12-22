/**
 * Types partagés et accès à l'API d'administration du plugin.
 */

export const PLUGIN_ID = 'ai-field-assistant';
export const ACTIONS = {
  /** Fournisseurs, clés, modèles et limites */
  lire: 'plugin::ai-field-assistant.settings.read',
  modifier: 'plugin::ai-field-assistant.settings.update',
  /** Bibliothèque de règles */
  lireRegles: 'plugin::ai-field-assistant.regles.read',
  modifierRegles: 'plugin::ai-field-assistant.regles.update',
  utiliser: 'plugin::ai-field-assistant.use',
};

export type CleFournisseur = 'anthropic' | 'openai';

export type Fournisseur = {
  nom: string;
  actif: boolean;
  urlDeBase: string;
  modeles: string[];
  modeleParDefaut: string;
  cleEnregistree: boolean;
  cleDeLaConfiguration: boolean;
  finDeCle: string | null;
  cleIllisible: boolean;
};

export type Reglages = {
  fournisseurParDefaut: CleFournisseur;
  fournisseurs: Record<CleFournisseur, Fournisseur>;
  limites: { imagesMax: number; delaiSecondes: number; caracteresParSource: number };
  modelesSuggeres: Record<CleFournisseur, string[]>;
};

/** Ce que la page des règles reçoit des réglages : ni clé, ni adresse. */
export type FournisseursDesRegles = {
  fournisseurParDefaut: CleFournisseur;
  fournisseurs: Record<CleFournisseur, { nom: string; modeles: string[]; modeleParDefaut: string }>;
};

export type Format = 'auto' | 'text' | 'markdown' | 'html' | 'json';

export type Regle = {
  id: string;
  nom: string;
  active: boolean;
  uid: string;
  champ: string;
  sources: string[];
  instructions: string;
  format: Format;
  longueurMax: number | null;
  fournisseur: CleFournisseur | null;
  modele: string | null;
  champsVides: boolean;
  misAJourLe?: string;
  aRevoir?: string | null;
};

export type ChampDecrit = {
  chemin: string;
  type: string;
  cible: boolean;
  source: boolean;
  parent?: string;
  repetable?: boolean;
  multiple?: boolean;
  longueurMax?: number;
  relationVers?: string;
  /** Formats de sortie permis, pour un champ cible */
  formats?: Format[];
  /** Champ d'un bloc de zone dynamique (« contenu.blocs.image.legende ») */
  zone?: boolean;
  nomDuComposant?: string;
  nomDuChamp?: string;
};

export type TypeDecrit = { uid: string; nom: string; champs: ChampDecrit[] };

/** Bloc de zone dynamique visé par une règle : « contenu » › « blocs.image » › « legende ». */
export type ZoneVisee = { racine: string; composant: string; enfant: string };

/** Règle telle que l'écran d'édition la reçoit, avec les droits de l'utilisateur. */
export type RegleUtilisable = {
  id: string;
  nom: string;
  champ: string;
  type: string;
  /** Composant qui contient la cible (« geo.faq » → « seo.geo »), s'il n'est employé qu'une fois. */
  composantParent: string | null;
  zone: ZoneVisee | null;
  champsVides: boolean;
  racines: string[];
  utilisable: boolean;
  /** Droits qui manquent, quand la règle n'est pas utilisable (« lire « titre » »…) */
  manques: string[];
};

/** Proposition pour une image : textes actuels et proposés (règle sur un champ média). */
export type PropositionImage = {
  fichier: { id: number; nom: string; url: string };
  actuel: { alternativeText: string; caption: string };
  propose: { alternativeText: string; caption: string };
};

export type Generation = {
  champ: string;
  type: string;
  genre: string;
  repetable: boolean;
  instance: number | null;
  fichier: number | null;
  valeur: unknown;
  avertissements: string[];
  fournisseur: string;
  modele: string;
  jetons: { entree: number; sortie: number };
  duree: number;
};

type Get = <T>(url: string, config?: { params?: Record<string, unknown> }) => Promise<{ data: T }>;

/** Message d'erreur lisible à partir d'une erreur de useFetchClient. */
export const messageDErreur = (erreur: unknown, defaut: string): string => {
  const e = erreur as { response?: { data?: { error?: { message?: string } } }; message?: string };
  return e?.response?.data?.error?.message || defaut;
};

/** Détails joints par le serveur à une erreur (code, champs en erreur, modèles disponibles…). */
export const detailsDErreur = (erreur: unknown): Record<string, unknown> => {
  const e = erreur as { response?: { data?: { error?: { details?: Record<string, unknown> } } } };
  return e?.response?.data?.error?.details ?? {};
};

// --- Règles d'un écran d'édition : un seul appel partagé par tous les boutons ---

const DUREE_DU_CACHE = 60_000;
const cache = new Map<string, { quand: number; promesse: Promise<RegleUtilisable[]> }>();

export const reglesPour = (get: Get, uid: string, documentId?: string | null, locale?: string | null) => {
  const cle = `${uid}|${documentId ?? ''}|${locale ?? ''}`;
  const enCache = cache.get(cle);
  if (enCache && Date.now() - enCache.quand < DUREE_DU_CACHE) return enCache.promesse;
  const promesse = get<{ data: RegleUtilisable[] }>(`/${PLUGIN_ID}/assistant/regles/${encodeURIComponent(uid)}`, {
    params: { ...(documentId ? { documentId } : {}), ...(locale ? { locale } : {}) },
  })
    .then(({ data }) => data.data)
    .catch((erreur) => {
      // Sans règles, les boutons n'apparaissent pas : on garde au moins une trace de la cause
      console.error('[ai-field-assistant] Règles indisponibles :', erreur);
      cache.delete(cle);
      return [] as RegleUtilisable[];
    });
  cache.set(cle, { quand: Date.now(), promesse });
  return promesse;
};

/** À appeler après une modification des règles ou des réglages. */
export const viderLeCache = () => cache.clear();
