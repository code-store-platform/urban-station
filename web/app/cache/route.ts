import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { ETIQUETTE_STRAPI, lireLeSecretDuCache } from '@/lib/cache';

const empreinte = (texte: string) => createHash('sha256').update(texte).digest();
const repondre = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

/** Appelée par le webhook de Strapi à chaque publication : vide le cache. Le corps de la requête n'est pas lu. */
export function POST(requete: Request) {
  const secret = lireLeSecretDuCache();
  if (!secret) return repondre(404);

  // timingSafeEqual exige deux longueurs égales : on compare les empreintes
  const recu = requete.headers.get('Authorization') ?? '';
  if (!timingSafeEqual(empreinte(recu), empreinte(`Bearer ${secret}`))) return repondre(401);

  // Expiration immédiate : un délai montrerait encore l'ancienne page à la visite suivante
  revalidateTag(ETIQUETTE_STRAPI, { expire: 0 });
  return repondre(204);
}
