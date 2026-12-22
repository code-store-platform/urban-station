import * as React from 'react';
import {
  Badge,
  Box,
  Button,
  Dialog,
  Field,
  Flex,
  Grid,
  IconButton,
  Modal,
  MultiSelect,
  MultiSelectOption,
  NumberInput,
  SingleSelect,
  SingleSelectOption,
  Table,
  Tbody,
  Td,
  Textarea,
  TextInput,
  Th,
  Thead,
  Toggle,
  Tr,
  Typography,
} from '@strapi/design-system';
import { Pencil, Plus, Trash } from '@strapi/icons';
import { ConfirmDialog, Layouts, Page, useFetchClient, useNotification, useRBAC } from '@strapi/strapi/admin';
import { ACTIONS, PLUGIN_ID, messageDErreur, viderLeCache, type ChampDecrit, type CleFournisseur, type Format, type Regle, type Reglages, type TypeDecrit } from '../api';
import { useTextes } from '../textes';

type Brouillon = Omit<Regle, 'id' | 'misAJourLe' | 'aRevoir'> & { id?: string };

const vide = (uid = ''): Brouillon => ({
  nom: '',
  active: true,
  uid,
  champ: '',
  sources: [],
  instructions: '',
  format: 'auto',
  longueurMax: null,
  fournisseur: null,
  modele: null,
  champsVides: true,
});

const formatsPour = (type?: string): Format[] => {
  switch (type) {
    case 'json':
      return ['auto', 'json'];
    case 'component':
    case 'enumeration':
    case 'media':
      return ['auto'];
    case 'blocks':
      return ['auto', 'markdown'];
    case 'richtext':
      return ['auto', 'markdown', 'html'];
    default:
      return ['auto', 'text', 'markdown', 'html', 'json'];
  }
};

/** Chemin lisible : « seo › metaDescription », « contenu › Image › legende » (champ d'un bloc). */
const cheminLisible = (c: ChampDecrit) => (c.zone ? `${c.parent} › ${c.nomDuComposant} › ${c.nomDuChamp}` : c.chemin.replace('.', ' › '));

const libelleDuChamp = (c: ChampDecrit, commeCible = false) => {
  if (c.zone) return `${cheminLisible(c)} (${c.type}, chaque bloc)`;
  if (c.type === 'media') return `${cheminLisible(c)} (${commeCible ? 'texte alternatif et légende des images' : c.multiple ? 'images' : 'image'})`;
  return `${cheminLisible(c)} (${c.type === 'component' ? (c.repetable ? 'composant répétable' : 'composant') : c.type})`;
};

/** Fenêtre de création ou de modification d'une règle. */
const EditeurRegle = ({
  initiale,
  types,
  reglages,
  jetonsIntegres,
  onFermer,
  onEnregistree,
}: {
  initiale: Brouillon;
  types: TypeDecrit[];
  reglages: Reglages | null;
  jetonsIntegres: string[];
  onFermer: () => void;
  onEnregistree: () => void;
}) => {
  const t = useTextes();
  const { post, put } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [regle, setRegle] = React.useState<Brouillon>(initiale);
  const [erreurs, setErreurs] = React.useState<Record<string, string>>({});
  const [enregistrement, setEnregistrement] = React.useState(false);
  const zoneInstructions = React.useRef<HTMLTextAreaElement>(null);

  const type = types.find((x) => x.uid === regle.uid);
  const cibles = type?.champs.filter((c) => c.cible) ?? [];
  const cible = cibles.find((c) => c.chemin === regle.champ);
  const sources = type?.champs.filter((c) => c.source && c.chemin !== regle.champ) ?? [];
  const formats = formatsPour(cible?.type);
  const fournisseur = regle.fournisseur ?? reglages?.fournisseurParDefaut;
  const modeles = fournisseur && reglages ? reglages.fournisseurs[fournisseur].modeles : [];
  const changer = (changement: Partial<Brouillon>) => setRegle((r) => ({ ...r, ...changement }));

  const insererJeton = (chemin: string) => {
    const jeton = `{{${chemin}}}`;
    const zone = zoneInstructions.current;
    const debut = zone?.selectionStart ?? regle.instructions.length;
    const fin = zone?.selectionEnd ?? regle.instructions.length;
    changer({ instructions: `${regle.instructions.slice(0, debut)}${jeton}${regle.instructions.slice(fin)}` });
    requestAnimationFrame(() => {
      zone?.focus();
      zone?.setSelectionRange(debut + jeton.length, debut + jeton.length);
    });
  };

  const enregistrer = async () => {
    setEnregistrement(true);
    setErreurs({});
    try {
      const { id, ...donnees } = regle;
      if (id) await put(`/${PLUGIN_ID}/regles/${id}`, donnees);
      else await post(`/${PLUGIN_ID}/regles`, donnees);
      viderLeCache();
      toggleNotification({ type: 'success', message: t('regles.enregistree') });
      onEnregistree();
    } catch (erreur) {
      const details = (erreur as { response?: { data?: { error?: { details?: { erreurs?: Record<string, string> } } } } })?.response?.data?.error?.details?.erreurs;
      if (details) setErreurs(details);
      toggleNotification({ type: 'danger', message: messageDErreur(erreur, t('regles.erreur')) });
    } finally {
      setEnregistrement(false);
    }
  };

  return (
    <Modal.Root open onOpenChange={(ouvert: boolean) => !ouvert && onFermer()}>
      <Modal.Content>
        <Modal.Header>
          <Modal.Title>{regle.id ? t('editeur.modification') : t('editeur.nouvelle')}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Grid.Root gap={5}>
            <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
              <Field.Root name="uid" error={erreurs.uid} required>
                <Field.Label>{t('editeur.type')}</Field.Label>
                <SingleSelect value={regle.uid} onChange={(v) => changer({ uid: String(v), champ: '', sources: [] })}>
                  {types.map((x) => (
                    <SingleSelectOption key={x.uid} value={x.uid}>
                      {x.nom}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
                <Field.Error />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
              <Field.Root name="champ" error={erreurs.champ} hint={t('editeur.champAide')} required>
                <Field.Label>{t('editeur.champ')}</Field.Label>
                <SingleSelect value={regle.champ} disabled={!type} onChange={(v) => changer({ champ: String(v), format: 'auto', sources: regle.sources.filter((s) => s !== v) })}>
                  {cibles.map((c) => (
                    <SingleSelectOption key={c.chemin} value={c.chemin}>
                      {libelleDuChamp(c, true)}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
                <Field.Error />
                <Field.Hint />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={12} direction="column" alignItems="stretch">
              <Field.Root name="sources" error={erreurs.sources} hint={t('editeur.sourcesAide')}>
                <Field.Label>{t('editeur.sources')}</Field.Label>
                <MultiSelect value={regle.sources} withTags disabled={!type} onChange={(v: string[]) => changer({ sources: v })}>
                  {sources.map((c) => (
                    <MultiSelectOption key={c.chemin} value={c.chemin}>
                      {libelleDuChamp(c)}
                    </MultiSelectOption>
                  ))}
                </MultiSelect>
                <Field.Error />
                <Field.Hint />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={12} direction="column" alignItems="stretch">
              <Field.Root
                name="instructions"
                error={erreurs.instructions}
                hint={t('editeur.instructionsAide', {
                  exemple1: `{{${sources.find((c) => !c.parent)?.chemin ?? 'titre'}}}`,
                  exemple2: `{{${sources.find((c) => c.relationVers)?.chemin ?? 'rubrique.nom'}}}`,
                  integres: jetonsIntegres.map((j) => `{{${j}}}`).join(', '),
                })}
                required
              >
                <Field.Label>{t('editeur.instructions')}</Field.Label>
                <Textarea ref={zoneInstructions} value={regle.instructions} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => changer({ instructions: e.target.value })} style={{ minHeight: '10rem' }} />
                <Field.Error />
                <Field.Hint />
              </Field.Root>
              <Flex gap={1} wrap="wrap" paddingTop={2}>
                <Typography variant="pi" textColor="neutral600">
                  {t('editeur.jetons')}
                </Typography>
                {[...regle.sources, ...jetonsIntegres].map((chemin) => (
                  <Button key={chemin} variant="ghost" size="S" onClick={() => insererJeton(chemin)}>
                    {`{{${chemin}}}`}
                  </Button>
                ))}
              </Flex>
            </Grid.Item>
            <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
              <Field.Root name="format" error={erreurs.format}>
                <Field.Label>{t('editeur.format')}</Field.Label>
                <SingleSelect value={regle.format} onChange={(v) => changer({ format: v as Format })} disabled={formats.length < 2}>
                  {formats.map((f) => (
                    <SingleSelectOption key={f} value={f}>
                      {t(`format.${f}` as 'format.auto')}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
                <Field.Error />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
              <Field.Root
                name="longueurMax"
                error={erreurs.longueurMax}
                hint={
                  cible?.type === 'media'
                    ? t('editeur.longueurImage')
                    : [t('editeur.longueurAide'), cible?.longueurMax ? t('editeur.longueurSchema', { max: cible.longueurMax }) : ''].filter(Boolean).join(' ')
                }
              >
                <Field.Label>{t('editeur.longueur')}</Field.Label>
                <NumberInput value={regle.longueurMax ?? undefined} onValueChange={(v) => changer({ longueurMax: v ?? null })} />
                <Field.Error />
                <Field.Hint />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
              <Field.Root name="fournisseur" error={erreurs.fournisseur}>
                <Field.Label>{t('editeur.fournisseur')}</Field.Label>
                <SingleSelect value={regle.fournisseur ?? ''} onChange={(v) => changer({ fournisseur: (v || null) as CleFournisseur | null, modele: null })}>
                  <SingleSelectOption value="">{t('editeur.parDefaut')}</SingleSelectOption>
                  {(['anthropic', 'openai'] as const).map((cle) => (
                    <SingleSelectOption key={cle} value={cle}>
                      {reglages?.fournisseurs[cle].nom ?? cle}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
                <Field.Error />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
              <Field.Root name="modele" error={erreurs.modele}>
                <Field.Label>{t('editeur.modele')}</Field.Label>
                <SingleSelect value={regle.modele ?? ''} onChange={(v) => changer({ modele: v ? String(v) : null })}>
                  <SingleSelectOption value="">{t('editeur.parDefaut')}</SingleSelectOption>
                  {[...new Set([...modeles, ...(regle.modele ? [regle.modele] : [])])].map((m) => (
                    <SingleSelectOption key={m} value={m}>
                      {m}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
                <Field.Error />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
              <Field.Root name="nom">
                <Field.Label>{t('editeur.nom')}</Field.Label>
                <TextInput value={regle.nom} onChange={(e: React.ChangeEvent<HTMLInputElement>) => changer({ nom: e.target.value })} />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={3} s={6} direction="column" alignItems="stretch">
              <Field.Root name="active">
                <Field.Label>{t('editeur.active')}</Field.Label>
                <Toggle checked={regle.active} onChange={(e: React.ChangeEvent<HTMLInputElement>) => changer({ active: e.target.checked })} onLabel={t('editeur.oui')} offLabel={t('editeur.non')} />
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={3} s={6} direction="column" alignItems="stretch">
              <Field.Root name="champsVides" hint={cible?.type === 'media' ? t('editeur.champsVidesImage') : undefined}>
                <Field.Label>{t('editeur.champsVides')}</Field.Label>
                <Toggle checked={regle.champsVides && cible?.type !== 'media'} disabled={cible?.type === 'media'} onChange={(e: React.ChangeEvent<HTMLInputElement>) => changer({ champsVides: e.target.checked })} onLabel={t('editeur.oui')} offLabel={t('editeur.non')} />
              </Field.Root>
            </Grid.Item>
          </Grid.Root>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="tertiary" onClick={onFermer}>
            {t('editeur.annuler')}
          </Button>
          <Button onClick={enregistrer} loading={enregistrement} disabled={!regle.uid || !regle.champ || !regle.instructions.trim()}>
            {t('editeur.enregistrer')}
          </Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
};

/** Page Réglages › Assistant IA › Règles de génération. */
const PageRegles = () => {
  const t = useTextes();
  const { get, del } = useFetchClient();
  const { toggleNotification } = useNotification();
  const {
    allowedActions: { canUpdate },
  } = useRBAC({ update: [{ action: ACTIONS.modifier, subject: null }] });
  const [donnees, setDonnees] = React.useState<{ regles: Regle[]; types: TypeDecrit[]; jetonsIntegres: string[] } | null>(null);
  const [reglages, setReglages] = React.useState<Reglages | null>(null);
  const [edition, setEdition] = React.useState<Brouillon | null>(null);
  const [aSupprimer, setASupprimer] = React.useState<Regle | null>(null);

  const charger = React.useCallback(async () => {
    try {
      const { data } = await get<{ data: Regle[]; meta: { typesDeContenu: TypeDecrit[]; jetonsIntegres: string[] } }>(`/${PLUGIN_ID}/regles`);
      setDonnees({ regles: data.data, types: data.meta.typesDeContenu, jetonsIntegres: data.meta.jetonsIntegres });
    } catch (erreur) {
      toggleNotification({ type: 'danger', message: messageDErreur(erreur, t('regles.erreur')) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    charger();
    get<{ data: Reglages }>(`/${PLUGIN_ID}/reglages`)
      .then(({ data }) => setReglages(data.data))
      .catch(() => setReglages(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!donnees) return <Page.Loading />;
  const nomDuType = (uid: string) => donnees.types.find((x) => x.uid === uid)?.nom ?? uid;
  const nomDuChamp = (uid: string, chemin: string) => {
    const c = donnees.types.find((x) => x.uid === uid)?.champs.find((x) => x.chemin === chemin);
    return c ? cheminLisible(c) : chemin;
  };
  const modeleDe = (r: Regle) => {
    if (r.modele) return r.modele;
    const cle = r.fournisseur ?? reglages?.fournisseurParDefaut;
    return cle && reglages ? t('regles.parDefaut', { modele: reglages.fournisseurs[cle].modeleParDefaut }) : '—';
  };

  const supprimer = async () => {
    if (!aSupprimer) return;
    try {
      await del(`/${PLUGIN_ID}/regles/${aSupprimer.id}`);
      viderLeCache();
      toggleNotification({ type: 'success', message: t('regles.supprimee') });
      await charger();
    } catch (erreur) {
      toggleNotification({ type: 'danger', message: messageDErreur(erreur, t('regles.erreur')) });
    } finally {
      setASupprimer(null);
    }
  };

  const regles = [...donnees.regles].sort((a, b) => nomDuType(a.uid).localeCompare(nomDuType(b.uid)) || a.champ.localeCompare(b.champ));

  return (
    <Page.Main>
      <Page.Title>{t('regles.titre')}</Page.Title>
      <Layouts.Header
        title={t('regles.titre')}
        subtitle={t('regles.sousTitre')}
        primaryAction={
          <Button startIcon={<Plus />} onClick={() => setEdition(vide(donnees.types[0]?.uid))} disabled={!canUpdate}>
            {t('regles.ajouter')}
          </Button>
        }
      />
      <Layouts.Content>
        {regles.length === 0 ? (
          <Box background="neutral0" padding={8} shadow="filterShadow" hasRadius>
            <Flex direction="column" gap={4}>
              <Typography textColor="neutral600">{t('regles.aucune')}</Typography>
              {canUpdate ? (
                <Button variant="secondary" startIcon={<Plus />} onClick={() => setEdition(vide(donnees.types[0]?.uid))}>
                  {t('regles.ajouter')}
                </Button>
              ) : null}
            </Flex>
          </Box>
        ) : (
          <Table colCount={6} rowCount={regles.length + 1}>
            <Thead>
              <Tr>
                <Th>
                  <Typography variant="sigma">{t('regles.colType')}</Typography>
                </Th>
                <Th>
                  <Typography variant="sigma">{t('regles.colChamp')}</Typography>
                </Th>
                <Th>
                  <Typography variant="sigma">{t('regles.colSources')}</Typography>
                </Th>
                <Th>
                  <Typography variant="sigma">{t('regles.colModele')}</Typography>
                </Th>
                <Th>
                  <Typography variant="sigma">{t('regles.colEtat')}</Typography>
                </Th>
                <Th>
                  <span />
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {regles.map((r) => (
                <Tr key={r.id}>
                  <Td>
                    <Typography>{nomDuType(r.uid)}</Typography>
                  </Td>
                  <Td>
                    <Flex direction="column" alignItems="flex-start">
                      <Typography fontWeight="semiBold">{nomDuChamp(r.uid, r.champ)}</Typography>
                      {r.nom ? (
                        <Typography variant="pi" textColor="neutral600">
                          {r.nom}
                        </Typography>
                      ) : null}
                    </Flex>
                  </Td>
                  <Td>
                    <Typography textColor="neutral600" ellipsis style={{ maxWidth: '18rem', display: 'block' }}>
                      {r.sources.join(', ') || '—'}
                    </Typography>
                  </Td>
                  <Td>
                    <Typography textColor="neutral600">{modeleDe(r)}</Typography>
                  </Td>
                  <Td>
                    {r.aRevoir ? (
                      <Badge textColor="danger600" backgroundColor="danger100">
                        {t('regles.aRevoir', { raison: r.aRevoir })}
                      </Badge>
                    ) : (
                      <Badge textColor={r.active ? 'success600' : 'neutral600'} backgroundColor={r.active ? 'success100' : 'neutral150'}>
                        {r.active ? t('regles.active') : t('regles.inactive')}
                      </Badge>
                    )}
                  </Td>
                  <Td>
                    <Flex gap={1} justifyContent="flex-end">
                      <IconButton label={t('regles.modifier')} variant="ghost" onClick={() => setEdition({ ...r })} disabled={!canUpdate}>
                        <Pencil />
                      </IconButton>
                      <IconButton label={t('regles.supprimer')} variant="ghost" onClick={() => setASupprimer(r)} disabled={!canUpdate}>
                        <Trash />
                      </IconButton>
                    </Flex>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </Layouts.Content>
      {edition ? (
        <EditeurRegle
          initiale={edition}
          types={donnees.types}
          reglages={reglages}
          jetonsIntegres={donnees.jetonsIntegres}
          onFermer={() => setEdition(null)}
          onEnregistree={() => {
            setEdition(null);
            charger();
          }}
        />
      ) : null}
      <Dialog.Root open={Boolean(aSupprimer)} onOpenChange={(ouvert: boolean) => !ouvert && setASupprimer(null)}>
        <ConfirmDialog onConfirm={supprimer}>{aSupprimer ? t('regles.confirmerSuppression', { champ: aSupprimer.champ }) : ''}</ConfirmDialog>
      </Dialog.Root>
    </Page.Main>
  );
};

const PageProtegee = () => (
  <Page.Protect permissions={[{ action: ACTIONS.lire, subject: null }]}>
    <PageRegles />
  </Page.Protect>
);

export default PageProtegee;
