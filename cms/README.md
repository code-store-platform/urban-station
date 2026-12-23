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
| `DOSSIER_PUBLIC` | Dossier qui contient `uploads/` (par défaut : `public`), à placer sur un disque durable en ligne |
| `PUBLIC_URL` | Adresse de Strapi avec un nom de domaine ; à défaut, celle que donne Render |

## Le code

| Fichier de `src/` | Contenu |
|---|---|
| `index.ts` | Le sommaire : tout ce qui est branché sur Strapi, dans l'ordre |
| `catalogue.ts` | Contenus créés sur une base vide, mise en page des fiches et des sections |
| `urls.ts` | Adresses des pages (plugin Webtools) : patterns, URL figées, régénération |
| `referencement.ts`, `donnees-structurees.ts` | Bloc SEO automatique, JSON-LD des lieux |
| `articles.ts`, `publication.ts` | Liste des articles, dates de publication, accord des témoignages |
| `acces.ts`, `acces-recherche.ts`, `acces-services.ts` | « Comment s'y rendre » : liens et positions, recherche autour du lieu, services extérieurs |
| `sauvegardes.ts` | Sauvegarde de nuit, rotation, restauration |
| `administration.ts`, `roles.ts` | Menu, interface en français, droits de la rédaction |
| `vues.ts`, `outils.ts` | Fonctions partagées |
| `admin/` | Ajouts à l'interface : panneaux des fiches, vignettes, page Sauvegardes, traductions |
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

## Tests

| Commande | Effet |
|---|---|
| `npm run typecheck` | Vérifie les types du serveur et de l'administration |
| `npm run lint` | Analyse le code avec Biome (sans mise en forme) |
| `npm test` | Lance tous les tests et mesure la couverture, dont le seuil ne baisse jamais |
| `npx jest tests/outils` | Lance un seul fichier de tests |

GitHub lance les mêmes commandes à chaque pull request.

À savoir :

- Les fichiers de tests passent l'un après l'autre : chacun démarre son propre Strapi et tous partagent `dist/`. Arrêter le serveur de développement avant de les lancer.
- La base de test est dans son propre dossier, `.tmp/test/`, vidé avant et après : la base et les sauvegardes du poste ne sont pas touchées.
- Le réseau est coupé : un appel à un service extérieur échoue, sauf si le test en fournit la réponse.

## Sauvegardes

Strapi sauvegarde sa base chaque nuit à 3 h, et au démarrage s'il était arrêté cette nuit-là. Il garde les 7 derniers jours, puis une sauvegarde par semaine sur 4 semaines : 11 fichiers au plus, dans le dossier `sauvegardes/`, à côté de la base.

Page **Paramètres > Sauvegardes** (super administrateur, ou rôle qui a le droit « Sauvegarder et restaurer la base ») :

- **Sauvegarder maintenant**, avant une grosse mise à jour des contenus. Il y a une sauvegarde par jour : elle remplace celle de la nuit.
- **Restaurer** : contenus, réglages et comptes reviennent à la date choisie, puis Strapi redémarre. L'état d'avant devient la sauvegarde du jour, pour pouvoir revenir en arrière.

À savoir :

- Les médias ne sont pas compris : une image supprimée après la sauvegarde ne revient pas.
- Les sauvegardes sont sur le même disque que la base. Si le disque est perdu, il reste la copie que Render en fait chaque jour (gardée 7 jours).
- Elles contiennent les comptes : ne pas les copier dans la médiathèque, qui est publique.

## Mise en ligne sur Render

`render.yaml`, à la racine du dépôt, décrit le service : Strapi, un disque de 5 Go (`/var/data`) pour la base SQLite, les médias et les sauvegardes, et des secrets créés par Render.

1. Render > **New > Blueprint** : choisir le dépôt, vérifier le prix, valider.
2. Ouvrir aussitôt `https://<service>.onrender.com/admin` et créer le compte administrateur : sur une base neuve, le premier venu peut le faire.
3. Envoyer les contenus du poste local, si besoin (ci-dessous).
4. Sur une base neuve seulement : fermer l'inscription (Paramètres > Users & Permissions > Advanced settings) et supprimer les deux jetons créés par Strapi (Paramètres > Jetons API).
5. Paramètres > Jetons API : un jeton en lecture seule pour le site, avec une date d'expiration.
6. Assistant IA : ressaisir la clé (elle est chiffrée avec un secret propre à chaque environnement) et fixer un plafond de dépense chez le fournisseur.
7. Avec un nom de domaine : adapter `SITE_URL` et `CORS_ORIGINES` dans `render.yaml`, et y ajouter `PUBLIC_URL`.

Ensuite, chaque commit sur `main` qui touche `cms/` redéploie Strapi, avec une courte coupure.

### Envoyer les contenus du poste local

Remplace **tous** les contenus, réglages et comptes en ligne. Il faut une clé SSH dans le compte Render ; l'adresse SSH est donnée par le bouton **Connect** du service.

1. En local : Paramètres > Sauvegardes > **Sauvegarder maintenant**.
2. À la racine du dépôt, avec la date du jour :

   ```bash
   scp -s cms/.tmp/sauvegardes/AAAA-MM-JJ.db SERVICE@ssh.frankfurt.render.com:/var/data/sauvegardes/
   scp -s -r cms/public/uploads SERVICE@ssh.frankfurt.render.com:/var/data/public/
   ```

3. En ligne : Paramètres > Sauvegardes > **Restaurer** celle du jour. Se reconnecter avec le compte du poste local.

Les données structurées des lieux reprennent l'adresse des images au moment de l'enregistrement : enregistrer de nouveau les lieux une fois en ligne.
