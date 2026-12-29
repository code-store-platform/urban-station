import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Article } from '@/components/Article';
import { Lieu } from '@/components/Lieu';
import { estIndexable, lireLAdresseDuSite, NOM_DU_SITE } from '@/lib/site';
import { lireLaPage } from '@/lib/strapi';

type Proprietes = { params: Promise<{ chemin?: string[] }> };

// Les paramètres de recherche ne sont pas lus : status=draft, transmis à Strapi, montrerait les brouillons
const lireLeChemin = async ({ params }: Proprietes) => `/${((await params).chemin ?? []).join('/')}`;

export async function generateMetadata(proprietes: Proprietes): Promise<Metadata> {
  const chemin = await lireLeChemin(proprietes);
  const page = await lireLaPage(chemin);
  if (!page) return { title: 'Page introuvable' };

  const title = page.metaTitre ?? (page.type === 'lieu' ? page.nom : page.titre);
  const url = `${lireLAdresseDuSite()}${chemin}`;
  const image = page.imagePartage;
  const indexable = estIndexable();
  return {
    title,
    // Sans description propre, celle du site ne décrirait pas la page
    description: page.metaDescription,
    alternates: { canonical: url },
    robots: { index: indexable, follow: indexable },
    openGraph: {
      ...(page.type === 'article' ? { type: 'article', publishedTime: page.datePublication ?? undefined } : { type: 'website' }),
      title,
      description: page.metaDescription ?? undefined,
      url,
      siteName: NOM_DU_SITE,
      locale: 'fr_FR',
      images: image ? [{ url: image.url, alt: image.alt, width: image.largeur, height: image.hauteur }] : [],
    },
    // Next.js reprend le titre, la description et l'image d'Open Graph
    twitter: { card: image ? 'summary_large_image' : 'summary' },
  };
}

export default async function Page(proprietes: Proprietes) {
  // Sans elle, generateMetadata échoue et Next.js sert la page sans métadonnées, noindex compris : mieux vaut une erreur
  lireLAdresseDuSite();
  const page = await lireLaPage(await lireLeChemin(proprietes));
  if (!page) notFound();
  return page.type === 'lieu' ? <Lieu lieu={page} /> : <Article article={page} />;
}
