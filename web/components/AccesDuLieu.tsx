import { Fragment, type ReactNode } from 'react';
import type { Lieu, Ligne, Transport } from '@/lib/lieu';
import { adresseComplete } from './adresse';
import { NOUVEL_ONGLET } from './liens';
import { Photo } from './Photo';
import commun from './commun.module.css';
import styles from './AccesDuLieu.module.css';

const TRANSPORTS: Record<Transport, string> = { metro: 'Métro', rer: 'RER', tramway: 'Tramway', bus: 'Bus' };

/** L'icône officielle de la ligne, ou à défaut son numéro cerclé de sa couleur. */
function PastilleDeLigne({ ligne: { nom, numero, couleur, icone } }: { ligne: Ligne }) {
  const alt = `Ligne ${numero ?? nom}`;
  if (icone) return <Photo className={styles.ligne} image={{ ...icone, alt }} />;
  return (
    <span className={styles.ligne} role="img" aria-label={alt} style={{ borderColor: couleur ?? undefined }}>
      {numero ?? nom}
    </span>
  );
}

export function AccesDuLieu({ lieu }: { lieu: Lieu }) {
  const { adresse, itineraire, dessertes, arretsBus, parkings, stationsVelib } = lieu;
  const rangees: { titre: string; valeurs: ReactNode[] }[] = [
    ...dessertes.map(({ station, transport, lignes }) => ({
      titre: TRANSPORTS[transport],
      valeurs: [
        <Fragment key={station}>
          {lignes.map((ligne, rang) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et une ligne peut y être deux fois
            <PastilleDeLigne key={rang} ligne={ligne} />
          ))}
          {station}
        </Fragment>,
      ],
    })),
    { titre: 'Bus', valeurs: arretsBus.map(({ nom, lignes }) => (lignes ? `${nom} : ${lignes}` : nom)) },
    { titre: 'Vélib’', valeurs: stationsVelib },
    { titre: 'Parking', valeurs: parkings.map(({ nom, adresse: rue }) => (rue ? `${nom}, ${rue}` : nom)) },
  ].filter(({ valeurs }) => valeurs.length > 0);
  return (
    <section className={styles.acces}>
      <div className={commun.colonne}>
        <h2>
          Comment
          <br />
          venir ?
        </h2>
        <p>{adresseComplete(adresse)}</p>
        {itineraire && (
          <a className="bouton" href={itineraire.href} {...NOUVEL_ONGLET}>
            Voir l’itinéraire
          </a>
        )}
      </div>
      {rangees.length > 0 && (
        <dl>
          {/* Les listes ne changent pas, et un titre ou un nom peut revenir : le rang sert de clé */}
          {rangees.map(({ titre, valeurs }, rang) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: voir ci-dessus
            <div className={styles.rangee} key={rang}>
              <dt>{titre}</dt>
              {valeurs.map((valeur, position) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: voir ci-dessus
                <dd key={position}>{valeur}</dd>
              ))}
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
