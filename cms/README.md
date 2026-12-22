# Urban Station : back-office Strapi

Strapi 5, TypeScript, SQLite en local. Tous les contenus du site y sont gérés : lieux, espaces, offres de bureaux, articles, témoignages, landings.

## Démarrer

À la racine du dépôt :

```bash
./start.sh
```

Le script utilise le Node.js placé dans `.tools/node` (non versionné). Avec un Node 22 ou plus déjà installé : `npm install` puis `npm run develop`, dans ce dossier.

Administration : <http://localhost:1337/admin>. Au premier démarrage, copier `.env.example` en `.env` et remplacer tous les secrets.

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY` | Secrets de Strapi, propres à chaque environnement |
| `SITE_URL` | Adresse du site public, reprise dans les données structurées des lieux |
| `CORS_ORIGINES` | Sites autorisés à appeler l'API depuis un navigateur, séparés par des virgules (par défaut : tous) |
| `MEDIAS_URL` | Facultatif : adresse publique des médias, s'ils sont servis par un CDN |
| `OVERPASS_URL` | Facultatif : serveurs OpenStreetMap à interroger, séparés par des virgules |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | Facultatif : clés de l'assistant IA, si elles ne sont pas saisies dans l'administration |
| `DATABASE_*` | Base de données : voir `config/database.ts` |

## Le code

| Fichier de `src/` | Contenu |
|---|---|
| `index.ts` | Le sommaire : tout ce qui est branché sur Strapi, dans l'ordre |
| `catalogue.ts` | Contenus créés sur une base vide, mise en page des fiches et des sections |
| `urls.ts` | Adresses des pages (plugin Webtools) : patterns, URL figées, régénération |
| `referencement.ts`, `donnees-structurees.ts` | Bloc SEO automatique, JSON-LD des lieux |
| `articles.ts`, `publication.ts` | Liste des articles, dates de publication, accord des témoignages |
| `acces.ts`, `acces-recherche.ts`, `acces-services.ts` | « Comment s'y rendre » : liens et positions, recherche autour du lieu, services extérieurs |
| `administration.ts`, `roles.ts` | Menu, interface en français, droits de la rédaction |
| `vues.ts`, `outils.ts` | Fonctions partagées |
| `admin/` | Ajouts à l'interface : panneaux des fiches, vignettes, traductions |
| `extensions/webtools/` | Droits vérifiés sur les routes de Webtools |
| `plugins/ai-field-assistant/` | Assistant IA des champs ([documentation](src/plugins/ai-field-assistant/README.md)) |

Conventions :

- Le code et les commentaires sont en français.
- Ce que pose le démarrage ne s'applique qu'une fois : un réglage changé dans l'administration n'est jamais écrasé. Pour réappliquer une mise en page modifiée dans le code, augmenter son numéro de version.
- `patches/` corrige deux paquets et s'applique tout seul après `npm install`. À reporter lors d'une mise à jour de Strapi.

## Scripts

Arrêter Strapi avant de les lancer, sauf `blog:extraire`.

| Commande | Effet |
|---|---|
| `npm run verifier` | Contrôle le modèle de contenu sur la base locale : crée des contenus d'essai, les vérifie, puis les supprime |
| `npm run import:transports` | Importe les lignes et les stations de métro et de RER (rejouable) |
| `npm run blog:extraire` | Relit les articles de l'ancien site |
| `npm run blog:importer` | Importe ces articles dans Strapi (rejouable) |

## Mise en ligne

- [ ] `NODE_ENV=production` et des secrets neufs, différents de ceux du poste local
- [ ] Une base PostgreSQL ou MySQL, sauvegardée, et un stockage durable pour `public/uploads`
- [ ] `SITE_URL` et `CORS_ORIGINES` à l'adresse définitive du site
- [ ] HTTPS devant Strapi
- [ ] Paramètres > Jetons API : un jeton en lecture seule pour le site, avec une date d'expiration
- [ ] Users & Permissions : inscription publique fermée, rôle Public sans droit
- [ ] Un plafond de dépense chez le fournisseur d'IA
