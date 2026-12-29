type Proprietes = { texte: string; auteur: string | null; fonction: string | null };

export function BlocCitation({ texte, auteur, fonction }: Proprietes) {
  const signature = [auteur, fonction].filter((partie) => partie !== null).join(', ');
  return (
    <figure className="bloc-citation">
      <blockquote>{texte}</blockquote>
      {signature && <figcaption>{signature}</figcaption>}
    </figure>
  );
}
