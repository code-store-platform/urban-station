import * as React from 'react';
import { Box, Button, Dialog, Table, Tbody, Td, Th, Thead, Tr, Typography } from '@strapi/design-system';
import { ArrowClockwise, Download } from '@strapi/icons';
import { ConfirmDialog, Layouts, Page, useFetchClient, useNotification } from '@strapi/strapi/admin';
import { messageDErreur } from '../outils';
import { DROIT } from '.';

/** Paramètres > Sauvegardes : liste, sauvegarde immédiate et retour en arrière (voir src/sauvegardes.ts). */

const TEXTES = {
  titre: 'Sauvegardes',
  sousTitre: 'La base est sauvegardée chaque nuit à 3 h : les 7 derniers jours, puis une par semaine sur 4 semaines.',
  sauvegarder: 'Sauvegarder maintenant',
  aide: 'Avant une grosse mise à jour des contenus, lancez une sauvegarde. Il y en a une par jour : elle remplace celle de la nuit. Les images et documents de la médiathèque ne sont pas compris.',
  sauvegardee: 'Sauvegarde enregistrée.',
  aucune: 'Aucune sauvegarde pour le moment.',
  restaurer: 'Restaurer',
  confirmationTitre: (date: string) => `Restaurer la sauvegarde du ${date} ?`,
  confirmation:
    "Contenus, réglages et comptes reviendront à cette date, et Strapi redémarrera : l'administration sera coupée environ une minute. L'état actuel est d'abord enregistré à la place de la sauvegarde du jour, pour pouvoir revenir en arrière.",
  redemarrage: 'Base restaurée. Strapi redémarre, la page se rechargera toute seule…',
  erreur: "L'opération a échoué.",
};
const TYPES = { jour: 'Quotidienne', semaine: 'Hebdomadaire' };

type Sauvegarde = { jour: string; type: keyof typeof TYPES; date: string; octets: number };

const enDate = (date: string) => new Date(date).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' });
const enMo = (octets: number) => `${(octets / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
const attendre = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Recharge la page dès que Strapi répond de nouveau, après son redémarrage. */
const rechargerAuRetour = async () => {
  const adresse = `${(window as unknown as { strapi?: { backendURL?: string } }).strapi?.backendURL ?? ''}/_health`;
  await attendre(3000);
  while (!(await fetch(adresse).then((r) => r.ok, () => false))) await attendre(2000);
  window.location.reload();
};

const PageSauvegardes = () => {
  const { get, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [sauvegardes, setSauvegardes] = React.useState<Sauvegarde[] | null>(null);
  const [aRestaurer, setARestaurer] = React.useState<Sauvegarde | null>(null);
  const [etat, setEtat] = React.useState<'libre' | 'occupe' | 'redemarrage'>('libre');

  const signaler = (erreur: unknown) => toggleNotification({ type: 'danger', message: messageDErreur(erreur, TEXTES.erreur) });

  React.useEffect(() => {
    get<{ data: Sauvegarde[] }>('/urban-station/sauvegardes').then(({ data }) => setSauvegardes(data.data), signaler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sauvegarder = async () => {
    setEtat('occupe');
    try {
      const { data } = await post<{ data: Sauvegarde[] }>('/urban-station/sauvegardes');
      setSauvegardes(data.data);
      toggleNotification({ type: 'success', message: TEXTES.sauvegardee });
    } catch (erreur) {
      signaler(erreur);
    }
    setEtat('libre');
  };

  const restaurer = async () => {
    const { jour } = aRestaurer!;
    setARestaurer(null);
    setEtat('occupe');
    try {
      await post('/urban-station/sauvegardes/restaurer', { jour });
      setEtat('redemarrage');
      await rechargerAuRetour();
    } catch (erreur) {
      signaler(erreur);
      setEtat('libre');
    }
  };

  if (!sauvegardes) return <Page.Loading />;
  if (etat === 'redemarrage') return <Page.Loading>{TEXTES.redemarrage}</Page.Loading>;

  return (
    <Page.Main>
      <Page.Title>{TEXTES.titre}</Page.Title>
      <Layouts.Header
        title={TEXTES.titre}
        subtitle={TEXTES.sousTitre}
        primaryAction={
          <Button startIcon={<Download />} onClick={sauvegarder} loading={etat === 'occupe'}>
            {TEXTES.sauvegarder}
          </Button>
        }
      />
      <Layouts.Content>
        <Box paddingBottom={4}>
          <Typography textColor="neutral600">{TEXTES.aide}</Typography>
        </Box>
        {sauvegardes.length === 0 ? (
          <Typography>{TEXTES.aucune}</Typography>
        ) : (
          <Table colCount={4} rowCount={sauvegardes.length + 1}>
            <Thead>
              <Tr>
                {['Date', 'Type', 'Taille'].map((titre) => (
                  <Th key={titre}>
                    <Typography variant="sigma">{titre}</Typography>
                  </Th>
                ))}
                <Th>
                  <span />
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {sauvegardes.map((s) => (
                <Tr key={s.jour}>
                  <Td>
                    <Typography fontWeight="semiBold">{enDate(s.date)}</Typography>
                  </Td>
                  <Td>
                    <Typography textColor="neutral600">{TYPES[s.type]}</Typography>
                  </Td>
                  <Td>
                    <Typography textColor="neutral600">{enMo(s.octets)}</Typography>
                  </Td>
                  <Td>
                    <Button variant="tertiary" startIcon={<ArrowClockwise />} onClick={() => setARestaurer(s)} disabled={etat !== 'libre'}>
                      {TEXTES.restaurer}
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </Layouts.Content>
      <Dialog.Root open={Boolean(aRestaurer)} onOpenChange={(ouvert: boolean) => !ouvert && setARestaurer(null)}>
        <ConfirmDialog title={aRestaurer ? TEXTES.confirmationTitre(enDate(aRestaurer.date)) : ''} onConfirm={restaurer}>
          {TEXTES.confirmation}
        </ConfirmDialog>
      </Dialog.Root>
    </Page.Main>
  );
};

const PageProtegee = () => (
  <Page.Protect permissions={DROIT}>
    <PageSauvegardes />
  </Page.Protect>
);

export default PageProtegee;
