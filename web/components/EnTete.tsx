import Image from 'next/image';
import Link from 'next/link';
import { ListeDeLiens } from './ListeDeLiens';
import { CONTACT, NOS_LIEUX, OFFRES } from './liens';
import styles from './EnTete.module.css';

export function EnTete() {
  return (
    <header className={styles.enTete}>
      <Link className={styles.logo} href="/">
        <Image src="/logo.svg" alt="Urban Station, accueil" width={137} height={62} loading="eager" />
      </Link>
      <nav aria-label="Navigation principale">
        <Link className={styles.lieux} href={NOS_LIEUX.adresse}>
          <svg width="20" height="22" viewBox="0 0 20 22" fill="none" aria-hidden="true">
            <path
              d="M10 20c-1-1-7.5-6.1-7.5-11.3a7.5 7.5 0 0 1 15 0C17.5 13.9 11 19 10 20Z"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle cx="10" cy="8.7" r="3.3" fill="var(--rose)" />
          </svg>
          {NOS_LIEUX.nom}
        </Link>
        <div className={styles.offres}>
          <ListeDeLiens liens={OFFRES} />
        </div>
      </nav>
      <Link className={`bouton ${styles.contact}`} href={CONTACT.adresse}>
        {CONTACT.nom}
      </Link>
    </header>
  );
}
