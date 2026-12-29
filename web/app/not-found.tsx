import Link from 'next/link';

export default function PageIntrouvable() {
  return (
    <div className="message">
      <h1>Page introuvable</h1>
      <p>Cette adresse ne correspond à aucune page du site.</p>
      <Link className="bouton" href="/">
        Retour à l’accueil
      </Link>
    </div>
  );
}
