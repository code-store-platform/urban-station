# Urban Station : site public

Next.js 16, React 19, TypeScript. Le site lit ses contenus dans Strapi (`../cms`). L'en-tête, le pied de page et deux sortes de page existent : l'article et le lieu. Toute autre adresse répond 404, accueil compris, sauf `/sante`, réservée à l'hébergeur, `/cache`, réservée au webhook de Strapi, `/robots.txt` et `/sitemap.xml`.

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
| `SITE_URL` | Adresse publique du site, sans chemin. Sans elle, les pages s'affichent sans titre ni balises pour les moteurs, et le plan du site répond 500 ; l'erreur est dans le journal |
| `INDEXATION` | `oui`, exactement, ouvre le site aux moteurs de recherche. Absente ou autre valeur : fermé |
| `CACHE_SECRET` | Allume le cache des lectures de Strapi, et protège l'adresse qui le vide. Absente ou vide : rien n'est gardé. Voir « Cache » |

Elles sont lues par le serveur seulement. Aucune variable ne porte le préfixe public de Next.js, qui l'enverrait au navigateur. La compilation n'en a pas besoin.

## Le code

| Fichier | Contenu |
|---|---|
| `app/layout.tsx` | Structure commune, polices |
| `app/globals.css` | Couleurs, tailles, remise à zéro, bouton : ce qui vaut pour tout le site |
| `app/texte-riche.css` | Le texte riche saisi dans Strapi, que l'article et le lieu ajustent |
| `components/*.module.css`, `app/message.module.css` | Les styles de chaque composant, à côté de lui |
| `components/commun.module.css` | Les styles que plusieurs composants partagent |
| `app/[[...chemin]]/page.tsx` | Toutes les adresses : cherche la page, l'affiche ou répond 404 |
| `app/sante/route.ts` | Répond 204 à la vérification de Render, sans appeler Strapi |
| `app/cache/route.ts` | Vide le cache, à la demande du webhook de Strapi |
| `app/robots.ts`, `app/sitemap.ts` | `/robots.txt` et `/sitemap.xml`, calculés à chaque demande |
| `app/not-found.tsx`, `app/error.tsx` | Page introuvable, page en erreur |
| `proxy.ts` | Répond 404 à une adresse mal encodée, avant Next.js |
| `lib/strapi.ts` | Le seul fichier qui appelle Strapi |
| `lib/cache.ts` | Ce que `lib/strapi.ts` et `/cache` partagent : l'étiquette du cache et son secret |
| `lib/article.ts` | Champs demandés pour un article, et leur lecture un par un |
| `lib/lieu.ts` | La même chose pour un lieu et ses sections |
| `lib/contenu.ts` | Ce que les types de page partagent : images, blocs, référencement |
| `lib/sommaire.ts` | Sommaire d'un article, ancres de ses h2, temps de lecture |
| `lib/site.ts` | Nom et adresse du site, ouverture à l'indexation |
| `lib/lien.ts` | Refuse les liens dangereux saisis dans Strapi, lit l'alias d'une page, dit quel chemin le site accepte |
| `lib/video.ts` | Reconnaît une vidéo YouTube ou Vimeo, construit l'adresse de son lecteur et de sa page |
| `lib/gardes.ts` | Vérifications de forme partagées |
| `components/liens.ts` | Liens fixes du site, d'après le plan du site, et téléphone |
| `components/Bloc.tsx` | Choisit le composant de chaque bloc : texte riche, image, citation, appel à l'action, vidéo, galerie |
| `components/LecteurVideo.tsx` | Le cadre d'une vidéo YouTube ou Vimeo : le lecteur ne se charge qu'au clic. Avec `app/error.tsx`, le seul composant exécuté dans le navigateur |
| `components/Article.tsx` | La page d'un article : titre et couverture en pleine largeur, puis le texte à côté du sommaire et du contact, et la bande de contact |
| `components/Geo.tsx` | Le résumé au-dessus du texte d'un article ; après lui, les points à retenir, les questions, les sources et les articles liés |
| `components/ArticlesLies.tsx` | Le rang « À lire aussi », en fin d'article |
| `components/Fleche.tsx` | La flèche d'un lien, partagée par « À lire aussi » et la sélection de lieux |
| `components/SommaireDArticle.tsx` | Le sommaire, à côté du texte ou replié au-dessus |
| `components/BandeDeContact.tsx` | La bande qui conclut un article ou un lieu : titre, texte, bouton, téléphone |
| `components/BoutonDeLien.tsx`, `components/Telephone.tsx` | Un lien fixe en bouton, le lien du téléphone : communs à l'article et au lieu |
| `components/DonneesStructurees.tsx` | Le JSON-LD préparé par Strapi, dans la page d'un lieu |
| `components/Lieu.tsx` | La page d'un lieu ; un composant par section (`Section*.tsx`, et `BandeDeContact.tsx` pour « Formulaire ») |

## Comment une page est lue

1. L'adresse est cherchée dans les alias de Webtools, qui donnent le type du contenu. Avec le cache, elle est cherchée dans la liste des pages publiées, avec leur alias : voir « Cache ».
2. Le contenu de ce type est lu à la même adresse, s'il est publié.

À savoir :

- Une adresse inconnue, un type que le site ne sait pas afficher ou un brouillon répondent 404. Une panne de Strapi répond 500.
- Sur la page d'un lieu, les services et les accès ne sont pas des sections de Strapi : ils s'affichent avant la première section « Sélection de lieux » ou « Formulaire ». Une section que le site ne connaît pas n'affiche rien. C'est encore le cas de « Sélection d'espaces » et de « Module ».
- « Chiffres clés » n'affiche pas la source d'un chiffre : ce champ est privé dans Strapi (`private`), l'API ne le donne donc pas, et le site ne le demande pas.
- « Arguments » garde son titre en vue pendant que la liste défile, en CSS seulement. Les pictogrammes sont attendus en bleu ; sur le fond sombre, une pastille rose les rend visibles.
- « Témoignages » : un seul s'affiche en grand, deux ou trois en cartes, davantage dans une bande qui défile. Un témoignage n'apparaît que si `accordPublication` est coché : Strapi refuse de le publier sans, et le site vérifie à son tour. Le site lit la version publiée : décocher l'accord d'un témoignage déjà publié ne le retire pas, il faut le dépublier. Sa note interne n'est jamais demandée. Le site ajoute les guillemets « », sans doubler ceux de la saisie. Sans titre de section, la bande porte pour les lecteurs d'écran le nom « Témoignages », écrit dans `components/SectionTemoignages.tsx` et à valider par le client.
- Le sommaire d'un article vient des titres de niveau 2 de son texte : rien n'est à saisir dans Strapi. « À retenir » et « Questions fréquentes » s'y ajoutent quand le composant `geo` de l'article les remplit. Sans aucune entrée, il disparaît. À 960 pixels de large ou moins, il est replié au-dessus du texte et le bloc de contact à côté du texte est masqué : la bande « On en parle ? », en fin d'article à toutes les largeurs, prend le relais. Ses textes sont dans `components/Article.tsx`, pas dans Strapi.
- Une partie vide du composant `geo` n'est pas affichée. « Mis à jour le » n'apparaît que si `dateMiseAJour` suit `datePublication`.
- « À lire aussi », après les sources, montre les articles du champ `articlesLies`, dans l'ordre de Strapi : un seul avec une grande photo et son sous-titre, plusieurs en liste. Un article lié sans titre ou sans adresse valable n'est pas affiché ; sans aucun, le rang disparaît. Il n'entre pas dans le sommaire. Le libellé « À lire aussi » est de nous, dans `components/ArticlesLies.tsx`, pas dans Strapi : il est à valider par le client.
- L'ancre d'un titre vient de son texte : changer le titre change l'adresse de la partie.
- Dans le texte d'un article, les titres de partie, les images et les citations ont la largeur du texte. Une image n'est jamais recadrée ni affichée plus large que son original : plus étroite que le texte, ou verticale, elle est centrée sur un fond gris. La couverture, elle, remplit toujours la grille.
- Une vidéo : le fichier de la médiathèque passe avant l'adresse. Rien ne vient de YouTube ni de Vimeo avant le clic. Toute autre adresse en http ou https, une vidéo Vimeo à clé comprise, devient un lien ; une adresse sans « https:// » n'affiche rien.
- Une galerie n'affiche que ses images, pas ses vidéos : une seule comme un bloc Image, deux côte à côte, plus dans une bande qui défile.
- Un appel à l'action sans lien valable garde sa carte, sans bouton ; sans titre ni texte, seul le bouton reste.
- La partie en cours est mise en valeur en CSS seulement. Un navigateur qui ne connaît pas `:target-current` affiche le sommaire sans elle.
- `npm run build` affiche un avertissement, « 'target-current' is not recognized as a valid pseudo-class » : l'analyseur CSS de Next.js 16.5 ne connaît pas encore cette pseudo-classe. La règle est livrée telle quelle, il n'y a rien à corriger.
- Les lectures sont gardées en cache là où `CACHE_SECRET` est présent, et le webhook de Strapi le vide : voir « Cache ». Ailleurs, une publication est visible aussitôt.
- Les paramètres de l'adresse (`?...`) ne sont jamais transmis à Strapi, qui montrerait les brouillons avec `status=draft`.
- Le texte riche est rendu à partir de sa structure, jamais comme du HTML.
- Avec un Strapi local, les images ne s'affichent qu'avec `npm run dev` : Next.js refuse les adresses locales, et `next.config.ts` ne l'autorise qu'en développement.

## Cache

Avec `CACHE_SECRET`, le site garde les réponses de Strapi, plan du site compris. Les pages sont toujours composées à chaque visite. À chaque changement, un webhook de Strapi appelle `POST /cache`, qui vide tout : la visite suivante relit Strapi. Sans `CACHE_SECRET`, rien n'est gardé et `POST /cache` répond 404 : c'est le réglage d'un poste local, qui n'a pas de webhook.

Avec le cache, le site ne demande pas à Strapi ce qu'il y a à une adresse : il la cherche dans la liste des pages publiées, la même que celle du plan du site, gardée elle aussi. Une adresse absente de la liste répond 404, sans autre appel à Strapi et sans rien laisser sur le disque : un balayage d'adresses ne charge ni Strapi, ni le disque. Une adresse de la liste mène à la lecture de son contenu.

À savoir :

- Si le webhook manque ou échoue, une réponse a une durée de vie d'une heure. La première visite après cette heure reçoit encore l'ancienne page et déclenche la relecture ; la suivante est à jour. Une nouvelle page répond 404 pendant ce temps : elle n'est pas encore dans la liste.
- Une erreur HTTP de Strapi ou un délai dépassé n'est jamais gardé. S'il ne répond plus, une page en cache reste servie, même après une heure ; une page publiée qui n'y est pas répond 500, une adresse absente de la liste 404. Si le cache vient d'être vidé, tout répond 500.
- Pour la même raison, un jeton expiré ne se voit pas tout de suite : les pages déjà en cache restent servies, seules les autres pages publiées répondent 500.
- Une réponse 200 au contenu inattendu est gardée comme les autres : la page répond 500 jusqu'au prochain vidage, et toutes les pages si c'est la liste.
- Dans de rares cas, une lecture commencée juste avant une publication est gardée après le vidage : le changement attend alors jusqu'à une heure, ou un nouvel enregistrement.
- La relecture en arrière-plan d'une réponse de plus d'une heure n'a pas notre délai de 5 secondes : Next.js ne lui passe pas le signal.
- Le cache est sur le disque du service, que Render efface à chaque déploiement et à chaque redémarrage : il repart vide.

Pour l'allumer en ligne, dans cet ordre :

1. Choisir un secret long et aléatoire (`openssl rand -hex 32`), propre à cet environnement.
2. Dans l'administration de Strapi, Paramètres > Webhooks (Settings > Webhooks), créer un webhook :
   - URL : `<adresse du site>/cache` ;
   - en-tête : `Authorization`, valeur `Bearer <secret>` ;
   - événements : création, modification, suppression, publication et dépublication des entrées ; création, modification et suppression des médias.
3. Dans Render, service `urban-station-site` > **Environment** : ajouter `CACHE_SECRET` avec le même secret, puis enregistrer et redéployer. Render ne le demande pas de lui-même, comme pour `STRAPI_JETON`.
4. Publier une modification et recharger sa page : elle est visible aussitôt. Sinon, le bouton « Déclencheur de test » du webhook montre la réponse du site : 401 si les deux secrets diffèrent, 404 si `CACHE_SECRET` manque au site.

Le webhook est un réglage de la base de Strapi, pas du code : aucun diff ne le montre. Le secret y est écrit en clair : il est dans les sauvegardes, et lisible par qui peut gérer les webhooks. Il est à refaire sur une base neuve, et à corriger si l'adresse du site ou le secret change.

## Référencement

Chaque page donne son titre (suivi de « | Urban Station »), sa description, son adresse canonique, sans les paramètres, et ses balises de partage Open Graph et Twitter. Les textes et l'image de partage viennent du bloc SEO de Strapi. La page d'un lieu porte aussi les données structurées (JSON-LD) que Strapi a calculées.

`/sitemap.xml` liste tous les articles et lieux publiés. Si Strapi ne répond pas, il répond 500 : un plan vide ferait croire que les pages ont disparu.

Tant que `INDEXATION` ne vaut pas `oui`, chaque page porte `noindex, nofollow` et `/robots.txt` interdit tout. Au lancement, dans Render, service `urban-station-site` > **Environment** :

1. mettre le nom de domaine définitif dans `SITE_URL` (dans `../render.yaml`, sinon le Blueprint remettrait l'ancien, et aussi pour Strapi, qui l'écrit dans les données structurées) ;
2. ajouter `INDEXATION` = `oui`, puis enregistrer et redéployer ;
3. réenregistrer chaque lieu dans Strapi : ses données structurées sont gardées en base, avec l'ancienne adresse, et ne sont recalculées qu'à l'enregistrement ;
4. vérifier `/robots.txt`, `/sitemap.xml` et la balise `robots` d'une page. Une page introuvable reste en `noindex`.

## Hébergement

Le site est sur Render, à côté de Strapi : service `urban-station-site` de `../render.yaml`, à l'adresse <https://urban-station-site.onrender.com>. Chaque commit sur `main` qui touche `web/` le redéploie, si les vérifications de GitHub passent.

`STRAPI_URL` est dans `render.yaml` : c'est l'adresse publique de Strapi, car Next.js refuse les images d'une adresse privée. `STRAPI_JETON` n'y est pas. Render ne le demande pas quand le service s'ajoute à un Blueprint existant, il se saisit donc à la main :

1. Dans l'administration de Strapi en ligne : créer un jeton en lecture seule, avec une date d'expiration (étape 5 de « Mise en ligne sur Render », dans [`../cms/README.md`](../cms/README.md#mise-en-ligne-sur-render)).
2. Dans Render, service `urban-station-site` > **Environment** : ajouter `STRAPI_JETON`, puis enregistrer et redéployer.
3. Ouvrir la page d'un article ou d'un lieu publié. Sans jeton valable, les pages répondent 500.
4. Renouveler le jeton avant son expiration, de la même façon.

Render vérifie `/sante`, qui répond 204 même si Strapi est arrêté ou si le jeton manque : une vérification réussie ne dit rien des pages.

Les moteurs de recherche restent écartés jusqu'au lancement : voir « Référencement ».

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
