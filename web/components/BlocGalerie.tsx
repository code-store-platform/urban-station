import type { Image } from '@/lib/contenu';
import { BlocImage, TAILLES_DANS_UN_LIEU } from './BlocImage';
import { LegendeDeBloc } from './LegendeDeBloc';
import { Photo } from './Photo';
import styles from './BlocGalerie.module.css';

type Proprietes = { images: Image[]; legende: string | null; sizes?: string };

const lireLeFormat = ({ largeur, hauteur }: Image) => largeur / hauteur;

/** Suit la hauteur de la bande (--haut) ; au-delà de deux fois la hauteur, une image s'arrête à la largeur du texte. */
function taillesDansLaBande(image: Image) {
  const format = Math.min(lireLeFormat(image), 2);
  return `(max-width: 740px) ${Math.round(200 * format)}px, (max-width: 1703px) ${Math.round(27 * format)}vw, ${Math.round(460 * format)}px`;
}

/** La même liste de tailles, chaque largeur réduite à la part de l'image. Les seuils, suivis de « ) », ne changent pas. */
const reduire = (sizes: string, part: number) =>
  sizes.replace(/([\d.]+)(vw|px)(?!\))/g, (_, valeur: string, unite: string) => `${Math.round(Number(valeur) * part)}${unite}`);

/** `sizes` : la largeur du texte autour. */
export function BlocGalerie({ images, legende, sizes = TAILLES_DANS_UN_LIEU }: Proprietes) {
  const [seule] = images;
  if (images.length === 1 && seule) return <BlocImage image={seule} legende={legende} sizes={sizes} />;
  const enBande = images.length > 2;
  const somme = images.reduce((total, image) => total + lireLeFormat(image), 0);
  const photos = images.map((image, position) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: la liste ne change pas, et une photo peut y être deux fois
    <Photo key={position} image={image} sizes={enBande ? taillesDansLaBande(image) : reduire(sizes, lireLeFormat(image) / somme)} />
  ));
  return (
    <figure className="bloc-galerie">
      {enBande ? (
        // Sans JavaScript, la bande défile au doigt, à la molette ou aux flèches du clavier : elle doit recevoir le focus
        // biome-ignore lint/a11y/noNoninteractiveTabindex: une zone qui défile doit être accessible au clavier
        <section className={styles.bande} aria-label={legende ? `Galerie : ${legende}` : 'Galerie'} tabIndex={0}>
          {photos}
        </section>
      ) : (
        <div className={styles.paire}>{photos}</div>
      )}
      <LegendeDeBloc legende={legende}>{enBande && <span>{images.length} photos</span>}</LegendeDeBloc>
    </figure>
  );
}
