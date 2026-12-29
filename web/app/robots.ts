import type { MetadataRoute } from 'next';
import { estIndexable, lireLAdresseDuSite } from '@/lib/site';

// Sinon Next.js fige la réponse à la compilation, et INDEXATION n'aurait plus d'effet
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  if (!estIndexable()) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${lireLAdresseDuSite()}/sitemap.xml` };
}
