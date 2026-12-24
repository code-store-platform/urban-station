import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Article } from '@/components/Article';
import { lireLaPage } from '@/lib/strapi';

type Proprietes = { params: Promise<{ chemin?: string[] }> };

// Les paramètres de recherche ne sont pas lus : status=draft, transmis à Strapi, montrerait les brouillons
const chercher = async ({ params }: Proprietes) => lireLaPage(`/${((await params).chemin ?? []).join('/')}`);

export async function generateMetadata(proprietes: Proprietes): Promise<Metadata> {
  const article = await chercher(proprietes);
  if (!article) return { title: 'Page introuvable' };
  return {
    title: article.metaTitre ?? article.titre,
    // Sans description propre, celle du site ne décrirait pas l'article
    description: article.metaDescription,
  };
}

export default async function Page(proprietes: Proprietes) {
  const article = await chercher(proprietes);
  if (!article) notFound();
  return <Article article={article} />;
}
