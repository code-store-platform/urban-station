import * as React from 'react';
import { Box, Button, Field, Flex, Grid, NumberInput, SingleSelect, SingleSelectOption, Tag, TextInput, Toggle, Typography } from '@strapi/design-system';
import { Check, Cross, Plus } from '@strapi/icons';
import { Layouts, Page, useFetchClient, useNotification, useRBAC } from '@strapi/strapi/admin';
import { ACTIONS, PLUGIN_ID, detailsDErreur, messageDErreur, viderLeCache, type CleFournisseur, type Reglages } from '../api';
import { useTextes } from '../textes';

type BrouillonFournisseur = { actif: boolean; urlDeBase: string; modeles: string[]; modeleParDefaut: string; nouvelleCle: string; supprimerCle: boolean };
type Brouillon = { fournisseurParDefaut: CleFournisseur; fournisseurs: Record<CleFournisseur, BrouillonFournisseur>; limites: Reglages['limites'] };

const CLES: CleFournisseur[] = ['anthropic', 'openai'];

const versBrouillon = (r: Reglages): Brouillon => ({
  fournisseurParDefaut: r.fournisseurParDefaut,
  fournisseurs: Object.fromEntries(
    CLES.map((cle) => {
      const f = r.fournisseurs[cle];
      return [cle, { actif: f.actif, urlDeBase: f.urlDeBase, modeles: f.modeles, modeleParDefaut: f.modeleParDefaut, nouvelleCle: '', supprimerCle: false }];
    })
  ) as Brouillon['fournisseurs'],
  limites: r.limites,
});

const Carte = ({ children }: { children: React.ReactNode }) => (
  <Box background="neutral0" padding={6} shadow="filterShadow" hasRadius>
    {children}
  </Box>
);

/** Page Réglages › Assistant IA › Fournisseurs et modèles. */
const PageFournisseurs = () => {
  const t = useTextes();
  const { get, put, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const {
    allowedActions: { canUpdate },
  } = useRBAC({ update: [{ action: ACTIONS.modifier, subject: null }] });
  const [reglages, setReglages] = React.useState<Reglages | null>(null);
  const [brouillon, setBrouillon] = React.useState<Brouillon | null>(null);
  const [enregistrement, setEnregistrement] = React.useState(false);
  const [test, setTest] = React.useState<CleFournisseur | null>(null);
  const [nouveauxModeles, setNouveauxModeles] = React.useState<Record<string, string>>({});
  // Erreurs renvoyées par le serveur, par champ : « openai.urlDeBase », « limites.delaiSecondes »…
  const [erreurs, setErreurs] = React.useState<Record<string, string>>({});
  const retenirErreurs = (erreur: unknown) => setErreurs((detailsDErreur(erreur).erreurs as Record<string, string> | undefined) ?? {});
  const effacerErreurs = (...cles: string[]) =>
    setErreurs((actuelles) => (cles.some((c) => c in actuelles) ? Object.fromEntries(Object.entries(actuelles).filter(([c]) => !cles.includes(c))) : actuelles));
  // Modèles disponibles chez chaque fournisseur (liste lue avec la clé, côté serveur)
  const [disponibles, setDisponibles] = React.useState<Partial<Record<CleFournisseur, string[]>>>({});

  const retenirDisponibles = (cle: CleFournisseur, modeles: unknown) => {
    if (Array.isArray(modeles)) setDisponibles((d) => ({ ...d, [cle]: modeles.map(String) }));
  };

  const chargerDisponibles = React.useCallback(
    (cle: CleFournisseur) =>
      post<{ data: { modeles: string[] | null } }>(`/${PLUGIN_ID}/reglages/modeles`, { fournisseur: cle })
        .then(({ data }) => retenirDisponibles(cle, data.data.modeles))
        .catch(() => undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  React.useEffect(() => {
    get<{ data: Reglages }>(`/${PLUGIN_ID}/reglages`)
      .then(({ data }) => {
        setReglages(data.data);
        setBrouillon(versBrouillon(data.data));
      })
      .catch((erreur) => toggleNotification({ type: 'danger', message: messageDErreur(erreur, t('fournisseurs.erreur')) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // À l'ouverture, liste des modèles pour chaque fournisseur qui a déjà une clé
  const listesChargees = React.useRef(false);
  React.useEffect(() => {
    if (!reglages || !canUpdate || listesChargees.current) return;
    listesChargees.current = true;
    CLES.filter((cle) => (reglages.fournisseurs[cle].cleEnregistree && !reglages.fournisseurs[cle].cleIllisible) || reglages.fournisseurs[cle].cleDeLaConfiguration).forEach(chargerDisponibles);
  }, [reglages, canUpdate, chargerDisponibles]);

  if (!reglages || !brouillon) return <Page.Loading />;
  const modifie = JSON.stringify(brouillon) !== JSON.stringify(versBrouillon(reglages));

  const changerFournisseur = (cle: CleFournisseur, changement: Partial<BrouillonFournisseur>) => {
    effacerErreurs(...Object.keys(changement).map((champ) => `${cle}.${champ}`));
    setBrouillon((b) => (b ? { ...b, fournisseurs: { ...b.fournisseurs, [cle]: { ...b.fournisseurs[cle], ...changement } } } : b));
  };

  /** Une clé est utilisable : saisie, enregistrée (et pas en cours de suppression) ou fournie par la configuration. */
  const aUneCle = (cle: CleFournisseur, b: Brouillon = brouillon) => {
    const f = b.fournisseurs[cle];
    const r = reglages.fournisseurs[cle];
    return Boolean(f.nouvelleCle.trim()) || (r.cleEnregistree && !r.cleIllisible && !f.supprimerCle) || r.cleDeLaConfiguration;
  };

  // Première clé d'un fournisseur : on l'active, et il devient le fournisseur par défaut si celui-ci n'a pas de clé
  const saisirCle = (cle: CleFournisseur, valeur: string) => {
    const r = reglages.fournisseurs[cle];
    const premiere = Boolean(valeur.trim()) && !r.cleEnregistree && !r.cleDeLaConfiguration;
    // Une clé saisie lève aussi l'erreur « changer d'adresse demande la clé »
    effacerErreurs(`${cle}.nouvelleCle`, `${cle}.urlDeBase`);
    setBrouillon((b) => {
      if (!b) return b;
      const f = { ...b.fournisseurs[cle], nouvelleCle: valeur, supprimerCle: false, ...(premiere ? { actif: true } : {}) };
      const suivant = { ...b, fournisseurs: { ...b.fournisseurs, [cle]: f } };
      const defaut = suivant.fournisseurParDefaut;
      if (premiere && defaut !== cle && !aUneCle(defaut, suivant)) suivant.fournisseurParDefaut = cle;
      return suivant;
    });
  };

  const ajouterModele = (cle: CleFournisseur, nom: string) => {
    const modele = nom.trim();
    if (!modele) return;
    const f = brouillon.fournisseurs[cle];
    if (!f.modeles.includes(modele)) changerFournisseur(cle, { modeles: [...f.modeles, modele], modeleParDefaut: f.modeleParDefaut || modele });
    setNouveauxModeles((n) => ({ ...n, [cle]: '' }));
  };

  const enregistrer = async () => {
    setEnregistrement(true);
    try {
      const { data } = await put<{ data: Reglages }>(`/${PLUGIN_ID}/reglages`, brouillon);
      const nouvellesCles = CLES.filter((cle) => brouillon.fournisseurs[cle].nouvelleCle.trim());
      setReglages(data.data);
      setBrouillon(versBrouillon(data.data));
      setErreurs({});
      viderLeCache();
      toggleNotification({ type: 'success', message: t('fournisseurs.enregistre') });
      nouvellesCles.filter((cle) => !disponibles[cle]).forEach(chargerDisponibles);
    } catch (erreur) {
      retenirErreurs(erreur);
      toggleNotification({ type: 'danger', message: messageDErreur(erreur, t('fournisseurs.erreur')) });
    } finally {
      setEnregistrement(false);
    }
  };

  // Essai avec les valeurs saisies, même non enregistrées : rien n'est stocké
  const tester = async (cle: CleFournisseur) => {
    const f = brouillon.fournisseurs[cle];
    setTest(cle);
    try {
      const { data } = await post<{ data: { fournisseur: string; modele: string | null; duree: number; modeles: string[] | null } }>(`/${PLUGIN_ID}/reglages/tester`, {
        fournisseur: cle,
        modele: f.modeleParDefaut,
        nouvelleCle: f.nouvelleCle,
        supprimerCle: f.supprimerCle,
        urlDeBase: f.urlDeBase,
      });
      retenirDisponibles(cle, data.data.modeles);
      const valeurs = { fournisseur: data.data.fournisseur, modele: data.data.modele ?? '', duree: data.data.duree };
      const message = !data.data.modele ? t('fournisseurs.cleValide', valeurs) : modifie ? t('fournisseurs.testOkEnregistrer', valeurs) : t('fournisseurs.testOk', valeurs);
      toggleNotification({ type: 'success', message });
    } catch (erreur) {
      retenirDisponibles(cle, detailsDErreur(erreur).modeles);
      retenirErreurs(erreur);
      toggleNotification({ type: 'danger', message: messageDErreur(erreur, t('champ.erreur')) });
    } finally {
      setTest(null);
    }
  };

  const etatDeLaCle = (cle: CleFournisseur) => {
    const f = reglages.fournisseurs[cle];
    if (brouillon.fournisseurs[cle].supprimerCle) return t('fournisseurs.cleSupprimee');
    if (f.cleIllisible) return t('fournisseurs.cleIllisible');
    if (f.cleEnregistree) return t('fournisseurs.cleEnregistree', { fin: f.finDeCle ?? '' });
    if (f.cleDeLaConfiguration) return t('fournisseurs.cleConfiguration', { fin: f.finDeCle ?? '' });
    return t('fournisseurs.cleAbsente');
  };

  return (
    <Page.Main>
      <Page.Title>{t('fournisseurs.titre')}</Page.Title>
      <Layouts.Header
        title={t('fournisseurs.titre')}
        subtitle={t('fournisseurs.sousTitre')}
        primaryAction={
          <Button startIcon={<Check />} onClick={enregistrer} loading={enregistrement} disabled={!modifie || !canUpdate}>
            {t('fournisseurs.enregistrer')}
          </Button>
        }
      />
      <Layouts.Content>
        <Flex direction="column" alignItems="stretch" gap={6}>
          <Carte>
            <Field.Root name="fournisseurParDefaut" hint={t('fournisseurs.parDefautAide')}>
              <Field.Label>{t('fournisseurs.parDefaut')}</Field.Label>
              <SingleSelect value={brouillon.fournisseurParDefaut} onChange={(v) => setBrouillon({ ...brouillon, fournisseurParDefaut: v as CleFournisseur })} disabled={!canUpdate}>
                {CLES.map((cle) => (
                  <SingleSelectOption key={cle} value={cle}>
                    {reglages.fournisseurs[cle].nom}
                  </SingleSelectOption>
                ))}
              </SingleSelect>
              <Field.Hint />
            </Field.Root>
            {!brouillon.fournisseurs[brouillon.fournisseurParDefaut].actif || !aUneCle(brouillon.fournisseurParDefaut) ? (
              <Box paddingTop={2}>
                <Typography variant="pi" textColor="warning600">
                  {t('fournisseurs.parDefautSansCle', { fournisseur: reglages.fournisseurs[brouillon.fournisseurParDefaut].nom })}
                </Typography>
              </Box>
            ) : null}
          </Carte>

          {CLES.map((cle) => {
            const f = brouillon.fournisseurs[cle];
            const nom = reglages.fournisseurs[cle].nom;
            const liste = disponibles[cle];
            const suggestions = (liste ?? reglages.modelesSuggeres[cle]).filter((m) => !f.modeles.includes(m));
            // Un alias (claude-sonnet-4-5) couvre ses versions datées (claude-sonnet-4-5-20250929)
            const introuvables = liste?.length ? f.modeles.filter((m) => !liste.some((id) => id === m || id.startsWith(`${m}-`))) : [];
            return (
              <Carte key={cle}>
                <Flex justifyContent="space-between" paddingBottom={4}>
                  <Typography variant="delta" tag="h2">
                    {nom}
                  </Typography>
                  <Button variant="secondary" size="S" onClick={() => tester(cle)} loading={test === cle} disabled={!canUpdate}>
                    {t('fournisseurs.tester')}
                  </Button>
                </Flex>
                <Grid.Root gap={5}>
                  <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
                    <Field.Root name={`${cle}-actif`}>
                      <Field.Label>{t('fournisseurs.actif')}</Field.Label>
                      <Toggle checked={f.actif} onChange={(e: React.ChangeEvent<HTMLInputElement>) => changerFournisseur(cle, { actif: e.target.checked })} onLabel={t('editeur.oui')} offLabel={t('editeur.non')} disabled={!canUpdate} />
                    </Field.Root>
                  </Grid.Item>
                  <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
                    <Field.Root name={`${cle}-cle`} hint={etatDeLaCle(cle)} error={erreurs[`${cle}.nouvelleCle`]}>
                      <Field.Label>{t('fournisseurs.cle')}</Field.Label>
                      <TextInput
                        type="password"
                        autoComplete="new-password"
                        value={f.nouvelleCle}
                        placeholder={reglages.fournisseurs[cle].finDeCle ? `••••••••${reglages.fournisseurs[cle].finDeCle}` : ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => saisirCle(cle, e.target.value)}
                        disabled={!canUpdate}
                      />
                      <Field.Error />
                      <Field.Hint />
                    </Field.Root>
                    {reglages.fournisseurs[cle].cleEnregistree && !f.supprimerCle ? (
                      <Box paddingTop={2}>
                        <Button variant="danger-light" size="S" onClick={() => changerFournisseur(cle, { supprimerCle: true, nouvelleCle: '' })} disabled={!canUpdate}>
                          {t('fournisseurs.supprimerCle')}
                        </Button>
                      </Box>
                    ) : null}
                  </Grid.Item>
                  <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
                    <Field.Root name={`${cle}-modeles`} hint={t('fournisseurs.modelesAide')} error={erreurs[`${cle}.modeles`]}>
                      <Field.Label>{t('fournisseurs.modeles')}</Field.Label>
                      <TextInput
                        value={nouveauxModeles[cle] ?? ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNouveauxModeles({ ...nouveauxModeles, [cle]: e.target.value })}
                        onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            ajouterModele(cle, nouveauxModeles[cle] ?? '');
                          }
                        }}
                        disabled={!canUpdate}
                      />
                      <Field.Error />
                      <Field.Hint />
                    </Field.Root>
                    <Flex gap={2} wrap="wrap" paddingTop={2}>
                      {f.modeles.map((m) => (
                        <Tag
                          key={m}
                          icon={<Cross />}
                          disabled={!canUpdate}
                          onClick={() => changerFournisseur(cle, { modeles: f.modeles.filter((x) => x !== m), modeleParDefaut: f.modeleParDefaut === m ? (f.modeles.find((x) => x !== m) ?? '') : f.modeleParDefaut })}
                        >
                          {m}
                        </Tag>
                      ))}
                      {liste
                        ? null
                        : suggestions.map((m) => (
                            <Button key={m} variant="ghost" size="S" startIcon={<Plus />} onClick={() => ajouterModele(cle, m)} disabled={!canUpdate}>
                              {m}
                            </Button>
                          ))}
                    </Flex>
                    {liste && suggestions.length ? (
                      <Box paddingTop={2}>
                        <SingleSelect
                          aria-label={t('fournisseurs.disponibles', { fournisseur: nom, nombre: suggestions.length })}
                          placeholder={t('fournisseurs.disponibles', { fournisseur: nom, nombre: suggestions.length })}
                          value={null}
                          onChange={(v) => ajouterModele(cle, String(v))}
                          disabled={!canUpdate}
                        >
                          {suggestions.map((m) => (
                            <SingleSelectOption key={m} value={m}>
                              {m}
                            </SingleSelectOption>
                          ))}
                        </SingleSelect>
                      </Box>
                    ) : null}
                    {!liste && canUpdate ? (
                      <Box paddingTop={2}>
                        <Typography variant="pi" textColor="neutral600">
                          {t('fournisseurs.disponiblesAide', { fournisseur: nom })}
                        </Typography>
                      </Box>
                    ) : null}
                    {introuvables.length ? (
                      <Box paddingTop={2}>
                        <Typography variant="pi" textColor="warning600">
                          {t('fournisseurs.introuvables', { fournisseur: nom, modeles: introuvables.join(', ') })}
                        </Typography>
                      </Box>
                    ) : null}
                  </Grid.Item>
                  <Grid.Item col={6} s={12} direction="column" alignItems="stretch">
                    <Field.Root name={`${cle}-modeleParDefaut`} error={erreurs[`${cle}.modeleParDefaut`]}>
                      <Field.Label>{t('fournisseurs.modeleParDefaut')}</Field.Label>
                      <SingleSelect value={f.modeleParDefaut} onChange={(v) => changerFournisseur(cle, { modeleParDefaut: String(v) })} disabled={!canUpdate || !f.modeles.length}>
                        {f.modeles.map((m) => (
                          <SingleSelectOption key={m} value={m}>
                            {m}
                          </SingleSelectOption>
                        ))}
                      </SingleSelect>
                      <Field.Error />
                    </Field.Root>
                  </Grid.Item>
                  <Grid.Item col={12} direction="column" alignItems="stretch">
                    <Field.Root name={`${cle}-url`} hint={t('fournisseurs.urlAide')} error={erreurs[`${cle}.urlDeBase`]}>
                      <Field.Label>{t('fournisseurs.url')}</Field.Label>
                      <TextInput value={f.urlDeBase} onChange={(e: React.ChangeEvent<HTMLInputElement>) => changerFournisseur(cle, { urlDeBase: e.target.value })} disabled={!canUpdate} />
                      <Field.Error />
                      <Field.Hint />
                    </Field.Root>
                  </Grid.Item>
                </Grid.Root>
              </Carte>
            );
          })}

          <Carte>
            <Box paddingBottom={4}>
              <Typography variant="delta" tag="h2">
                {t('fournisseurs.limites')}
              </Typography>
            </Box>
            <Grid.Root gap={5}>
              {(
                [
                  ['imagesMax', 'fournisseurs.imagesMax'],
                  ['delaiSecondes', 'fournisseurs.delai'],
                  ['caracteresParSource', 'fournisseurs.caracteres'],
                ] as const
              ).map(([cle, libelle]) => (
                <Grid.Item key={cle} col={4} s={12} direction="column" alignItems="stretch">
                  <Field.Root name={cle} error={erreurs[`limites.${cle}`]}>
                    <Field.Label>{t(libelle)}</Field.Label>
                    <NumberInput
                      value={brouillon.limites[cle]}
                      onValueChange={(v) => {
                        effacerErreurs(`limites.${cle}`);
                        setBrouillon({ ...brouillon, limites: { ...brouillon.limites, [cle]: v ?? 0 } });
                      }}
                      disabled={!canUpdate}
                    />
                    <Field.Error />
                  </Field.Root>
                </Grid.Item>
              ))}
            </Grid.Root>
          </Carte>
        </Flex>
      </Layouts.Content>
    </Page.Main>
  );
};

const PageProtegee = () => (
  <Page.Protect permissions={[{ action: ACTIONS.lire, subject: null }]}>
    <PageFournisseurs />
  </Page.Protect>
);

export default PageProtegee;
