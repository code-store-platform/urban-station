/** Ce que le site dit de lui-même aux moteurs de recherche : son adresse publique, et s'il est ouvert à l'indexation. */
import 'server-only';

export const NOM_DU_SITE = 'Urban Station';

/** Sans barre finale. Un chemin est refusé : les adresses de Strapi partent de la racine du site. */
export function lireLAdresseDuSite(): string {
  const { SITE_URL: adresse } = process.env;
  const url = adresse && URL.canParse(adresse) ? new URL(adresse) : null;
  if (!url || !/^https?:$/.test(url.protocol) || url.href !== `${url.origin}/`) {
    throw new Error("Variable d'environnement absente ou invalide : SITE_URL");
  }
  return url.origin;
}

/** Fermé par défaut : une variable oubliée ou mal écrite n'expose pas le site avant son lancement. */
export const estIndexable = () => process.env.INDEXATION === 'oui';
