# Urban Station : site public

Next.js 16, React 19, TypeScript. Le site lit ses contenus dans Strapi (`../cms`). L'en-tête, le pied de page et deux sortes de page existent : l'article et le lieu. Toute autre adresse répond 404, accueil compris.

## Démarrer

Il faut Node 22 ou plus, et Strapi démarré (voir `../cms/README.md`). Dans ce dossier :

```bash
npm ci
cp .env.example .env.local   # puis y mettre le jeton
npm run dev -- --port 3100
```

Le site répond sur <http://localhost:3100>, à l'adresse d'un article ou d'un lieu : elle est dans sa fiche, dans l'administration de Strapi.

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `STRAPI_URL` | Adresse de Strapi, sans chemin. Les images ne sont acceptées que depuis son dossier `/uploads/` |
| `STRAPI_JETON` | Jeton d'API **en lecture seule** (Paramètres > Jetons API), propre à chaque environnement |

Elles sont lues par le serveur seulement. Aucune variable ne porte le préfixe public de Next.js, qui l'enverrait au navigateur. La compilation n'en a pas besoin.

## Le code

| Fichier | Contenu |
|---|---|
| `app/layout.tsx`, `app/globals.css` | Structure commune, polices, couleurs, styles |
| `app/[[...chemin]]/page.tsx` | Toutes les adresses : cherche la page, l'affiche ou répond 404 |
| `app/not-found.tsx`, `app/error.tsx` | Page introuvable, page en erreur |
| `proxy.ts` | Répond 404 à une adresse mal encodée, avant Next.js |
| `lib/strapi.ts` | Le seul fichier qui appelle Strapi |
| `lib/article.ts` | Champs demandés pour un article, et leur lecture un par un |
| `lib/lieu.ts` | La même chose pour un lieu et ses sections |
| `lib/contenu.ts` | Ce que les types de page partagent : images, blocs, référencement |
| `lib/lien.ts` | Refuse les liens dangereux saisis dans Strapi |
| `lib/gardes.ts` | Vérifications de forme partagées |
| `components/liens.ts` | Liens fixes du site, d'après le plan du site, et téléphone |
| `components/Bloc.tsx` | Choisit le composant de chaque bloc : texte riche, image, citation |
| `components/Lieu.tsx` | La page d'un lieu ; un composant par section (`Section*.tsx`) |

## Comment une page est lue

1. L'adresse est cherchée dans les alias de Webtools, qui donnent le type du contenu.
2. Le contenu de ce type est lu à la même adresse, s'il est publié.

À savoir :

- Une adresse inconnue, un type que le site ne sait pas afficher ou un brouillon répondent 404. Une panne de Strapi répond 500.
- Sur la page d'un lieu, les services et les accès ne sont pas des sections de Strapi : ils s'affichent avant la première section « Sélection de lieux » ou « Formulaire ». Une section que le site ne connaît pas n'affiche rien.
- Rien n'est gardé en cache : une publication est visible aussitôt.
- Les paramètres de l'adresse (`?...`) ne sont jamais transmis à Strapi, qui montrerait les brouillons avec `status=draft`.
- Le texte riche est rendu à partir de sa structure, jamais comme du HTML.
- Avec un Strapi local, les images ne s'affichent qu'avec `npm run dev` : Next.js refuse les adresses locales, et `next.config.ts` ne l'autorise qu'en développement.

## Tests

| Commande | Effet |
|---|---|
| `npm run typecheck` | Vérifie les types |
| `npm run lint` | Analyse le code avec Biome (sans mise en forme), aucun avertissement attendu |
| `npm test` | Lance les tests, sans Strapi : ses réponses sont simulées |
| `npm run build` | Compile le site |

GitHub lance les mêmes commandes à chaque pull request.

## Polices

Inter et Montserrat (`app/polices/`) sont sous licence SIL Open Font License 1.1, qui permet de les distribuer avec le site. L'avis de droit d'auteur et la licence sont dans les métadonnées des fichiers : les conserver si les fichiers sont convertis ou allégés.
