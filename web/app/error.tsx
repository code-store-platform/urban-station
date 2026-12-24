'use client'; // Next.js l'exige pour une page d'erreur

/** Rien de technique à l'écran : l'erreur est dans le journal du serveur. */
export default function PageEnErreur({ retry }: { retry: () => void }) {
  return (
    <div className="message">
      <h1>Cette page est momentanément indisponible</h1>
      <p>Merci de réessayer dans quelques instants.</p>
      <button className="bouton" type="button" onClick={retry}>
        Réessayer
      </button>
    </div>
  );
}
