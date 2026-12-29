import type { Lieu } from '@/lib/lieu';
import { Photo } from './Photo';
import styles from './ServicesDuLieu.module.css';

export function ServicesDuLieu({ services }: Pick<Lieu, 'services'>) {
  if (services.length === 0) return null;
  return (
    <section className={styles.services}>
      <h2>
        Les services
        <br />
        inclus.
      </h2>
      <ul>
        {services.map(({ nom, icone }, rang) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et deux services peuvent porter le même nom
          <li key={rang}>
            {/* Le nom suit : l'icône est décorative */}
            {icone && <Photo image={{ ...icone, alt: '' }} sizes="44px" />}
            {nom}
          </li>
        ))}
      </ul>
    </section>
  );
}
