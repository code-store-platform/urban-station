# Gotchas

What has broken before, or would break quietly. Add an entry, with its date, each time something costs us more
than an hour. Paths are relative to `cms/` unless they say otherwise.

## Release and hosting

- **A merge to `main` is a production deploy** (2026-12-23). It brings a short downtime, and the schema sync then
  runs on the live content.
- **Render deploys only a commit whose CI checks pass** (2026-12-23), `autoDeployTrigger: checksPass` in
  `render.yaml`. A commit with no check at all is not deployed either, so the workflow has no path filter: do
  not add one.
- **Render does not deploy when the commit does not touch `cms/`** (2026-12-23), because of `rootDir` in
  `render.yaml`. The reverse holds too: a change to `cms/README.md` alone does deploy. That is why
  the rule files live in `.agent/rules/` and not in `cms/`. The site follows the same rule with `web/`
  (2026-12-29): a commit that touches `web/` redeploys it.
- **A health check that answers 4xx cancels the deploy on Render** (2026-12-29). `/` of the site answers 404, so the
  site has `/sante`, which answers 204 without calling Strapi.
- **Render asks for a `sync: false` value only when the Blueprint is first created** (2026-12-29). Added to an existing
  Blueprint, it is ignored without a word: a person enters it by hand in the service, as for `STRAPI_JETON`.
- **Everything durable is on one disk, `/var/data`** (2026-12-23): database, media and backups. Lose the disk and
  only Render's own daily copy is left, kept 7 days.
- **Backups do not include the media** (2026-12-23). An image deleted after a backup does not come back with it.

## Backups

- **Restoring a backup replaces content, settings and accounts, then restarts Strapi** (2026-12-23). Never try it
  on the hosted environment to "see if it works".
- **There is one backup per day** (2026-12-23). A manual one replaces that night's, and a restore first saves the
  current state as the backup of the day.
- **The backup folder sits next to the database file** (2026-12-23). A second database in the same folder, for
  example a test database in `.tmp/`, shares and overwrites the same backups. Give it its own folder, such as
  `DATABASE_FILENAME=.tmp/copie/data.db`.
- **`.db` files are not in `.gitignore`, only `.tmp` is** (2026-12-23). A database copied anywhere else shows up in
  `git status`, ready to be committed with its accounts.

## Schema and data

- **The schema sync runs on every start, in every environment, without asking.** It drops the tables, columns
  and indexes that no longer match the code. Deleting a content type deletes its data; renaming a field is a
  drop and an add. Move the data in a migration in the same pull request.
- **Migrations only go up.** Files in `database/migrations/` run once, in filename order, before the schema
  sync, each in a transaction. There is no rollback and no CLI, and Strapi marks the feature experimental.
  TypeScript migrations need `settings.useTypescriptMigrations: true`, which `config/database.ts` does not set.
- **Content types cannot be edited on a hosted environment.** The Content-Type Builder works in development
  only; the schema travels with the code.
- **Deleting `.tmp` deletes the local database**, with the local admin, the local content and the local backups.

## Reading and writing documents

- **Without `status`, the Document Service returns the draft**, not the published version. Ask for
  `status: 'published'` when that is what is meant.
- **Published versions are read-only.** Update the draft, then publish.
- **Relations, components and dynamic zones are not populated unless requested.** An empty relation in a
  result usually means a missing `populate`, not missing data.
- **REST with Draft & Publish on: a POST or PUT without `?status=draft` publishes at once.**
- **Strapi 5 responses are flat.** There is no `data.attributes`; code or examples that use it are Strapi 4.
- **`publicationState` is gone**, replaced by `status`. The Entity Service still exists and is deprecated.
- **A non-parametrised `Data.ContentType` exposes only the common fields.** Pass the UID to get the real ones.

## Reading Strapi from the site

- **The read-only token cannot call `/api/webtools/router`** (2026-12-23): 403, because its action is not a `find`.
  Without the cache, the site looks the URL up in `/api/webtools/url-alias`, then reads the content by the same alias.
- **The same read-only token returns drafts if `status=draft` is passed** (2026-12-23). "Read-only" does not mean
  "published only", so nothing from the browser query is ever forwarded to Strapi.
- **A cleared data cache comes back after a restart on the same disk** (2026-12-29). `revalidateTag` is remembered in
  memory only, while the reads are files in `web/.next/cache/fetch-cache`: a `next start` run again serves what was
  cleared and not read since. Render wipes the disk on each restart, so this bites locally. Delete that folder
  between two trials. For the same reason, a second instance or a persistent disk needs a shared cache handler first.
- **A read older than one hour is still served once** (2026-12-29): Next.js refreshes it in the background, and the next
  visit gets the new one. To age an entry in a trial, change `lastModified` inside its file: its mtime is not read.
- **The background refresh of a stale read has no timeout** (2026-12-29): Next.js drops our `AbortSignal` there. Only
  a read the visitor waits for keeps the 5 second limit.
- **An alias can exist without a public page** (2026-12-23): the content behind it may be a draft. The second read
  then comes back empty, and the site answers 404.
- **The site runs on port 3100 locally** (2026-12-23): `npm run dev -- --port 3100`. Port 3000, the default of
  Next.js, is often taken by another project.
- **Strapi images show in `next dev` only, not in a local `next start`** (2026-12-23). Next.js refuses to resize an
  image from a private address, and `web/next.config.ts` lifts that in development alone.

## Behaviour of our own code

- **Most startup settings apply once** (2026-12-23). Views are tracked by version number, URL patterns and role
  grants by a flag in the project store (`reglagesDuProjet`). Changing the code without raising the version
  changes nothing on an existing database, and a default pattern already served is not read again. The exception
  is `passerEnFrancais`, which runs on every start.
- **The view of the articles has its version in two places** (2026-12-23): `src/articles.ts` and
  `src/admin/articles/index.tsx`. Raise both: each browser remembers its own columns.
- **A URL is frozen at creation by `figerLesUrl`** (2026-12-23). Changing the title, the slug or the pattern does
  not move it; only the button "Régénérer l'URL" recalculates it. An incomplete URL (an empty field, a missing
  lieu) is the exception: it stays regenerated on each save until it is complete.
- **Saving a `lieu` can call outside services** (2026-12-23): IGN geocoding for the address and the car parks,
  Vélib' open data for the bike stations. Saving a `station` without a city calls IGN too. OpenStreetMap Overpass
  is called by the button "Rechercher autour du lieu", not by the save. Offline or in a test these calls must be
  stubbed, as `scripts/verifier-espaces.js` does, and the save must still succeed.

## Build and tooling

- **A change in `config/server.ts` or `config/admin.ts` needs the admin panel rebuilt.**
- **`strapi start` does not generate types; `strapi develop` does**, on every run. The type check needs
  `types/generated/` committed and current.
- **The server type check does not cover everything** (2026-12-23). `src/plugins/**` and `src/admin/` are excluded
  from `tsconfig.json`, and the scripts are plain JavaScript. A clean `npx tsc --noEmit` says nothing about them.
- **The project scripts boot a full Strapi** (2026-12-23). They compile with `compileStrapi()` into `dist/`, the
  same folder the dev server uses, and they open the same local database: stop Strapi first. Only `blog:extraire`
  does not boot it.
- **The patches are tied to exact versions** (2026-12-23). After an upgrade of `@strapi/content-manager` or
  `strapi-plugin-content-manager-organizer`, redo the matching file of `patches/`.

## Tests

- **Test files run one after the other** (2026-12-23, `maxWorkers: 1` in `jest.config.js`). Each one boots its own
  Strapi, and they all share `dist/` and one database path. In parallel they would delete each other's database.
- **The test database is `.tmp/test/data.db`, in its own folder** (2026-12-23). The boot writes a backup next to the
  database, so in `.tmp/` the tests would replace the developer's backup of the day. The folder is deleted before
  and after each file: keep nothing in it.
- **The network is cut in tests** (2026-12-23, `tests/reseau.ts`). Every `fetch` outside localhost is recorded and
  fails, unless the test gave an answer with `simulerReponse`. Both are reset before each test, so a call made in
  `beforeAll` is not in the list. The stub covers `fetch` only, not `node:http`.
- **The tests never read `.env`** (2026-12-23). Strapi loads it on import, so `tests/environnement.ts` sets the
  variables before that. A new variable that a test depends on goes there.
- **The tests compile into the same `dist/` as the dev server** (2026-12-23), which can make it reload. Stop it
  before `npm test`.
- **A packaged ES module cannot be loaded in a test** (2026-12-23): `import()` fails in Jest without
  `--experimental-vm-modules`. The AI SDK is one, so a successful generation or "Tester" call is not covered.
- **A successful restore is never tested** (2026-12-23): it replaces the database and exits the process.

## Edition

- **Paid features show up in the settings menu as purchase pages when `FLAG_PROMOTE_EE` is true, and here it is
  true by default** (`config/admin.ts`, 2026-12-23). Seeing them does not mean that a feature was unlocked.
- **The MIT licence of the Community code is conditional** on not using `ee/` code and on having no Strapi
  Cloud account. See "Licence" in `.agent/rules/cms.md`.
