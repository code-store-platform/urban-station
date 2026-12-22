import * as React from 'react';
import { Flex, IconButton, Loader, useField as useChampDS } from '@strapi/design-system';
import { ArrowsCounterClockwise, Sparkle } from '@strapi/icons';
import { useNotification } from '@strapi/strapi/admin';
import { messageDErreur, type RegleUtilisable } from '../api';
import { estVide, fichiersDuChamp, lireChemin, valeurAInjecter } from '../formulaire';
import { useTextes } from '../textes';
import { useAssistant } from '../useAssistant';
import { FenetreImages } from './FenetreImages';

/** Chemin complet du champ (« seo.metaDescription », « contenu.3.legende »), lu dans le contexte du Field du Design System. */
const useNomDuChamp = () => {
  try {
    return useChampDS('AiFieldAssistant').name;
  } catch {
    return undefined;
  }
};

const echapper = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Correspondance = { regle: RegleUtilisable; chemin: string; instance?: number };

/**
 * Règle qui vise ce champ, et chemin réel du champ dans le formulaire :
 * - champ d'un bloc de zone dynamique : « contenu.3.legende », si le bloc 3 est du composant visé ;
 * - champ ordinaire : chemin donné par le champ ;
 * - composant imbriqué sans chemin : repéré par son composant parent (unique dans le type).
 */
const trouver = (
  regles: RegleUtilisable[] | null,
  chemin: string | undefined,
  composant: string | undefined,
  nomLocal: string | undefined,
  valeurs: Record<string, unknown> | undefined
): Correspondance | null => {
  for (const regle of regles ?? []) {
    if (!regle.utilisable) continue;
    if (regle.zone) {
      const position = chemin ? new RegExp(`^${echapper(regle.zone.racine)}\\.(\\d+)\\.${echapper(regle.zone.enfant)}$`).exec(chemin) : null;
      const bloc = position ? (lireChemin(valeurs, `${regle.zone.racine}.${position[1]}`) as { __component?: string } | undefined) : undefined;
      if (position && chemin && bloc?.__component === regle.zone.composant) return { regle, chemin, instance: Number(position[1]) };
      continue;
    }
    if (chemin ? regle.champ === chemin : Boolean(composant) && regle.composantParent === composant && regle.champ.split('.')[1] === nomLocal) {
      return { regle, chemin: regle.champ };
    }
  }
  return null;
};

/**
 * Bouton « Remplir / Régénérer » placé à côté du libellé d'un champ. Il ne s'affiche
 * que si une règle vise ce champ et que l'utilisateur a les droits nécessaires. La
 * valeur générée est placée dans le formulaire, sans enregistrer ni publier ; le
 * bouton « Revenir » rétablit la valeur précédente. Sur un champ média, il ouvre la
 * fenêtre des textes d'images (texte alternatif et légende, enregistrés dans la médiathèque).
 */
export const BoutonChamp = ({ chemin: cheminFixe, composant, nomLocal }: { chemin?: string; composant?: string; nomLocal?: string }) => {
  const nom = useNomDuChamp();
  const { form, regles, generer } = useAssistant();
  const t = useTextes();
  const { toggleNotification } = useNotification();
  const [enCours, setEnCours] = React.useState(false);
  const [fenetre, setFenetre] = React.useState(false);
  const [precedente, setPrecedente] = React.useState<{ valeur: unknown; injectee: unknown; vue: boolean } | null>(null);

  const correspondance = trouver(regles, cheminFixe ?? nom, composant, nomLocal, form?.values);
  const regle = correspondance?.regle;
  const chemin = correspondance?.chemin;
  const actuelle = chemin && form ? lireChemin(form.values, chemin) : undefined;

  // Le bouton « Revenir » disparaît dès que la valeur est modifiée à la main. Le formulaire
  // se met à jour un rendu après l'état local : on attend d'avoir vu la valeur injectée.
  React.useEffect(() => {
    if (!precedente) return;
    if (actuelle === precedente.injectee) {
      if (!precedente.vue) setPrecedente({ ...precedente, vue: true });
    } else if (precedente.vue) setPrecedente(null);
  }, [actuelle, precedente]);

  if (!regle || !chemin || !form) return null;

  const arreter = (evenement: React.SyntheticEvent) => {
    evenement.preventDefault();
    evenement.stopPropagation();
  };

  // Champ média : la fenêtre des textes d'images
  if (regle.type === 'media') {
    const images = fichiersDuChamp(actuelle).filter((f) => !f.mime || f.mime.startsWith('image/'));
    return (
      <>
        <Flex tag="span" gap={1} onClick={arreter}>
          <IconButton
            type="button"
            size="XS"
            variant="ghost"
            label={images.length ? t('champ.images') : t('champ.imagesAucune')}
            withTooltip
            onClick={(e: React.MouseEvent) => {
              arreter(e);
              setFenetre(true);
            }}
            disabled={!images.length}
            data-ai-field-assistant={regle.champ}
          >
            <Sparkle fill={images.length ? 'primary600' : 'neutral400'} />
          </IconButton>
        </Flex>
        {fenetre ? <FenetreImages regle={regle} fichiers={images} onClose={() => setFenetre(false)} /> : null}
      </>
    );
  }

  const vide = estVide(actuelle, regle.type);

  const lancer = async (evenement: React.MouseEvent) => {
    arreter(evenement);
    setEnCours(true);
    try {
      const resultat = await generer(regle, form.values, correspondance.instance !== undefined ? { instance: correspondance.instance } : {});
      const valeur = valeurAInjecter(actuelle, resultat.valeur, resultat.type, resultat.repetable);
      form.onChange(chemin, valeur);
      setPrecedente({ valeur: actuelle, injectee: valeur, vue: false });
      const message = t('champ.rempli', { champ: chemin, modele: resultat.modele });
      toggleNotification(
        resultat.avertissements.length
          ? { type: 'warning', message: `${message} ${t('champ.avertissements', { liste: resultat.avertissements.join(' ') })}` }
          : { type: 'success', message }
      );
    } catch (erreur) {
      toggleNotification({ type: 'danger', message: messageDErreur(erreur, t('champ.erreur')) });
    } finally {
      setEnCours(false);
    }
  };

  const revenir = (evenement: React.MouseEvent) => {
    arreter(evenement);
    if (!precedente) return;
    form.onChange(chemin, precedente.valeur);
    setPrecedente(null);
    toggleNotification({ type: 'info', message: t('champ.annule') });
  };

  const libelle = enCours ? t('champ.enCours') : vide ? t('champ.remplir') : t('champ.regenerer');
  return (
    <Flex tag="span" gap={1} onClick={arreter}>
      <IconButton type="button" size="XS" variant="ghost" label={libelle} withTooltip onClick={lancer} disabled={enCours} data-ai-field-assistant={chemin}>
        {enCours ? <Loader small>{libelle}</Loader> : <Sparkle fill="primary600" />}
      </IconButton>
      {precedente && !enCours ? (
        <IconButton type="button" size="XS" variant="ghost" label={t('champ.annuler')} withTooltip onClick={revenir}>
          <ArrowsCounterClockwise />
        </IconButton>
      ) : null}
    </Flex>
  );
};
