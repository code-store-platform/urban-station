import * as React from 'react';
import type { StrapiApp } from '@strapi/strapi/admin';
import { ACTIONS, PLUGIN_ID } from './api';
import { BoutonChamp } from './components/BoutonChamp';
import { ActionChampsVides } from './components/ChampsVides';
import { traductions } from './textes';

/**
 * Partie admin du plugin « ai-field-assistant » :
 * - Réglages › Assistant IA : fournisseurs et modèles, bibliothèque de règles ;
 * - écran d'édition : bouton « Remplir / Régénérer » à côté des champs visés par une règle ;
 * - panneau du document : action « Remplir les champs vides (IA) ».
 */

/**
 * Types de champ qui peuvent porter le bouton (le bouton vérifie ensuite qu'une règle les vise).
 * Les champs des blocs d'une zone dynamique passent par les composants : leur chemin
 * (« contenu.3.legende ») est lu à l'affichage.
 */
const TYPES_AVEC_BOUTON = ['string', 'text', 'richtext', 'blocks', 'json', 'email', 'enumeration', 'component', 'media'];

/** Un bouton qui échoue (contexte inattendu, par exemple l'historique) ne doit pas casser la page. */
class SansErreur extends React.Component<{ children: React.ReactNode }, { erreur: boolean }> {
  state = { erreur: false };

  static getDerivedStateFromError() {
    return { erreur: true };
  }

  componentDidCatch(erreur: unknown) {
    console.error('[ai-field-assistant] Bouton du champ désactivé après une erreur :', erreur);
  }

  render() {
    return this.state.erreur ? null : this.props.children;
  }
}

type ChampDeMiseEnPage = { name: string; type: string; labelAction?: React.ReactNode };
type MiseEnPage = {
  layout: ChampDeMiseEnPage[][][];
  components: Record<string, { layout: ChampDeMiseEnPage[][] }>;
};

const avecBouton = (champ: ChampDeMiseEnPage, position: { chemin?: string; composant?: string }): ChampDeMiseEnPage => ({
  ...champ,
  // On garde l'action déjà présente (par exemple l'icône d'i18n)
  labelAction: (
    <>
      {champ.labelAction}
      <SansErreur>
        <BoutonChamp chemin={position.chemin} composant={position.composant} nomLocal={champ.name} />
      </SansErreur>
    </>
  ),
});

export default {
  register(app: StrapiApp) {
    app.registerPlugin({ id: PLUGIN_ID, name: PLUGIN_ID });
    app.addSettingsLink({ id: PLUGIN_ID, intlLabel: { id: `${PLUGIN_ID}.section.titre`, defaultMessage: 'AI assistant' } }, [
      {
        id: 'fournisseurs',
        to: `${PLUGIN_ID}/fournisseurs`,
        intlLabel: { id: `${PLUGIN_ID}.lien.fournisseurs`, defaultMessage: 'Providers and models' },
        Component: () => import('./pages/Fournisseurs'),
        permissions: [{ action: ACTIONS.lire, subject: null }],
      },
      {
        id: 'regles',
        to: `${PLUGIN_ID}/regles`,
        intlLabel: { id: `${PLUGIN_ID}.lien.regles`, defaultMessage: 'Generation rules' },
        Component: () => import('./pages/Regles'),
        permissions: [{ action: ACTIONS.lireRegles, subject: null }],
      },
    ]);
  },

  bootstrap(app: StrapiApp) {
    // Boutons des champs : sur les champs du type de contenu (chemin connu ici) et sur
    // ceux des composants (chemin lu à l'affichage, car un composant sert à plusieurs endroits).
    app.registerHook('Admin/CM/pages/EditView/mutate-edit-view-layout', ({ layout, query }: { layout: MiseEnPage; query: unknown }) => ({
      query,
      layout: {
        ...layout,
        layout: layout.layout.map((panneau) => panneau.map((ligne) => ligne.map((champ) => (TYPES_AVEC_BOUTON.includes(champ.type) ? avecBouton(champ, { chemin: champ.name }) : champ)))),
        components: Object.fromEntries(
          Object.entries(layout.components).map(([uid, composant]) => [
            uid,
            {
              ...composant,
              layout: composant.layout.map((ligne) => ligne.map((champ) => (TYPES_AVEC_BOUTON.includes(champ.type) ? avecBouton(champ, { composant: uid }) : champ))),
            },
          ])
        ),
      },
    }));

    const contentManager = app.getPlugin('content-manager') as unknown as {
      apis: { addDocumentAction: (modifier: (actions: unknown[]) => unknown[]) => void };
    };
    contentManager.apis.addDocumentAction((actions) => [...actions, ActionChampsVides]);
  },

  async registerTrads({ locales }: { locales: string[] }) {
    return locales.map((locale) => ({ data: traductions[locale] ?? traductions.en, locale }));
  },
};
