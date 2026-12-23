# Security rules

The one idea behind everything below: Strapi is safe by default only on the paths it generates. Every custom
route, every opened permission and every changed default is ours to secure.

Paths are relative to `cms/` unless they say otherwise.

## 1. Secrets

- **The repository is public.** Nothing internal, no credential, no customer data and no home directory path in
  any committed file, commit message or pull request.
- **`.env` is never committed.** `.env.example` carries names and placeholders only.
- **Every environment has its own secrets**: `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`,
  `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY`. In production Render generates them on the first deploy
  and keeps them (`generateValue` in `render.yaml`). They are never copied to or from a laptop.
- **Rotating `APP_KEYS`, `ADMIN_JWT_SECRET` or `JWT_SECRET` signs people out** and invalidates issued tokens. Plan
  it, announce it, do not do it as a side effect.
- **`ENCRYPTION_KEY` also encrypts the AI provider keys stored in the database.** Rotating it makes them
  unreadable: they have to be entered again.
- **`STRAPI_ADMIN_*` variables are compiled into the admin bundle** and are public. No secret goes there.
- **No secret in code, logs, comments, fixtures, pull requests or chat.** Log ids and outcomes.

## 2. Tokens

- **API tokens carry the least they can.** The site gets a read-only token with an expiry date. A full-access
  token is not issued for convenience.
- **A token never ships to a browser.** The site calls Strapi from its server side.
- **On a new database, the two API tokens created by Strapi are deleted** (`README.md`, "Mise en ligne sur
  Render").
- **Transfer tokens exist only for the duration of a transfer.** Do not create a transfer token on production.

## 3. Permissions and data exposure

- **The Public role stays closed, and so does public registration.** Both are set in the database of each
  environment, not in code: **a change there is invisible in a diff**. A pull request that needs a Public or
  Authenticated permission states it, says why, and names the environments where someone has to set it.
- **Every custom admin route checks a right**: `admin::hasPermissions` for a settings right, `peutModifier`
  (`src/outils.ts`) for a right on one document. `type: 'admin'` only proves that someone is signed in.
  `policies: []` with no check in the handler is a defect.
- **The Webtools admin routes are guarded by us**, in `src/extensions/webtools/strapi-server.ts`: the plugin
  declares rights but does not check them on its routes. Two exceptions stay open to any signed-in account, the
  URL of one content (`/url-alias/findFrom`) and `/info/`. After a Webtools update, compare its routes with these
  two exceptions.
- **Document Service results are raw.** They include private fields and password hashes. A custom controller or
  route returns them only through `sanitizeOutput` (its own model) or `strapi.contentAPI.sanitize.output`
  (another model).
- **`private: true` is not protection on a custom route.** It hides a field from the generated API only. Fields
  that rely on it today include `noteInterne` (témoignage), `rubriquesTexte` and `lieuxTexte` (article).
- **Queries are sanitised too**: `validateQuery` and `sanitizeQuery` before a query from the client reaches the
  Document Service.
- **Strict params stay on.** `rest.strictParams`, `documents.strictParams`, `documents.strictRelations` and
  `rest.maxLimit` in `config/api.ts` are not relaxed to make a request pass.
- **Populate is explicit and narrow.** Never forward a client's `populate=*` to a custom query.
- **Identity comes from the token or the session** (`ctx.state`), never from the body, the query or a header the
  client controls.

## 4. Admin panel and backups

- **No shared admin accounts.** One person, one account, the least role that does the job.
- **A local test admin exists on local databases only.** It is never created on production.
- **The administrator account of a new hosted database is created right after the first deploy**, before its
  address is given to anyone (`README.md`, "Mise en ligne sur Render").
- **The admin panel is served over HTTPS** everywhere except localhost.
- **The admin login rate limit is on by default.** Do not disable it.
- **Backups contain the admin accounts and the encrypted provider keys.** They are in `sauvegardes/`, next to the
  database. They are never copied to the media library, which is public, and never committed.
- **The right to back up and restore belongs to the super administrator** (`api::sauvegardes.gerer`). Giving it to
  another role gives that role the power to replace every content, setting and account.

## 5. Network perimeter

- **CORS lists its origins, in `CORS_ORIGINES`.** Every hosted environment sets it.
- **The proxy settings match Render** (`config/server.ts`): `proxy.koa` is on when Render sets `RENDER`, and
  `maxIpsCount` is 1, so only the address given by Render's own proxy is kept. Adding a proxy or a CDN in front
  means reviewing both, or the client IP can be forged.
- **Security headers stay.** `strapi::security` is extended directive by directive when a real source needs it,
  never switched off.
- **Uploads are bounded by type** in `config/plugins.ts` (`allowedTypes`, `deniedTypes`).
- **SVG is allowed on purpose**, for the icons of lines and services, and an SVG can carry a script. So upload
  stays closed to public users, and SVG files come from trusted sources only.
- **Incoming webhooks are verified** by signature or shared secret before their payload is read.

## 6. AI features

### Assistant plugin (`src/plugins/ai-field-assistant`)

- **Provider keys never leave the server**, except to call the provider. They are encrypted in the database; the
  admin panel receives only the last four characters. They are never logged.
- **A key known to the server is never sent to a new custom address.** `server/services/reglages.js` enforces
  it, when saving and when testing:
  - moving to an address other than the official one requires entering the key in the same request;
  - going back to the provider's official address does not;
  - a key that comes from the environment is used with the official address only.

  Without this, access to the settings would be enough to send the key to any server. Do not relax it.
- **Its rights are separate**: `settings.read` and `settings.update` for providers and keys, `regles.read` and
  `regles.update` for the rules, `use` for generation. Someone can manage the rules without touching the keys.
- **Generation respects the Content Manager rights of the user**: update on the target field (create, for a new
  entry), read on each source field. For a media field the texts are written in the media library, so the check
  is read on the field plus read and update in the media library. The server checks again at each generation.
- **A spending cap is set at the provider.**

### Strapi's own MCP server and AI

- **Do not enable either one.** An MCP server is never enabled on a hosted environment: on the Community edition
  its writes leave no audit trail. Strapi AI belongs to the paid plans.

## 7. Dependencies

- **`npm audit --omit=dev --audit-level=high` is clean before a merge to `main`**, since a merge is a release.
- **A dependency is added when the code needs it**, with its licence and its maintenance checked.
- **Install scripts of new packages are read** before they are allowed to run.
