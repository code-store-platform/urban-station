import * as React from 'react';
import {
  unstable_useContentManagerContext as useContentManagerContext,
  useAuth,
  useFetchClient,
  useQueryParams,
} from '@strapi/strapi/admin';
import { ACTIONS, PLUGIN_ID, reglesPour, type Generation, type RegleUtilisable } from './api';
import { choisirRacines } from './formulaire';

type Formulaire = {
  values: Record<string, unknown>;
  onChange: (nom: string, valeur: unknown) => void;
};

/**
 * Ce dont ont besoin les boutons de l'écran d'édition : les règles du type de contenu
 * (un seul appel partagé), le formulaire, et la génération.
 */
export const useAssistant = () => {
  const contexte = useContentManagerContext() as unknown as { model: string; id?: string; form: Formulaire };
  const { model, id, form } = contexte;
  const documentId = id && id !== 'create' ? id : null;
  const [{ query }] = useQueryParams<{ plugins?: { i18n?: { locale?: string } } }>();
  const locale = query?.plugins?.i18n?.locale ?? null;
  const peutUtiliser = useAuth('AiFieldAssistant', (etat) => etat.permissions.some((p) => p.action === ACTIONS.utiliser));
  const { get, post } = useFetchClient();
  const [regles, setRegles] = React.useState<RegleUtilisable[] | null>(null);

  React.useEffect(() => {
    if (!peutUtiliser || !model) {
      setRegles([]);
      return undefined;
    }
    let actif = true;
    reglesPour(get, model, documentId, locale).then((r) => actif && setRegles(r));
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peutUtiliser, model, documentId, locale]);

  /** instance : bloc visé (règle de zone dynamique) ; fichier : image visée (règle de champ média). */
  const generer = React.useCallback(
    async (regle: RegleUtilisable, valeurs: Record<string, unknown>, cible: { instance?: number; fichier?: number } = {}) => {
      const { data } = await post<{ data: Generation }>(`/${PLUGIN_ID}/assistant/generer`, {
        uid: model,
        documentId,
        locale,
        regleId: regle.id,
        valeurs: choisirRacines(valeurs, regle.racines),
        ...(cible.instance !== undefined ? { instance: cible.instance } : {}),
        ...(cible.fichier !== undefined ? { fichier: cible.fichier } : {}),
      });
      return data.data;
    },
    [post, model, documentId, locale]
  );

  return { model, documentId, locale, form, regles, generer };
};
