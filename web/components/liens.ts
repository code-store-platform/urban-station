import { REL_EXTERNE } from '@/lib/lien';

/** Adresses prévues par le plan du site (specs/sources/arbo_data.py). Tant que ces pages n'existent pas : 404. */
const REUNIONS_EVENEMENTS = '/reserver-une-salle-organiser-evenement';

export type Lien = { nom: string; adresse: string };

export const NOS_LIEUX: Lien = { nom: 'Nos lieux', adresse: `${REUNIONS_EVENEMENTS}/nos-lieux` };
export const CONTACT: Lien = { nom: 'Nous contacter', adresse: '/contact-us' };

export const VISITE: Lien = { nom: 'Demander une visite', adresse: CONTACT.adresse };
export const TELEPHONE: Lien = { nom: '01 87 20 20 20', adresse: 'tel:0187202020' };
export const NOUVEL_ONGLET = { target: '_blank', rel: REL_EXTERNE };

export const OFFRES: Lien[] = [
  { nom: 'Bureaux opérés', adresse: '/bureaux' },
  { nom: 'Salles de réunion', adresse: REUNIONS_EVENEMENTS },
  { nom: 'Événements', adresse: `${REUNIONS_EVENEMENTS}/offre-evenements` },
];

export const A_PROPOS: Lien[] = [
  { nom: 'Qui sommes-nous ?', adresse: '/qui-sommes-nous' },
  { nom: 'Nos engagements', adresse: '/qui-sommes-nous/nos-valeurs' },
  { nom: 'Nos équipes', adresse: '/qui-sommes-nous/team' },
];

export const INFORMATIONS_LEGALES: Lien[] = [
  { nom: 'Mentions légales', adresse: '/mentions-legales' },
  { nom: 'Politique de confidentialité', adresse: '/politique-des-donnees-personnelles' },
  { nom: 'Conditions générales de vente', adresse: '/conditions-generales-de-vente' },
  { nom: 'Plan du site', adresse: '/plan-du-site' },
];
