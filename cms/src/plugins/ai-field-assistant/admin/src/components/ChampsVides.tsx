import * as React from 'react';
import { Box, Button, Checkbox, Flex, Loader, Modal, Typography } from '@strapi/design-system';
import { Sparkle } from '@strapi/icons';
import { messageDErreur, type RegleUtilisable } from '../api';
import { blocsDeLaZone, cheminDansLaZone, ecrireChemin, estVide, lireChemin, valeurAInjecter } from '../formulaire';
import { useTextes } from '../textes';
import { useAssistant } from '../useAssistant';

type Etat = { etat: 'attente' | 'enCours' | 'fait' | 'echec' | 'saute'; message?: string };

/** Un champ à remplir : une règle, ou une règle de bloc pour un bloc donné de la zone dynamique. */
type Tache = { cle: string; regle: RegleUtilisable; chemin: string; instance?: number; numero?: number };

/** Tâches des champs vides, dans l'ordre des règles ; une règle de bloc donne une tâche par bloc vide. */
const tachesVides = (regles: RegleUtilisable[], valeurs: Record<string, unknown>): Tache[] =>
  regles
    .filter((r) => r.champsVides)
    .flatMap((regle) => {
      if (!regle.zone) return [{ cle: regle.id, regle, chemin: regle.champ }];
      const zone = regle.zone;
      return blocsDeLaZone(valeurs, zone).map((n) => ({ cle: `${regle.id}:${n}`, regle, chemin: cheminDansLaZone(zone, n), instance: n, numero: n + 1 }));
    })
    .filter((tache) => estVide(lireChemin(valeurs, tache.chemin), tache.regle.type));

const COULEURS: Record<Etat['etat'], string> = {
  attente: 'neutral500',
  enCours: 'primary600',
  fait: 'success600',
  echec: 'danger600',
  saute: 'neutral500',
};

/**
 * Fenêtre « Remplir les champs vides » : liste les champs vides qui ont une règle,
 * puis les remplit un par un. Chaque valeur générée est réutilisée par les règles
 * suivantes (un résumé généré peut servir à la meta description, par exemple).
 */
const ContenuChampsVides = ({ onClose }: { onClose: () => void }) => {
  const t = useTextes();
  const { form, regles, generer } = useAssistant();
  const [liste, setListe] = React.useState<Tache[] | null>(null);
  const [choisis, setChoisis] = React.useState<Set<string>>(new Set());
  const [etats, setEtats] = React.useState<Record<string, Etat>>({});
  const [phase, setPhase] = React.useState<'choix' | 'enCours' | 'fini'>('choix');
  const arret = React.useRef(false);
  const fermee = React.useRef(false);

  // Fenêtre fermée (Échap, clic à côté, croix) : plus aucun appel, plus rien d'injecté
  React.useEffect(
    () => () => {
      fermee.current = true;
      arret.current = true;
    },
    []
  );

  // La liste est figée à l'ouverture, dès que les règles sont connues
  React.useEffect(() => {
    if (!regles || liste) return;
    const vides = tachesVides(regles, form.values);
    setListe(vides);
    setChoisis(new Set(vides.filter((tache) => tache.regle.utilisable).map((tache) => tache.cle)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regles]);

  const marquer = (id: string, etat: Etat) => setEtats((actuels) => ({ ...actuels, [id]: etat }));

  const lancer = async () => {
    if (!liste) return;
    arret.current = false;
    setPhase('enCours');
    const aFaire = liste.filter((tache) => choisis.has(tache.cle));
    aFaire.forEach((tache) => marquer(tache.cle, { etat: 'attente' }));
    let valeurs = form.values;
    for (const { cle, regle, chemin, instance } of aFaire) {
      if (arret.current) break;
      // Un bloc déplacé ou supprimé entre-temps n'est plus au même endroit : il est ignoré
      const bloc = regle.zone && instance !== undefined ? (lireChemin(valeurs, `${regle.zone.racine}.${instance}`) as { __component?: string } | undefined) : undefined;
      if (!estVide(lireChemin(valeurs, chemin), regle.type) || (regle.zone && bloc?.__component !== regle.zone.composant)) {
        marquer(cle, { etat: 'saute' });
        continue;
      }
      marquer(cle, { etat: 'enCours' });
      try {
        const resultat = await generer(regle, valeurs, instance !== undefined ? { instance } : {});
        if (fermee.current) return;
        const valeur = valeurAInjecter(lireChemin(valeurs, chemin), resultat.valeur, resultat.type, resultat.repetable);
        form.onChange(chemin, valeur);
        valeurs = ecrireChemin(valeurs, chemin, valeur);
        marquer(cle, { etat: 'fait', message: resultat.avertissements.join(' ') || undefined });
      } catch (erreur) {
        if (fermee.current) return;
        marquer(cle, { etat: 'echec', message: messageDErreur(erreur, t('champ.erreur')) });
      }
    }
    if (!fermee.current) setPhase('fini');
  };

  const basculer = (id: string, coche: boolean) =>
    setChoisis((actuels) => {
      const suivants = new Set(actuels);
      if (coche) suivants.add(id);
      else suivants.delete(id);
      return suivants;
    });

  const valeursDesEtats = Object.values(etats);
  const libelles: Record<Etat['etat'], string> = {
    attente: t('vides.attente'),
    enCours: t('vides.enCours'),
    fait: t('vides.fait'),
    echec: t('vides.echec'),
    saute: t('vides.saute'),
  };

  return (
    <>
      <Modal.Body>
        {liste === null ? (
          <Flex justifyContent="center" padding={6}>
            <Loader />
          </Flex>
        ) : liste.length === 0 ? (
          <Typography>{t('vides.aucun')}</Typography>
        ) : (
          <Flex direction="column" alignItems="stretch" gap={4}>
            <Typography variant="omega" textColor="neutral600">
              {t('vides.intro')}
            </Typography>
            {liste.map(({ cle, regle, chemin, numero }) => {
              const etat = etats[cle];
              return (
                <Box key={cle}>
                  <Flex justifyContent="space-between" gap={4}>
                    <Checkbox checked={choisis.has(cle)} disabled={!regle.utilisable || phase !== 'choix'} onCheckedChange={(coche) => basculer(cle, coche === true)}>
                      {regle.nom || regle.champ}
                      {numero ? ` — ${t('vides.bloc', { n: numero })}` : null}
                      {regle.nom ? <Typography textColor="neutral500"> ({chemin})</Typography> : null}
                    </Checkbox>
                    {!regle.utilisable ? (
                      <Typography variant="pi" textColor="neutral500">
                        {t('vides.interdit')}
                      </Typography>
                    ) : etat ? (
                      <Typography variant="pi" fontWeight="bold" textColor={COULEURS[etat.etat]}>
                        {libelles[etat.etat]}
                      </Typography>
                    ) : null}
                  </Flex>
                  {etat?.message ? (
                    <Box paddingLeft={6} paddingTop={1}>
                      <Typography variant="pi" textColor={etat.etat === 'echec' ? 'danger600' : 'warning600'}>
                        {etat.message}
                      </Typography>
                    </Box>
                  ) : !regle.utilisable && regle.manques.length ? (
                    <Box paddingLeft={6} paddingTop={1}>
                      <Typography variant="pi" textColor="neutral500">
                        {t('champ.interdit', { manques: regle.manques.join(', ') })}
                      </Typography>
                    </Box>
                  ) : null}
                </Box>
              );
            })}
            {phase === 'fini' ? (
              <Typography fontWeight="bold">
                {t('vides.bilan', { ok: valeursDesEtats.filter((e) => e.etat === 'fait').length, ko: valeursDesEtats.filter((e) => e.etat === 'echec').length })}
              </Typography>
            ) : null}
          </Flex>
        )}
      </Modal.Body>
      <Modal.Footer>
        {phase === 'enCours' ? (
          <Button variant="tertiary" onClick={() => (arret.current = true)}>
            {t('vides.arreter')}
          </Button>
        ) : (
          <Button variant="tertiary" onClick={onClose}>
            {phase === 'fini' ? t('vides.fermer') : t('vides.annuler')}
          </Button>
        )}
        {phase === 'choix' && liste?.length ? (
          <Button onClick={lancer} disabled={choisis.size === 0} startIcon={<Sparkle />}>
            {t('vides.lancer', { n: choisis.size })}
          </Button>
        ) : phase === 'enCours' ? (
          <Button loading disabled>
            {t('vides.enCours')}
          </Button>
        ) : null}
      </Modal.Footer>
    </>
  );
};

type Action = {
  (): {
    label: string;
    icon: React.ReactNode;
    position: 'panel';
    dialog: { type: 'modal'; title: string; content: React.ComponentType<{ onClose: () => void }> };
  } | null;
  position?: 'panel';
};

/** Action du panneau d'un document : n'apparaît que si une règle participe au remplissage. */
export const ActionChampsVides: Action = () => {
  const t = useTextes();
  const { regles } = useAssistant();
  if (!regles?.some((r) => r.champsVides && r.utilisable)) return null;
  return {
    label: t('vides.action'),
    icon: <Sparkle />,
    position: 'panel',
    dialog: { type: 'modal', title: t('vides.titre'), content: ContenuChampsVides },
  };
};
// Rendue seulement dans le panneau de l'écran d'édition (là où le formulaire existe)
ActionChampsVides.position = 'panel';
