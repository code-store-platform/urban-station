import * as React from 'react';
import { Combobox, ComboboxOption } from '@strapi/design-system';
import { useFetchClient, useField } from '@strapi/strapi/admin';

type Props = {
  /** Nom du champ dans le formulaire du filtre (fourni par Strapi). */
  name: string;
  'aria-label'?: string;
  /** Type de contenu visé par la relation et champ qui porte son nom. */
  cible: string;
  champ: string;
};

/**
 * Valeur d'un filtre sur une relation (rubrique, lieu) : une liste déroulante des
 * contenus existants, avec recherche, à la place du champ de saisie libre de Strapi
 * où il fallait taper le nom exact. Le filtre porte sur le nom du contenu choisi.
 */
export const FiltreRelation = ({ name, cible, champ, ...reste }: Props) => {
  const { get } = useFetchClient();
  const field = useField<string>(name);
  const [noms, setNoms] = React.useState<string[]>([]);
  const [chargement, setChargement] = React.useState(true);

  React.useEffect(() => {
    let actif = true;
    get<{ results: Array<Record<string, unknown>> }>(`/content-manager/collection-types/${cible}`, {
      params: { page: 1, pageSize: 100, sort: `${champ}:ASC` },
    })
      .then(({ data }) => {
        if (!actif) return;
        const trouves = data.results.map((contenu) => contenu[champ]).filter((nom): nom is string => typeof nom === 'string');
        setNoms([...new Set(trouves)]);
      })
      .catch(() => {
        // Liste indisponible (droits insuffisants, par exemple) : le filtre reste vide.
        if (actif) setNoms([]);
      })
      .finally(() => {
        if (actif) setChargement(false);
      });
    return () => {
      actif = false;
    };
  }, [get, cible, champ]);

  return (
    <Combobox
      aria-label={reste['aria-label']}
      value={field.value ?? ''}
      onChange={(valeur: string | null) => field.onChange(name, valeur ?? '')}
      loading={chargement}
      placeholder="Choisir…"
      noOptionsMessage={() => 'Aucun résultat'}
    >
      {noms.map((nom) => (
        <ComboboxOption key={nom} value={nom}>
          {nom}
        </ComboboxOption>
      ))}
    </Combobox>
  );
};
