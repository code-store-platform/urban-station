import * as React from 'react';
import { Box, Button, Dialog, Flex, Typography } from '@strapi/design-system';
import { ArrowClockwise } from '@strapi/icons';
import {
  ConfirmDialog,
  unstable_useContentManagerContext as useContentManagerContext,
  useFetchClient,
  useNotification,
} from '@strapi/strapi/admin';
import { messageDErreur } from '../outils';

/**
 * Panneau « URL » de la fiche d'un contenu (colonne de droite).
 *
 * Il remplace le panneau d'origine de Webtools, qui laissait saisir l'URL à la
 * main : ici l'URL est affichée en lecture seule, et le seul moyen de la changer
 * est le bouton « Régénérer l'URL », qui la recalcule d'après le pattern du type
 * de contenu après confirmation. Le reste (génération, unicité, registre) est le
 * fonctionnement normal de Webtools : voir src/urls.ts.
 */

const TEXTES = {
  titre: 'URL',
  aVenir: "L'URL sera générée automatiquement au premier enregistrement.",
  figee: 'Fixée à la création : elle ne change pas quand le titre ou la rubrique changent.',
  regenerer: "Régénérer l'URL",
  enregistrerDabord: "Enregistrez vos modifications pour pouvoir régénérer l'URL.",
  confirmationTitre: "Régénérer l'URL ?",
  confirmation:
    "L'URL actuelle sera remplacée par une URL recalculée à partir du contenu enregistré. L'ancienne adresse cessera de fonctionner : les liens et le référencement qui pointent vers elle seront perdus.",
  regeneree: 'URL régénérée.',
  inchangee: "L'URL correspond déjà au contenu : elle n'a pas changé.",
  erreur: "L'URL n'a pas pu être régénérée.",
};

type ProprietesUrl = {
  model: string;
  documentId?: string;
  /** Change à chaque enregistrement : sert à relire l'URL. */
  version?: string | null;
  /** Le formulaire contient des modifications non enregistrées. */
  modifie: boolean;
};

const UrlDeLaPage = ({ model, documentId, version, modifie }: ProprietesUrl) => {
  const { get, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [url, setUrl] = React.useState<string | null>(null);
  const [confirmationOuverte, setConfirmationOuverte] = React.useState(false);

  // L'URL est lue dans le registre de Webtools, à l'ouverture et après chaque enregistrement.
  React.useEffect(() => {
    if (!documentId) {
      setUrl(null);
      return undefined;
    }
    let actif = true;
    get<Array<{ url_path?: string }>>('/webtools/url-alias/findFrom', { params: { model, documentId } })
      .then(({ data }) => actif && setUrl(data?.[0]?.url_path ?? null))
      .catch(() => actif && setUrl(null));
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, documentId, version]);

  const regenerer = async () => {
    try {
      const { data } = await post<{ url: string }>('/urban-station/url/regenerer', { model, documentId });
      toggleNotification({ type: 'success', message: data.url === url ? TEXTES.inchangee : TEXTES.regeneree });
      setUrl(data.url);
    } catch (erreur) {
      toggleNotification({ type: 'danger', message: messageDErreur(erreur, TEXTES.erreur) });
    }
  };

  if (!url) {
    return (
      <Typography variant="pi" textColor="neutral600">
        {TEXTES.aVenir}
      </Typography>
    );
  }

  return (
    <Flex direction="column" alignItems="stretch" gap={3} width="100%">
      <Box background="neutral100" borderColor="neutral200" hasRadius paddingTop={2} paddingBottom={2} paddingLeft={3} paddingRight={3}>
        <Typography variant="pi" textColor="neutral800" style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
          {url}
        </Typography>
      </Box>
      <Typography variant="pi" textColor="neutral600">
        {TEXTES.figee}
      </Typography>
      <Dialog.Root open={confirmationOuverte} onOpenChange={setConfirmationOuverte}>
        <Dialog.Trigger>
          <Button variant="secondary" size="S" fullWidth startIcon={<ArrowClockwise />} disabled={modifie}>
            {TEXTES.regenerer}
          </Button>
        </Dialog.Trigger>
        <ConfirmDialog title={TEXTES.confirmationTitre} onConfirm={regenerer}>
          {TEXTES.confirmation}
        </ConfirmDialog>
      </Dialog.Root>
      {modifie && (
        <Typography variant="pi" textColor="neutral600">
          {TEXTES.enregistrerDabord}
        </Typography>
      )}
    </Flex>
  );
};

type ProprietesPanneau = {
  model: string;
  documentId?: string;
  document?: { updatedAt?: string | null };
};

/** Description du panneau, au format attendu par le Content Manager de Strapi. */
export const PanneauUrl = ({ model, documentId, document }: ProprietesPanneau) => {
  const { contentType, form } = useContentManagerContext();
  // Uniquement sur les types de contenu qui ont une URL (Webtools activé dans leur schéma).
  if (!(contentType?.pluginOptions as { webtools?: { enabled?: boolean } } | undefined)?.webtools?.enabled) {
    return null;
  }
  return {
    title: TEXTES.titre,
    content: (
      <UrlDeLaPage model={model} documentId={documentId} version={document?.updatedAt} modifie={Boolean((form as { modified?: boolean } | undefined)?.modified)} />
    ),
  };
};
