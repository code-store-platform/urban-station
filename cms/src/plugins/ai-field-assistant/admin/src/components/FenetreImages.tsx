import * as React from 'react';
import { Box, Button, Checkbox, Field, Flex, Loader, Modal, TextInput, Typography } from '@strapi/design-system';
import { Check } from '@strapi/icons';
import { useFetchClient, useNotification } from '@strapi/strapi/admin';
import { messageDErreur, type PropositionImage, type RegleUtilisable } from '../api';
import type { FichierDuFormulaire } from '../formulaire';
import { useTextes } from '../textes';
import { useAssistant } from '../useAssistant';

type Ligne = {
  fichier: FichierDuFormulaire;
  etat: 'attente' | 'enCours' | 'pret' | 'echec';
  message?: string;
  actuel: { alternativeText: string; caption: string };
  alt: string;
  legende: string;
  remplacerAlt: boolean;
  remplacerLegende: boolean;
};

/** Un texte alternatif « par défaut » de Strapi reprend le nom du fichier : il mérite d'être remplacé. */
const altParDefaut = (alt: string, nom?: string) => !alt.trim() || (Boolean(nom) && alt.trim() === String(nom).replace(/\.[^.]+$/, ''));

/**
 * Fenêtre d'une règle sur un champ média : l'IA propose un texte alternatif et une légende
 * pour chaque image ; l'éditeur relit, corrige, choisit, puis enregistre dans la médiathèque
 * (route de la médiathèque, avec ses propres droits). Le document n'est pas modifié.
 */
export const FenetreImages = ({ regle, fichiers, onClose }: { regle: RegleUtilisable; fichiers: FichierDuFormulaire[]; onClose: () => void }) => {
  const t = useTextes();
  const { form, generer } = useAssistant();
  const { put } = useFetchClient();
  const { toggleNotification } = useNotification();
  // fichiers : images du champ, déjà filtrées par le bouton ; figées à l'ouverture
  const [images] = React.useState(fichiers);
  const [lignes, setLignes] = React.useState<Ligne[]>(() =>
    images.map((fichier) => {
      const actuel = { alternativeText: fichier.alternativeText ?? '', caption: fichier.caption ?? '' };
      return { fichier, etat: 'attente', actuel, alt: actuel.alternativeText, legende: actuel.caption, remplacerAlt: false, remplacerLegende: false };
    })
  );
  const [enregistrement, setEnregistrement] = React.useState(false);
  const arret = React.useRef(false);
  const lance = React.useRef(false);

  const maj = (n: number, changement: Partial<Ligne>) => setLignes((actuelles) => actuelles.map((l, i) => (i === n ? { ...l, ...changement } : l)));

  // Une image après l'autre, dès l'ouverture
  React.useEffect(() => {
    if (lance.current) return;
    lance.current = true;
    (async () => {
      for (const [n, fichier] of images.entries()) {
        if (arret.current) break;
        maj(n, { etat: 'enCours' });
        try {
          const resultat = await generer(regle, form.values, { fichier: fichier.id });
          const p = resultat.valeur as PropositionImage;
          maj(n, {
            etat: 'pret',
            actuel: p.actuel,
            alt: p.propose.alternativeText || p.actuel.alternativeText,
            legende: p.propose.caption || p.actuel.caption,
            remplacerAlt: Boolean(p.propose.alternativeText) && altParDefaut(p.actuel.alternativeText, fichier.name),
            remplacerLegende: Boolean(p.propose.caption),
            message: resultat.avertissements.join(' ') || undefined,
          });
        } catch (erreur) {
          maj(n, { etat: 'echec', message: messageDErreur(erreur, t('champ.erreur')) });
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const aEnregistrer = lignes.filter((l) => l.etat === 'pret' && (l.remplacerAlt || l.remplacerLegende));
  const enCours = lignes.some((l) => l.etat === 'attente' || l.etat === 'enCours');

  const fermer = () => {
    arret.current = true;
    onClose();
  };

  const enregistrer = async () => {
    setEnregistrement(true);
    let reussies = 0;
    for (const ligne of aEnregistrer) {
      try {
        // Une propriété absente est conservée telle quelle par la médiathèque
        await put(`/upload/files/${ligne.fichier.id}`, {
          fileInfo: { ...(ligne.remplacerAlt ? { alternativeText: ligne.alt.trim() } : {}), ...(ligne.remplacerLegende ? { caption: ligne.legende.trim() } : {}) },
        });
        reussies += 1;
      } catch (erreur) {
        toggleNotification({ type: 'danger', message: t('images.erreur', { nom: ligne.fichier.name ?? String(ligne.fichier.id), message: messageDErreur(erreur, t('champ.erreur')) }) });
      }
    }
    setEnregistrement(false);
    if (reussies) {
      toggleNotification({ type: 'success', message: t('images.enregistre', { n: reussies }) });
      fermer();
    }
  };

  return (
    <Modal.Root open onOpenChange={(ouvert: boolean) => !ouvert && fermer()}>
      <Modal.Content>
        <Modal.Header closeLabel={t('vides.fermer')}>
          <Modal.Title>{t('images.titre', { champ: regle.nom || regle.champ })}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Flex direction="column" alignItems="stretch" gap={6}>
            <Typography variant="omega" textColor="neutral600">
              {t('images.intro')}
            </Typography>
            {lignes.map((ligne, n) => (
              <Flex key={ligne.fichier.id} gap={4} alignItems="flex-start">
                <Box width="9.6rem" flex="0 0 auto">
                  {ligne.fichier.url ? (
                    <img src={ligne.fichier.formats?.thumbnail?.url ?? ligne.fichier.url} alt="" style={{ width: '100%', borderRadius: 4, display: 'block' }} />
                  ) : null}
                  <Typography variant="pi" textColor="neutral600" ellipsis>
                    {ligne.fichier.name}
                  </Typography>
                </Box>
                <Flex direction="column" alignItems="stretch" gap={3} flex="1">
                  {ligne.etat === 'attente' || ligne.etat === 'enCours' ? (
                    <Flex gap={2}>
                      {ligne.etat === 'enCours' ? <Loader small /> : null}
                      <Typography textColor="neutral600">{ligne.etat === 'enCours' ? t('images.enCours') : t('images.attente')}</Typography>
                    </Flex>
                  ) : null}
                  {ligne.etat === 'pret'
                    ? (
                        [
                          ['alt', 'remplacerAlt', 'alternativeText', 'images.alt'],
                          ['legende', 'remplacerLegende', 'caption', 'images.legende'],
                        ] as const
                      ).map(([cle, coche, propriete, libelle]) => (
                        <Field.Root key={cle} name={`${ligne.fichier.id}-${cle}`} hint={t('images.actuel', { texte: ligne.actuel[propriete] || t('images.vide') })}>
                          <Flex justifyContent="space-between">
                            <Field.Label>{t(libelle)}</Field.Label>
                            <Checkbox checked={ligne[coche]} onCheckedChange={(v) => maj(n, { [coche]: v === true })}>
                              {t('images.remplacer')}
                            </Checkbox>
                          </Flex>
                          <TextInput value={ligne[cle]} onChange={(e: React.ChangeEvent<HTMLInputElement>) => maj(n, { [cle]: e.target.value, [coche]: true })} />
                          <Field.Hint />
                        </Field.Root>
                      ))
                    : null}
                  {ligne.message ? (
                    <Typography variant="pi" textColor={ligne.etat === 'echec' ? 'danger600' : 'warning600'}>
                      {ligne.message}
                    </Typography>
                  ) : null}
                </Flex>
              </Flex>
            ))}
          </Flex>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="tertiary" onClick={fermer}>
            {t('images.annuler')}
          </Button>
          <Button startIcon={<Check />} onClick={enregistrer} loading={enregistrement} disabled={!aEnregistrer.length || enCours}>
            {t('images.enregistrer', { n: aEnregistrer.length })}
          </Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
};
