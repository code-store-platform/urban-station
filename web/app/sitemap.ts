import type { MetadataRoute } from 'next';
import { lireLAdresseDuSite } from '@/lib/site';
import { lireLesPagesPubliees } from '@/lib/strapi';

// Lu à chaque demande : la compilation n'a pas Strapi, et une publication compte aussitôt
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = lireLAdresseDuSite();
  const pages = await lireLesPagesPubliees();
  return pages.map(({ chemin, modifieLe }) => ({ url: `${site}${chemin}`, lastModified: modifieLe ?? undefined }));
}
