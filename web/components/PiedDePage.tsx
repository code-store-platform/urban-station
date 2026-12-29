import Image from 'next/image';
import Link from 'next/link';
import { ListeDeLiens } from './ListeDeLiens';
import { A_PROPOS, INFORMATIONS_LEGALES, NOS_LIEUX, NOUVEL_ONGLET, OFFRES } from './liens';
import styles from './PiedDePage.module.css';

export function PiedDePage() {
  return (
    <footer className={styles.pied}>
      <div className={styles.haut}>
        <div className={styles.marque}>
          <Link href="/">
            <Image src="/logo-clair.svg" alt="Urban Station, accueil" width={137} height={62} />
          </Link>
          <p className={styles.filiale}>Une marque de RATP Real Estate, filiale du groupe RATP.</p>
        </div>
        <div className={styles.menus}>
          <nav aria-label="Nos offres">
            <strong>Nos offres</strong>
            <ListeDeLiens liens={[NOS_LIEUX, ...OFFRES]} />
          </nav>
          <nav aria-label="Urban Station">
            <strong>Urban Station</strong>
            <ListeDeLiens liens={A_PROPOS} />
            <a href="https://www.welcometothejungle.com/fr/companies/ratp-real-estate" {...NOUVEL_ONGLET}>
              Nous rejoindre
            </a>
          </nav>
        </div>
        <div className={styles.nouvelles}>
          <strong>Les nouvelles de nos lieux</strong>
          <a className="bouton" href="https://urbanstation.fr/#newsletter-customer-email" {...NOUVEL_ONGLET}>
            S’abonner à la newsletter
          </a>
          <a href="https://www.linkedin.com/company/urban-station-paris/" {...NOUVEL_ONGLET}>
            Suivre Urban Station sur LinkedIn
          </a>
        </div>
      </div>
      <div className={styles.bas}>
        <span>© Urban Station {new Date().getFullYear()}</span>
        <nav aria-label="Informations légales">
          <ListeDeLiens liens={INFORMATIONS_LEGALES} />
        </nav>
      </div>
    </footer>
  );
}
