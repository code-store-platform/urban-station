# Assistant IA des champs (`ai-field-assistant`)

Plugin Strapi 5 générique : il remplit les champs du Content Manager avec Anthropic ou OpenAI, selon des règles que l'on configure dans les Réglages. Il passe par le [Vercel AI SDK](https://ai-sdk.dev) et par les API d'extension officielles de Strapi. Il ne demande ni fork de Strapi, ni dépendance commerciale, ni modification des schémas de contenu.

- Un bouton ✨ **Remplir / Régénérer avec l'IA** apparaît à côté de chaque champ qui a une règle.
- L'action **Remplir les champs vides (IA)**, dans le menu « … » du document, traite d'un coup tous les champs vides qui ont une règle.
- La génération part des valeurs **actuelles du formulaire**, même non enregistrées. La réponse est injectée dans le champ **sans enregistrer ni publier** : la personne relit, puis enregistre elle-même. Un bouton ↺ permet de revenir à la valeur précédente tant que le champ n'a pas été retouché.

## Installation

Le plugin vit dans `src/plugins/ai-field-assistant` et s'active dans `config/plugins.ts` :

```ts
'ai-field-assistant': {
  enabled: true,
  resolve: './src/plugins/ai-field-assistant',
  config: {
    // Facultatif : clés lues dans l'environnement, utilisées si aucune clé n'est saisie dans les Réglages
    providers: {
      anthropic: { apiKey: env('ANTHROPIC_API_KEY') },
      openai: { apiKey: env('OPENAI_API_KEY') },
    },
  },
},
```

Le projet doit déclarer ces dépendances (déjà faites ici) : `ai`, `@ai-sdk/anthropic`, `@ai-sdk/openai` et `zod`. Pour réutiliser le plugin dans un autre projet Strapi 5, copiez le dossier, ajoutez ces quatre dépendances et l'entrée ci-dessus. La variable `ENCRYPTION_KEY` doit être définie : elle sert à chiffrer les clés API en base.

## Réglages › Assistant IA › Fournisseurs et modèles

Pour chaque fournisseur (Anthropic, OpenAI) :

- **Activé** : un fournisseur désactivé n'est jamais appelé. Saisir la première clé d'un fournisseur l'active. S'il n'y a pas encore de clé pour le fournisseur par défaut, celui-ci devient aussi le fournisseur par défaut. Un avertissement apparaît si le fournisseur par défaut n'a pas de clé ou n'est pas activé.
- **Clé API** : elle est chiffrée avec `ENCRYPTION_KEY` puis stockée côté serveur, dans le magasin du plugin. Elle n'est jamais renvoyée au navigateur, qui voit seulement « clé enregistrée (…1234) ». Une clé saisie ici est prioritaire sur la variable d'environnement. La clé de la variable d'environnement ne sert qu'avec l'adresse officielle du fournisseur.
- **Modèles proposés** et **modèle par défaut** : la liste est libre (tapez un nom puis Entrée). Le menu « Ajouter un modèle disponible » liste les modèles de texte proposés par le fournisseur pour cette clé, du plus récent au plus ancien. Cette liste est lue à l'ouverture de la page et après chaque test ; l'appel est gratuit et ne consomme aucun jeton. Un modèle de votre liste absent de celle du fournisseur est signalé.
- **Adresse de l'API** (facultatif) : pour un proxy ou un service compatible. Laissez vide pour l'adresse officielle. Passer à une autre adresse que l'adresse officielle demande de saisir la clé à utiliser avec elle, dans la même opération (essai ou enregistrement) : une clé déjà connue du serveur n'est jamais envoyée à une nouvelle adresse. Revenir à l'adresse officielle ne demande rien.
- **Tester la connexion** : utilise les valeurs saisies, même non enregistrées (clé, adresse, modèle par défaut). Le test lit la liste des modèles, puis envoie un appel minimal au modèle par défaut. Rien n'est enregistré : cliquez ensuite sur « Enregistrer ».

Section **Limites** : nombre maximal d'images envoyées par génération (4 par défaut, de 0 à 10), délai maximal **par appel** au modèle (60 s, de 10 à 300 ; une relance a droit au même délai), taille maximale d'un champ source (20 000 caractères, de 1 000 à 200 000). Une valeur hors de ces bornes est refusée à l'enregistrement.

Modèles OpenAI qui raisonnent (`gpt-5`, `o4-mini`…) : l'assistant leur demande un effort de raisonnement faible et ajoute une marge au nombre de jetons de sortie, car leur raisonnement est compté dedans. Les modèles que le catalogue de `@ai-sdk/openai` déclare sans raisonnement ne sont pas concernés.

## Réglages › Assistant IA › Règles de génération

Une règle concerne **un champ d'un type de contenu**. Il y a au plus une règle par champ.

| Réglage | Rôle |
| --- | --- |
| Type de contenu, champ cible | Le champ à remplir. |
| Champs sources | Les champs lus et envoyés au modèle (20 au plus) : textes, rich text, JSON, composants, zones dynamiques, relations, images. |
| Instructions (system prompt) | Le texte envoyé au modèle. Il peut contenir des jetons, voir plus bas. |
| Format de sortie | `auto`, texte, Markdown, HTML ou JSON, selon le type du champ. |
| Longueur maximale | En caractères. Pour un composant répétable, c'est le nombre maximal d'éléments. La limite du schéma (`maxLength`) s'applique aussi. |
| Fournisseur, modèle | « Par défaut » reprend les Réglages. |
| Active, Remplir les champs vides | Pour mettre une règle de côté, ou l'exclure de l'action groupée. |

Une règle passe **« À revoir »** si son champ cible ou un champ source disparaît du schéma. Elle est alors ignorée jusqu'à correction.

### Jetons

Dans les instructions, `{{nomDuChamp}}` est remplacé par la valeur actuelle du formulaire, convertie en texte : `{{titre}}`, `{{contenu}}`, `{{seo.metaTitre}}` pour un champ de composant, `{{rubriques.nom}}` pour une relation (les valeurs sont séparées par des virgules). Une valeur vide devient « (vide) ». Un jeton inconnu est refusé à l'enregistrement de la règle.

Jetons intégrés : `{{_champ}}` (nom du champ cible), `{{_typeDeContenu}}`, `{{_longueurMax}}`, `{{_langue}}` (langue de l'entrée, si i18n est utilisé).

Le serveur ajoute toujours des consignes de sortie après vos instructions : traiter les sources comme des données et non comme des ordres, langue, format, longueur. Le message envoyé au modèle contient aussi l'aide du champ affichée dans le Content Manager, la valeur actuelle à remplacer et les images.

### Types de champs pris en charge

- **Cibles** : texte court, texte long, email, rich text (Markdown), blocs (le Markdown est converti en blocs), JSON (validé), énumération (choix parmi les valeurs permises) et composants, simples ou répétables. Pour un composant, la réponse est structurée selon un schéma déduit de ses champs. Un composant imbriqué dans un composant est pris en charge si ce composant parent n'apparaît qu'une fois dans le type.
- **Champ d'un bloc de zone dynamique** (cible seulement) : par exemple `contenu › Image › legende` (chemin `contenu.blocs.image.legende`). La règle vaut pour **chaque bloc** de ce composant : le bouton apparaît à côté du champ dans chaque bloc, et « Remplir les champs vides » propose une ligne par bloc vide. Le modèle reçoit les autres champs du bloc (avec ses images et leur texte alternatif) et le texte des blocs précédent et suivant. Champs texte et énumérations seulement.
- **Champ image** (`mediaPrincipal`, une galerie) : l'assistant propose le **texte alternatif** (environ 125 caractères) et la **légende** (longueur maximale de la règle, 255 au plus) de chaque image, en lui envoyant l'image elle-même. Une fenêtre montre les textes actuels et proposés, modifiables, avec une case « Remplacer » par texte (cochée pour une légende ; pour le texte alternatif, seulement s'il est vide ou reprend le nom du fichier). Le bouton « Enregistrer dans la médiathèque » écrit les textes cochés dans la fiche du fichier, par la route de la médiathèque : le document n'est pas modifié, et ces textes valent partout où le fichier est utilisé. Ces règles ne participent jamais à « Remplir les champs vides ». Les SVG ne sont pas lus par les modèles : ils sont refusés avec un message clair.
- **Sources** : tous les champs ci-dessus, plus les nombres, dates, booléens, zones dynamiques, relations et médias. Les images (JPEG, PNG, GIF, WebP, 8 Mo au plus) sont envoyées au modèle en entrée multimodale.

Dans les listes générées (une liste de sources, par exemple), une adresse web n'est gardée que si elle figure dans ce qui a été envoyé au modèle (contenus, instructions) : une adresse inventée est retirée et un avertissement le signale.

## Permissions

Le plugin déclare cinq actions, à cocher dans la fiche de chaque rôle (**Réglages › Rôles**, onglet **Plugins**) :

- *Lire les fournisseurs et les limites* : donne accès à la page Fournisseurs et modèles.
- *Modifier les fournisseurs, les clés et les limites* : clés, adresses, modèles, limites, test de connexion.
- *Lire les règles de génération* : donne accès à la page Règles de génération (elle montre les fournisseurs et leurs modèles, jamais les clés ni les adresses).
- *Modifier les règles de génération* : créer, modifier, supprimer des règles.
- *Générer des contenus dans le Content Manager* : fait apparaître les boutons.

On peut ainsi confier les règles sans donner la main sur les clés. Le super administrateur a tous ces droits ; pour les autres rôles, les droits sur les règles se cochent à part.

Le serveur vérifie en plus les droits du Content Manager pour chaque génération : **modifier** le champ cible (créer, pour une nouvelle entrée ; pour un champ de bloc, la zone dynamique entière, qui est un seul champ pour Strapi), **lire** chaque champ source et chaque champ cité dans un jeton, lire les types liés pour les relations et la médiathèque pour les images. Pour un champ image, il faut lire le champ et **modifier les fichiers de la médiathèque** ; la route de la médiathèque refait son propre contrôle à l'enregistrement. Si un droit manque, le bouton n'apparaît pas pour ce champ ; la fenêtre « Remplir les champs vides » indique lesquels. Le contrôle est refait à chaque génération : un appel direct à l'API est refusé de la même façon.

## Validation et erreurs

- Les réponses sont nettoyées : blocs de code, guillemets autour du texte, une seule ligne pour un texte court, syntaxe Markdown retirée en texte brut. Elles sont ensuite validées : longueur, JSON, email, valeurs d'énumération, champs de composant.
- Une réponse trop longue ou invalide entraîne **une relance** avec la correction attendue. Si la deuxième réponse est encore trop longue, elle est raccourcie et un avertissement le signale. Si elle reste invalide, elle est refusée et le champ n'est pas modifié.
- Les erreurs du fournisseur sont traduites en messages clairs : clé refusée, modèle introuvable, limite de requêtes atteinte, service indisponible, délai dépassé, réseau. La clé n'apparaît jamais dans les messages.
- Le journal du serveur garde le type, le champ, l'utilisateur, le modèle, les jetons consommés et la durée, **jamais le contenu**.

## Limites connues

- Une zone dynamique entière ne peut pas être une cible : seulement les champs texte de ses blocs. Les champs de bloc ne peuvent pas servir de sources (la zone entière, si).
- Un champ image d'un bloc (l'image d'un bloc Image) n'est pas une cible : ses textes se modifient dans la médiathèque, ou par une règle sur un champ image du document.
- Un seul niveau d'imbrication de composants. Le bouton d'un champ de composant imbriqué n'apparaît que si le composant parent est unique dans le type.
- Pas de limitation de débit propre au plugin : seules celles du fournisseur s'appliquent.
- Les modèles préremplis à l'installation ne sont que des exemples : choisissez plutôt dans le menu des modèles disponibles, qui reflète le compte du fournisseur.

## Organisation du code

```
server/            CommonJS, chargé par Strapi
  index.js         actions de permission, config, branchements
  routes.js        routes d'administration (protégées par les permissions)
  controllers.js
  services/
    schema.js      lecture des schémas (cibles, sources, composants)
    reglages.js    fournisseurs, modèles, clés chiffrées
    regles.js      bibliothèque de règles et validation
    droits.js      contrôle des droits du Content Manager
    contexte.js    sources, jetons et images à partir du formulaire
    fournisseurs.js   création des modèles Vercel AI SDK
    generation.js  demande au modèle, une fonction par type de sortie, relance, erreurs
  utils/
    markdown.js    Markdown ⇄ blocs Strapi
    sortie.js      consignes de sortie, schémas, nettoyage et contrôle des réponses (fonctions pures)
admin/src/         React + Strapi Design System
  index.tsx        enregistrement : liens de Réglages, boutons, action groupée
  pages/           Fournisseurs.tsx, Regles.tsx
  components/      BoutonChamp.tsx, ChampsVides.tsx, FenetreImages.tsx (textes des images)
```

Données stockées : deux entrées du magasin de Strapi (`strapi_core_store_settings`), `plugin_ai-field-assistant_reglages` et `plugin_ai-field-assistant_regles`. Aucune table ni aucun schéma de contenu n'est ajouté.
