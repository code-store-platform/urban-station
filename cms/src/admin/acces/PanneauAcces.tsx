import * as React from 'react';
import { Box, Button, Checkbox, Flex, Loader, Modal, Typography } from '@strapi/design-system';
import { Search } from '@strapi/icons';
import { unstable_useContentManagerContext as useContentManagerContext, useFetchClient, useNotification } from '@strapi/strapi/admin';

/**
 * Panneau « Comment s'y rendre » de la fiche d'un lieu (colonne de droite).
 *
 * Le bouton cherche, autour de l'adresse enregistrée, les stations de métro et RER
 * (base Strapi) et les arrêts de bus, stations Vélib' et parkings (OpenStreetMap).
 * Le contributeur coche ce qu'il garde, et la fiche (brouillon) est mise à jour.
 * La recherche et l'enregistrement se font côté serveur : voir src/acces.ts.
 */

const LIEU = 'api::lieu.lieu';

const TEXTES = {
  titre: "Comment s'y rendre",
  explication: 'Cherche autour de l’adresse les stations de métro et RER, les arrêts de bus, les stations Vélib’ et les parkings.',
  rechercher: 'Rechercher autour du lieu',
  aEnregistrer: 'Enregistrez le lieu pour pouvoir lancer la recherche.',
  modifie: 'Enregistrez vos modifications pour pouvoir lancer la recherche.',
  sansPosition: 'L’adresse n’est pas encore localisée : vérifiez-la puis enregistrez.',
  enCours: 'Recherche dans OpenStreetMap… Selon la disponibilité des serveurs publics, cela peut prendre jusqu’à une minute.',
  appliquer: 'Mettre à jour la fiche',
  annuler: 'Annuler',
  dejaPresent: 'déjà dans la fiche',
  aucun: 'Rien trouvé à proximité.',
  manuels: 'Les parkings ajoutés à la main restent cochés (« déjà dans la fiche ») : décochez-les seulement pour les retirer.',
  attribution: 'Bus et parkings : © les contributeurs d’OpenStreetMap. Vélib’ : données ouvertes Vélib’ Métropole. Stations : Île-de-France Mobilités.',
  misAJour: 'Fiche mise à jour. Vérifiez puis publiez pour mettre le site à jour.',
  erreur: 'La recherche a échoué.',
  erreurApplication: 'La fiche n’a pas pu être mise à jour.',
};

type Ligne = { nom: string; numero: string; couleur: string; icone: string | null };
type Proposition = {
  cle: string;
  nom: string;
  distance: number;
  coche: boolean;
  dejaPresent?: boolean;
  documentId?: string;
  lignes?: string | Ligne[];
  numero?: string | null;
  exploitant?: string | null;
  [champ: string]: unknown;
};
type Resultats = { stations: Proposition[]; arretsBus: Proposition[]; stationsVelib: Proposition[]; parkings: Proposition[] };
type Categorie = keyof Resultats;

const CATEGORIES: { cle: Categorie; titre: string }[] = [
  { cle: 'stations', titre: 'Stations de métro et RER' },
  { cle: 'arretsBus', titre: 'Arrêts de bus' },
  { cle: 'stationsVelib', titre: 'Stations Vélib’' },
  { cle: 'parkings', titre: 'Parkings' },
];

const adresseComplete = (url: string) =>
  url.startsWith('/') ? `${(window as unknown as { strapi?: { backendURL?: string } }).strapi?.backendURL ?? ''}${url}` : url;

const messageDErreur = (erreur: unknown, defaut: string) =>
  (erreur as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? defaut;

/** Pictogrammes des lignes d'une station de métro ou RER. */
const Pictos = ({ lignes }: { lignes: Ligne[] }) => (
  <Flex gap={1}>
    {lignes.map((ligne) =>
      ligne.icone ? (
        <img key={ligne.nom} src={adresseComplete(ligne.icone)} alt={ligne.nom} title={ligne.nom} width={20} height={20} style={{ display: 'block' }} />
      ) : (
        <Typography key={ligne.nom} variant="pi" fontWeight="bold">
          {ligne.numero}
        </Typography>
      )
    )}
  </Flex>
);

const Detail = ({ categorie, p }: { categorie: Categorie; p: Proposition }) => {
  const precisions = [
    categorie === 'arretsBus' && p.lignes ? `lignes ${p.lignes as string}` : null,
    categorie === 'stationsVelib' && p.numero ? `n° ${p.numero}` : null,
    categorie === 'parkings' && p.exploitant ? (p.exploitant as string) : null,
    `${p.distance} m`,
    p.dejaPresent ? TEXTES.dejaPresent : null,
  ].filter(Boolean);
  return (
    <Flex gap={2} wrap="wrap">
      {categorie === 'stations' && Array.isArray(p.lignes) && <Pictos lignes={p.lignes} />}
      <Typography variant="omega" fontWeight="semiBold">
        {p.nom}
      </Typography>
      <Typography variant="pi" textColor="neutral600">
        {precisions.join(' · ')}
      </Typography>
    </Flex>
  );
};

type ProprietesRecherche = { documentId: string; desactive: boolean };

const Recherche = ({ documentId, desactive }: ProprietesRecherche) => {
  const { post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [ouvert, setOuvert] = React.useState(false);
  const [resultats, setResultats] = React.useState<Resultats | null>(null);
  const [erreur, setErreur] = React.useState<string | null>(null);
  const [enregistrement, setEnregistrement] = React.useState(false);

  const lancer = async () => {
    setOuvert(true);
    setResultats(null);
    setErreur(null);
    try {
      const { data } = await post<Resultats>('/urban-station/acces/rechercher', { documentId });
      setResultats(data);
    } catch (e) {
      setErreur(messageDErreur(e, TEXTES.erreur));
    }
  };

  const basculer = (categorie: Categorie, cle: string, coche: boolean) =>
    setResultats((actuels) =>
      actuels ? { ...actuels, [categorie]: actuels[categorie].map((p) => (p.cle === cle ? { ...p, coche } : p)) } : actuels
    );

  const appliquer = async () => {
    if (!resultats) return;
    setEnregistrement(true);
    const coches = (categorie: Categorie) => resultats[categorie].filter((p) => p.coche);
    try {
      await post('/urban-station/acces/appliquer', {
        documentId,
        choix: {
          stations: coches('stations').map((p) => p.documentId),
          arretsBus: coches('arretsBus'),
          stationsVelib: coches('stationsVelib'),
          parkings: coches('parkings'),
        },
      });
      toggleNotification({ type: 'success', message: TEXTES.misAJour });
      // La fiche est rechargée pour afficher le brouillon mis à jour par le serveur.
      window.setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      setEnregistrement(false);
      toggleNotification({ type: 'danger', message: messageDErreur(e, TEXTES.erreurApplication) });
    }
  };

  return (
    <Modal.Root open={ouvert} onOpenChange={(etat) => !enregistrement && setOuvert(etat)}>
      <Button variant="secondary" size="S" fullWidth startIcon={<Search />} disabled={desactive} onClick={lancer}>
        {TEXTES.rechercher}
      </Button>
      <Modal.Content>
        <Modal.Header>
          <Modal.Title>{TEXTES.titre}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {!resultats && !erreur && (
            <Flex direction="column" gap={4} paddingTop={6} paddingBottom={6}>
              <Loader>Recherche en cours</Loader>
              <Typography variant="omega" textColor="neutral600" textAlign="center">
                {TEXTES.enCours}
              </Typography>
            </Flex>
          )}
          {erreur && (
            <Typography variant="omega" textColor="danger600">
              {erreur}
            </Typography>
          )}
          {resultats && (
            <Flex direction="column" alignItems="stretch" gap={5}>
              {CATEGORIES.map(({ cle, titre }) => (
                <Box key={cle}>
                  <Typography variant="sigma" textColor="neutral600" tag="h3">
                    {titre} ({resultats[cle].filter((p) => p.coche).length}/{resultats[cle].length})
                  </Typography>
                  <Flex direction="column" alignItems="stretch" gap={2} paddingTop={2}>
                    {resultats[cle].length === 0 && (
                      <Typography variant="pi" textColor="neutral500">
                        {TEXTES.aucun}
                      </Typography>
                    )}
                    {resultats[cle].map((p) => (
                      <Checkbox key={p.cle} checked={p.coche} onCheckedChange={(valeur) => basculer(cle, p.cle, valeur === true)}>
                        <Detail categorie={cle} p={p} />
                      </Checkbox>
                    ))}
                  </Flex>
                </Box>
              ))}
              <Typography variant="pi" textColor="neutral600">
                {TEXTES.manuels}
              </Typography>
              <Typography variant="pi" textColor="neutral500">
                {TEXTES.attribution}
              </Typography>
            </Flex>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Modal.Close>
            <Button variant="tertiary" disabled={enregistrement}>
              {TEXTES.annuler}
            </Button>
          </Modal.Close>
          <Button onClick={appliquer} disabled={!resultats} loading={enregistrement}>
            {TEXTES.appliquer}
          </Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
};

type ProprietesPanneau = {
  model: string;
  documentId?: string;
  document?: { adresse?: { latitude?: number | null; longitude?: number | null } | null };
};

/** Description du panneau, au format attendu par le Content Manager de Strapi. */
export const PanneauAcces = ({ model, documentId, document }: ProprietesPanneau) => {
  const { form } = useContentManagerContext();
  if (model !== LIEU) return null;
  const modifie = Boolean((form as { modified?: boolean } | undefined)?.modified);
  const localise = typeof document?.adresse?.latitude === 'number' && typeof document?.adresse?.longitude === 'number';
  const message = !documentId ? TEXTES.aEnregistrer : modifie ? TEXTES.modifie : !localise ? TEXTES.sansPosition : null;
  return {
    title: TEXTES.titre,
    content: (
      <Flex direction="column" alignItems="stretch" gap={3} width="100%">
        <Typography variant="pi" textColor="neutral600">
          {TEXTES.explication}
        </Typography>
        {documentId && <Recherche documentId={documentId} desactive={Boolean(message)} />}
        {message && (
          <Typography variant="pi" textColor="neutral600">
            {message}
          </Typography>
        )}
      </Flex>
    ),
  };
};
