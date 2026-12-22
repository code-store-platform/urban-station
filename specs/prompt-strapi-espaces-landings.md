# Prompt : espaces, témoignages et landings dans Strapi

Version 0.2 · 20 décembre 2026 · à lancer depuis la racine du projet Urban Station

## Objectif

Dans le Strapi du projet (`cms/`, version 5.67), crée le modèle de contenu des espaces, des offres de bureaux, des témoignages et de quatre landings composées de sections. Le modèle seulement : aucun contenu, pas de site public, pas d'écran de réglages Digifactory.

## Avant de commencer

1. Lis l'existant pour en reprendre les conventions : `cms/src/api/*/content-types/*/schema.json`, `cms/src/components/**`, et dans `cms/src/` : `index.ts`, `urls.ts`, `referencement.ts`, `articles.ts`, `publication.ts`, `admin/traductions/champs.json`.
2. Node est embarqué dans le projet : `export PATH="$PWD/.tools/node/bin:$PATH"`. Strapi se lance par `./start.sh` (port 1337). N'arrête pas un serveur que tu n'as pas lancé.
3. Sauvegarde la base : `sqlite3 cms/.tmp/data.db ".backup 'cms/.tmp/data-avant-espaces.db'"`.

## Règles

- Tout en français : types en kebab-case, attributs et valeurs d'énumération en camelCase sans accent.
- Types existants : ajouts seulement, rien de renommé, retiré ou rendu obligatoire.
- Relations à sens unique, portées par le contenu qui référence.
- `seo` (`seo.seo`) obligatoire et `geo` (`seo.geo`) facultatif sur tout type qui a une page, réglés comme sur `article`.
- Aucun droit public ouvert sur l'API. Ne touche ni à `cms/patches/` ni au plugin `ai-field-assistant`.
- Si Strapi impose une adaptation, prends la plus simple et signale-la.

## Modèle

Notation : `*` obligatoire ; `→ lieu` relation vers un lieu ; `→ [service]` vers plusieurs ; énumérations entre parenthèses, la première valeur par défaut quand le champ n'est pas obligatoire ; « bouton » = deux champs texte `libelleBouton` et `lien` ; « sections » = la zone dynamique décrite plus bas. Icônes, logos et photos sont des médias image.

### Ajouts aux types existants

- **`lieu`** : `digifactoryVenueNr` (entier, unique), `equipements` → [equipement], `statut` (`ouvert`, `ouvertureProchaine`, `ferme`), `dateOuverture` (visible si ouverture prochaine), `contenu` (sections).
- **`service`** : `categorie` (`restauration`, `technique`, `accueilEtPersonnel`, `captationEtHybride`, `amenagement`, `animation`), `photo`, `minimumPersonnes`, `delaiCommandeJours`, `surDevis` (booléen), `digifactoryProductNr` (entier, unique).

### Taxonomies (sans brouillon)

- **`disposition`** : `nom`\*, `slug`\*, `icone`. À amorcer : Board, Meeting, Classe, Cocktail, Dîner, Gradins, Idéation, Îlots, Théâtre, U.
- **`plage`** : `nom`\*, `code`\*, `heureDebut`\*, `heureFin`\*, `ordre`. À amorcer : Matinée `matinee` 09:00–12:30, Après-midi `apresMidi` 14:00–18:00, Journée `journee` 09:00–18:00, Soirée `soiree` 18:30–23:00.

### Collections (brouillon et publication)

- **`espace`** (avec URL) : `nom`\*, `slug`\*, `lieu`\* → lieu, `typeEspace`\* (`salleDeReunion`, `espaceEvenementiel`, `auditorium`), `accroche`, `description` (texte riche), `surface` (m²), `capaciteMax`\*, `dispositions` (répétable `espace.capacite`), `equipements` → [equipement], `servicesInclus` → [service], `servicesEnOption` → [service], `typesEvenement` → [type-evenement], `mediaPrincipal`, `galerie`, `reservableEnLigne` (booléen, faux par défaut), `prixAPartirDeHT`, `digifactoryVenueNr` (entier, unique), `contenu` (sections), `seo`\*, `geo`.
  - Composant `espace.capacite` : `disposition`\* → disposition, `capacite`\*, `digifactoryConfigNr`.
- **`type-evenement`** (avec URL) : `nom`\*, `slug`\*, `accroche`, `description` (texte riche), `icone`, `mediaPrincipal`, `jaugeMin`, `jaugeMax`, `dispositionsConseillees` → [disposition], `servicesRecommandes` → [service], `contenu` (sections), `seo`\*, `geo`. À amorcer en brouillon : Séminaire, Conférence, Convention, Cocktail et afterwork, Dîner assis, Lancement de produit, Formation, Assemblée générale.
- **`offre-bureaux`** (avec URL) : `nom`\*, `lieu`\* → lieu, `typeOffre`\* (`bureauPrivatif`, `coworking`, `plateau`, `postesDeTravail`), `accroche`, `description` (texte riche), `postesMin`, `postesMax`, `surface` (m²), `prixAPartirDeHT`, `prixJusquaHT`, `unitePrix` (`parPosteParMois`, `parMois`), `disponibilite` (`disponible`, `aPartirDu`, `complet`), `disponibleAPartirDu` (visible si `aPartirDu`), `postesDisponibles`, `servicesInclus` → [service], `equipements` → [equipement], `mediaPrincipal`, `galerie`, `contenu` (sections), `seo`\*, `geo`.
- **`temoignage`** (ni URL ni SEO) : `citation`\*, `auteur`\* (la personne, à défaut l'entreprise), `fonction`, `entreprise`, `logoEntreprise`, `photo`, `note` (1 à 5), `dateTemoignage`, `rubriques` → [rubrique], `lieu` → lieu, `espace` → espace, `typeEvenement` → type-evenement, `accordPublication` (booléen, faux par défaut), `noteInterne` (privé).
  - **Publication refusée sans `accordPublication`**, avec un message en français.

### Landings : quatre types uniques (brouillon et publication, sans URL)

`page-accueil`, `page-reunions-evenements`, `page-bureaux`, `page-gestion-de-lieux`, avec les mêmes champs : `titre`\*, `surtitre`, `chapo`, `mediaPrincipal`, `video`, bouton, bouton secondaire, `contenu` (sections), `seo`\*, `geo`.

### Sections

Deux catégories de composants : `sections` et `elements`. La zone dynamique `contenu` accepte les douze sections ci-dessous et les six `blocs.*` existants. Chaque section commence par `surtitre`, `titre`, `chapo` et `fond` (`clair`, `gris`, `sombre`, `accent`).

| Section | Champs propres |
|---|---|
| `sections.chiffres-cles` | `chiffres` : 2 à 6 `elements.chiffre` |
| `sections.temoignages` | `temoignages` → [temoignage] ; `presentation` (`cartes`, `aLaUne`, `carrousel`) |
| `sections.selection-espaces` | `espaces` → [espace] ; `presentation` (`cartes`, `carrousel`) ; bouton |
| `sections.selection-lieux` | `lieux` → [lieu] ; `presentation` (`cartes`, `mosaique`, `plan`) ; bouton |
| `sections.selection-offres-bureaux` | `offres` → [offre-bureaux] ; bouton |
| `sections.selection-types-evenement` | `typesEvenement` → [type-evenement] ; bouton |
| `sections.cartes` | `cartes` : 2 à 8 `elements.carte` ; `colonnes` (2 à 4, 3 par défaut) |
| `sections.arguments` | `arguments` : 2 à 8 `elements.argument` ; `presentation` (`grille`, `bandeau`, `etapes`) |
| `sections.texte-image` | `texte`\* (texte riche) ; `image`\* ; `positionImage` (`droite`, `gauche`) ; bouton |
| `sections.bandeau` | `texte` ; `image` ; bouton\* ; bouton secondaire |
| `sections.module` | `module`\* (`moteurReservation`, `rechercheEvenement`, `catalogueBureaux`, `planDesLieux`) : emplacement d'un module que le site sait afficher |
| `sections.formulaire` | `formulaire`\* (`demandeDeDevis`, `contactRappel`, `visiteBureaux`) ; `sujet`\* (`reunion`, `evenement`, `bureaux`, `hospitality`, `general`) ; `texte` ; `ancre` |

- `elements.chiffre` : `valeur`\*, `unite`, `libelle`\*, `source` (privé).
- `elements.carte` : `image`, `titre`\*, `texte`, bouton.
- `elements.argument` : `icone`, `titre`\*, `texte`.

## Branchements

1. **Libellés** français de tout ce qui est créé, dans `champs.json`.
2. **SEO** : `espace`, `type-evenement`, `offre-bureaux` et les quatre landings dans `SOURCES_SEO`. Méta-titre automatique d'un espace et d'une offre de bureaux : « nom — nom du lieu ».
3. **URL** (Webtools), patterns par défaut :
   - `espace` : `/reserver-une-salle-organiser-evenement/nos-lieux/[lieu.slug]/[slug]`
   - `type-evenement` : `/reserver-une-salle-organiser-evenement/[slug]`
   - `offre-bureaux` : `/bureaux/louer-un-bureau-[lieu.slug]/[nom]`

   `installerLesPatterns` ne s'exécute qu'une fois par base, et la base existe : étends-le pour poser le pattern d'un type ajouté après coup, sans toucher aux patterns existants.
4. **Menu**, par `TYPES_AJOUTES_AU_MENU` : `espace`, `offre-bureaux`, `temoignage` dans « Contenus » ; `type-evenement`, `disposition`, `plage` dans « Taxonomies ».
5. **Fiches et listes** : ordre des champs, colonnes de liste et textes d'aide des champs qui ne se devinent pas, par le mécanisme versionné de `installerVuesSeo`.
6. **Amorçages** indiqués plus haut, seulement sur une collection vide, comme `RUBRIQUES_PRINCIPALES`.

## Vérifications

- `tsc` passe sur le serveur et sur l'admin, Strapi démarre sans erreur.
- Un script dans `cms/scripts/`, qui nettoie derrière lui :
  - crée un lieu et un espace avec dispositions, équipements et services, puis vérifie son URL et son méta-titre ;
  - constate qu'un témoignage sans accord ne se publie pas, puis qu'il se publie avec ;
  - enregistre, publie et relit une landing portant une section de chaque type et les six blocs existants.
- Les contenus déjà en base s'ouvrent et s'enregistrent comme avant.

## Compte rendu

Fichiers créés et modifiés, adaptations et leur raison, résultat de chaque vérification, ce qui n'a pas pu être vérifié.
