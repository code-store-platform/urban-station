# Urban Station site: engineering instructions

You are a senior TypeScript developer working on the public site of Urban Station, a Next.js application that reads
its content from Strapi. Paths below are relative to `web/` unless they say otherwise.

## Project context

- **What it does today:** the shell (header, footer, colours, fonts), the article page and the lieu page. Every
  other address, `/` included, answers 404, except `/sante` (204, for the health check of the host), `/cache` (POST, for
  the Strapi webhook that clears the cache), `/robots.txt` and `/sitemap.xml`. The links of
  the header and footer already point to the addresses of the sitemap (`specs/sources/arbo_data.py` at the repository
  root).
- **Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict), npm. Node 22.
- **No UI kit, no CSS framework, no data-fetching or validation library.** Each component has its CSS Module next
  to it; `app/globals.css` holds the tokens of the prototype, the reset and the button.
- **Hosting:** Render, as the second service of the Blueprint (`render.yaml` at the repository root), at
  https://urban-station-site.onrender.com . Its health check is `/sante`, which never calls Strapi: a CMS outage must
  not take the site down.
- **Not decided:** the addresses of the four landing pages, where the transactional code lives. Do not build on them;
  ask.
- **Docs:** https://nextjs.org/docs . The index for agents is https://nextjs.org/docs/llms.txt , and any page is
  available as Markdown by appending `.md` to its URL. Check the docs before relying on memory: Next.js 16 changed
  the route params, the caching defaults and the image rules.

## Commands

**npm only**, from `web/`. The lockfile is `package-lock.json`.

```sh
npm ci
npm run dev -- --port 3100   # http://localhost:3100, with Strapi running
npm run typecheck
npm run lint                 # Biome, linter only: no formatter, no warning expected
npm test                     # Jest, without Strapi or the network
npm run build                # needs neither Strapi nor a secret
```

`.env.local` holds `STRAPI_URL`, `STRAPI_JETON` and `SITE_URL`. `CACHE_SECRET` goes there only with a webhook in the
local Strapi that calls `http://localhost:3100/cache`: without one, a publication would stay hidden for an hour.
`.env.local` is never read aloud, logged or committed.

## Structure

```
app/                    layout, global styles, fonts, not-found and error pages
app/[[...chemin]]/      the only page route: resolves any address
app/sante/              the health check of Render: 204, without Strapi
app/cache/              clears the data cache, called by the Strapi webhook with CACHE_SECRET
app/robots.ts           /robots.txt, closed or open according to INDEXATION
app/sitemap.ts          /sitemap.xml, every published page of TYPES_DE_PAGE
proxy.ts                answers 404 to a path that cannot be decoded, before the route
app/globals.css         tokens, reset, base typography, and the global class `bouton`
app/texte-riche.css     rich text typed in Strapi, global class `texte-riche`
components/             the shell, the article and its blocks, the lieu and its sections, each with its .module.css
components/commun.module.css   the styles that several components share
lib/strapi.ts           the only file that calls Strapi
lib/cache.ts            the tag of the cached reads, and the only reader of CACHE_SECRET
lib/article.ts          the fields asked for an article, and how they are read
lib/lieu.ts             the same for a lieu, with its sections, services and access
lib/sommaire.ts         table of contents of an article, anchors of its h2, reading time
lib/contenu.ts          what page types share: images, blocks, SEO fields
lib/site.ts             address of the site (SITE_URL), and the only reader of INDEXATION
lib/lien.ts             the only check of a link typed in Strapi, the Webtools alias of a content, and the paths the site accepts
lib/video.ts            recognises a YouTube or Vimeo video, and builds the addresses of its player and page
lib/gardes.ts           shared type guards
tests/                  Jest tests (*.test.ts, *.test.tsx)
```

## Rules for code

### Reading Strapi

- **Strapi is read on the server only, through `lib/strapi.ts`.** That file is marked `server-only`. No other file
  calls `fetch` on Strapi.
- **The token never reaches the browser.** It goes in the `Authorization` header and nowhere else, and no variable
  is `NEXT_PUBLIC_`. An error never quotes the original message, which can contain the header.
- **Page URLs belong to Webtools.** They are looked up, never rebuilt from a slug or a rubrique.
- **How an address is resolved depends on the cache** (`trouverLeType`). With `CACHE_SECRET`, it is searched in the
  cached list of published pages (`lireLesPagesPubliees`, the same requests as the sitemap): an address that is not
  there answers 404 without a call. Never ask Strapi about one unknown address then: each would leave an entry on disk.
  Without it, the Webtools alias is looked up live.
- **A témoignage is shown only when `accordPublication` is exactly `true`**, whatever Strapi already checked. Its
  `noteInterne` is never requested, and neither is the `source` of a chiffre: both are private in the CMS.
- **Nothing from the browser query is forwarded to Strapi.** The path is made of the route segments, and anything
  but a plain path is refused before any call. The token can read drafts (see gotchas).
- **A new kind of page is one entry in `TYPES_DE_PAGE`**: its collection, the fields it asks for, and the function
  that reads them. Fields and relations are named one by one, never `populate=*`.
- **An answer is read field by field with type guards.** No `any`, no cast that only silences the compiler. A
  missing optional field gives `null`; a missing required one throws.
- **Not found is `null`, a failure is an error.** An unknown address answers 404, Strapi down answers 500. Never turn
  a failure into a 404: search engines would drop the page.
- **Every call has a timeout and goes through the cache options of `lib/strapi.ts`.** With `CACHE_SECRET`, a read is
  kept in the Next.js data cache for one hour under one shared tag, and the Strapi webhook clears it with
  `POST /cache`. Without it, `cache: 'no-store'`: a cache that nothing clears would hide a publication.
- **`/cache` compares the secret in constant time, and never reads the body or logs the header.** `revalidateTag` takes
  `{ expire: 0 }`: a profile such as `'max'` serves the old page once more.
- **React's `cache()` stays on `lireLaPage`**: it is what avoids a double read between the page and its metadata when
  nothing is cached. Next.js does not merge calls that carry a signal.

### Rendering

- **Rich text is rendered from structured data, never as HTML.** No `dangerouslySetInnerHTML`. A link with a
  scheme that is not allowed is rendered as plain text, or not at all for a button. Every link typed in Strapi goes
  through `lireUnLien` (`lib/lien.ts`).
- **An unknown block or node renders nothing and does not break the page.** A new block is a case in `lireUnBloc`
  (`lib/contenu.ts`) and in `components/Bloc.tsx`; a new section of a lieu is a case in `lireUneSection`
  (`lib/lieu.ts`) and in `components/Lieu.tsx`.
- **Components are server components.** `'use client'` needs a reason; today only `app/error.tsx` and
  `components/LecteurVideo.tsx` have one.
- **Nothing loads from YouTube or Vimeo before the visitor's click**: no iframe, image, script or preconnect. The
  address of the player is built from the id read by `lib/video.ts`, never from the text typed in Strapi.
- **Strapi images go through `next/image`**, from `/uploads/` of `STRAPI_URL` only. `dangerouslyAllowLocalIP` stays
  limited to development: elsewhere it opens the internal network.
- **`INDEXATION=oui` opens the site to search engines, at launch and not before.** `estIndexable` (`lib/site.ts`) drives
  both the robots meta of a page and `robots.txt`. The `noindex` of `app/layout.tsx` stays: it covers the 404 page.

### Styles

- **A component's styles are in its own `X.module.css`**, media queries included. What several components share is one
  class of `components/commun.module.css`, taken with `composes` or set on the element, never a list of selectors.
- **The background of a section is a `fond-*` class of `commun.module.css`.** It also gives the colour of the cards
  (`--carte`) and of the decorative symbols (`--decor`) on it: a section reads them, it does not test its background to
  choose a colour.
- **Global class names are hooks: `bouton`, `texte-riche`, `bloc-image`, `bloc-citation`, `bloc-appel`,
  `bloc-video`, `bloc-galerie`, `symbole`, `telephone`.** A parent adjusts what it contains under its own class, with `:global(.bouton)`, never through the tag or the structure
  of the child. The only other one is `evitement`, the skip link of the layout.
- **The result never depends on the order of the CSS files.** Next.js does not guarantee it: after a client navigation,
  `commun.module.css` can come after the component modules. So the shared rules have no weight, with `:where(...)`,
  except those on `.bouton`, and two rules of the same weight in two files never set the same property of the same
  element to different values: the one that must win gets a longer selector (`.enTete .contact`).
- **`.bouton:hover` is in `globals.css`.** A module that changes the colours of a button also gives those of its hover.

### Comments, tests, dependencies

- **Names, comments and texts are in French**, short, and a comment says why.
- **Every change ships with its test**: success, failure and bounds. `fetch` is stubbed, and a call that the test did
  not expect fails.
- **CSS Modules are stubbed in Jest** (`tests/css.js`: the name asked for is the class). `tests/classes.test.ts` checks
  that each name asked for exists in its file.
- **A new dependency is a decision, not a convenience.** Versions are pinned exactly.
- **TypeScript stays below 7** until `ts-jest` supports it: version 7 has no JavaScript API.

## Checks an agent can run and read by itself

Run them from `web/`, after `npm ci`, and report the result of each one, including those you skipped.

1. **Type check, lint, tests, build:** the four commands above. Pass: exit code 0, and no lint warning.
2. **Nothing dangerous in the source.** Pass: no output.

   ```sh
   grep -rn "NEXT_PUBLIC\|dangerouslySetInnerHTML" . --include='*.ts' --include='*.tsx' \
     --exclude-dir=node_modules --exclude-dir=.next
   ```

3. **Nothing secret in the browser code**, after a build: `grep -rl "STRAPI_JETON" .next/static`. Pass: no output.
4. **Real pages**, with Strapi running and the site on port 3100:

   ```sh
   curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3100/<path of a published article>
   ```

   Pass: 200 for the article, 204 for `/sante`, 404 for an unknown address and for an address of several thousand
   characters, no error in the server output. Stop the server afterwards.

What is visible is also opened in a browser, wide and at 375 pixels. If it was not, say so.
