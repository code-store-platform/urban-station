import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Article } from '@/components/Article';
import { Lieu } from '@/components/Lieu';
import { lireLaPage } from '@/lib/strapi';

type Proprietes = { params: Promise<{ chemin?: string[] }> };

// Les paramètres de recherche ne sont pas lus : status=draft, transmis à Strapi, montrerait les brouillons
const chercher = async ({ params }: Proprietes) => lireLaPage(`/${((await params).chemin ?? []).join('/')}`);

export async function generateMetadata(proprietes: Proprietes): Promise<Metadata> {
  const page = await chercher(proprietes);
  if (!page) return { title: 'Page introuvable' };
  return {
    title: page.metaTitre ?? (page.type === 'lieu' ? page.nom : page.titre),
    // Sans description propre, celle du site ne décrirait pas la page
    description: page.metaDescription,
  };
}

export default async function Page(proprietes: Proprietes) {
  const page = await chercher(proprietes);
  if (!page) notFound();
  return page.type === 'lieu' ? <Lieu lieu={page} /> : <Article article={page} />;
}
