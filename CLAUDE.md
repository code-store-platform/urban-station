# Urban Station: repository instructions

Rules for coding agents, valid for the whole repository. The Strapi application has its own rules, imported
below.

## What this is

The new urbanstation.fr, the website of a French operator of meeting rooms, event venues and serviced offices.
Client: Urban Station. Delivered by code.store. Repository: `code-store-platform/urban-station`, **public for
now**: write every file, commit and pull request as if anyone could read it.

## Layout

```
cms/            Strapi back office: all the content of the site. Exists.
web/            Next.js site. A skeleton: the shell, the article page and the lieu page.
specs/          sitemap, Digifactory integration spec, Digifactory API PDF, generated diagrams, captures
specs/sources/  the scripts that build the diagrams and the specification documents
render.yaml     Render Blueprint: how the CMS and the site are hosted
start.sh        starts the CMS locally, with the Node.js in .tools/node when it is there
```

`specs/integration-digifactory.md` is a draft (version 0.3, 2026-12-19). Its section 9 lists the questions still
open with Digifactory.

## Language

**The project is written in French.** Code, identifiers, comments, commit messages and `README` files are in
French, as the existing code is. This is a project exception: it wins over a general habit of English code.
Only the agent rule files (`CLAUDE.md`, `.agent/rules/`) are in English, and they keep the French project terms
as they are in the code.

No typographic dashes in what you write: a comma, a colon, a hyphen or two sentences.

## Workflow

- **All work goes through a pull request from a branch.** Nobody pushes to `main`.
- **A merge to `main` is a release.** Render deploys the CMS to production on each commit to `main` that touches
  `cms/`. There is no preproduction to catch a mistake.
- **Agents never merge, never deploy, never touch Render.** Prepare the pull request and stop there.
- **Commit messages are in French, in the style of `git log`.** A short title that names the result, with no
  type prefix ("Blueprint Render et sauvegardes de la base"), then a body grouped by theme, in short bullets.
  What was changed in the database and not in the code is said in the body.
- **There are no tickets yet.** A pull request names the section of the spec it implements, for example
  `specs/integration-digifactory.md`, 2.1.
- **One subject per pull request.** What you notice on the way goes in its description, not in the diff.

## Live data

The CMS on Render holds content the client enters. Treat it as production.

- **A content type change ships with its migration, in the same pull request.** Strapi drops the columns and
  tables that no longer match the code on the next start, which here means right after the merge.
- **It is checked on a copy of real data before the merge.** A clean start on an empty database proves nothing.
- **A manual backup is taken just before the merge**: "Sauvegarder maintenant", in Paramètres > Sauvegardes. A
  person does it; the pull request says that it is needed.
- **A copy of the live database is never committed, attached or sent anywhere.** It contains the admin accounts.
  Keep it under `cms/.tmp/`, which git ignores: a `.db` file elsewhere in the repository is not ignored.

## Decided, and not decided yet (2026-12-23)

Decided:

- The payment provider will be Stripe. The details come in January 2027.
- The site has one language, French.
- The browser never calls Digifactory: a server does, with the API key (spec, section 1).
- The site is hosted on Render, next to the CMS, as a second service of the same Blueprint (2026-12-29).

Not decided:

- where a copy of the live data comes from, for the migration checks;
- where the transactional code lives (the calls to Digifactory);
- the design files;
- the transactional e-mail provider.

**Do not build on an undecided point; ask.** A default picked in silence becomes a decision nobody made.

## Glossary

Use these words as they are, in code and in pull requests. Paths are relative to `cms/`.

| Term | Meaning | Where |
| --- | --- | --- |
| lieu | An Urban Station building, with offices, meeting rooms or event spaces. A parent venue in Digifactory. | `src/api/lieu` |
| espace | A room of a lieu: meeting room, event space or auditorium. A child venue in Digifactory. | `src/api/espace` |
| offre de bureaux | An office offer of a lieu (private office, coworking, floor, desks), with prices and availability. | `src/api/offre-bureaux` |
| type d'événement | A kind of event (seminar, conference, cocktail), with its own page. | `src/api/type-evenement` |
| plage | A booking slot: morning, afternoon, day or evening, with start and end times. | `src/api/plage` |
| disposition | A room layout (theatre, U, cocktail). Its capacity is set per espace. | `src/api/disposition`, `src/components/espace/capacite.json` |
| équipement | Equipment, as a taxonomy (Wi-Fi, projector). | `src/api/equipement` |
| service | A service, as a taxonomy (catering, stage manager, reception). A service product in Digifactory. | `src/api/service` |
| rubrique | Main taxonomy of the site. Contents point to their rubriques, never the reverse. | `src/api/rubrique` |
| article | An editorial article, made of blocks. | `src/api/article`, `src/articles.ts` |
| témoignage | A client quote. It cannot be published without its author's agreement (`accordPublication`). | `src/api/temoignage`, `src/publication.ts` |
| station | A public transport station, linked to one or more lines. | `src/api/station` |
| ligne de métro | A transport line: metro, RER, tramway or bus, despite its name. | `src/api/ligne-metro` |
| landing pages | The four entry pages, single types made of sections: `page-accueil`, `page-bureaux`, `page-reunions-evenements`, `page-gestion-de-lieux` (hospitality). | `src/api/page-*`, `src/components/sections` |
| accès, "Comment s'y rendre" | How to reach a lieu: stations, bus stops, Vélib' stations, car parks. | `src/acces.ts`, `src/acces-recherche.ts`, `src/acces-services.ts` |
| sauvegardes | Nightly database backups, their rotation and their restoration. | `src/sauvegardes.ts` |
| vues | Layout of the admin forms and lists, installed from code once per version. | `src/vues.ts` |
| réglages du projet | Our own flags kept in the database: views already installed, patterns already served. | `reglagesDuProjet` in `src/outils.ts` |
| URL alias, pattern | Webtools: the registered URL of a content, and the model it is computed from. | `src/urls.ts` |
| assistant IA | Local plugin that fills Content Manager fields. | `src/plugins/ai-field-assistant` |
| règle | Assistant IA: what to generate for one field of one content type. | `server/services/regles.js` in the plugin |
| fournisseur | Assistant IA: the provider of the models, with its key and its address. | `server/services/reglages.js` in the plugin |
| Digifactory | The client's CRM. Owns real availability, offers, exact prices, quotes, orders, invoices and sales requests. | `specs/integration-digifactory.md` |
| `nr` | The identifier of any Digifactory object. Strapi keeps it in fields such as `digifactoryVenueNr`. | spec, sections 1 and 2.1 |
| devis | A quote in Digifactory. | spec, sections 1 and 6.3 |
| opportunité | The Digifactory record that links a request or a basket to a contact. | spec, sections 1 and 6 |
| panier | The basket. It is the Digifactory quote itself, not an object of ours. | spec, sections 1 and 5.4 |

## Strapi (`cms/`)

The application rules, the security rules and the list of traps apply to every change in `cms/`.

@.agent/rules/cms.md
@.agent/rules/security.md
@.agent/rules/gotchas.md

## Next.js (`web/`)

The public site exists as a skeleton: the shell (header, footer, colours, fonts) and two kinds of page, the article
and the lieu, read from Strapi at their Webtools URL. Every other address answers 404, except `/sante`, the health
check of Render (204), `/cache`, called by the Strapi webhook to clear the cache (POST), `/robots.txt` and
`/sitemap.xml`. The four landing pages have no Webtools URL: where their addresses are defined is still to be
settled, and so is `/`.

@.agent/rules/web.md

## Stripe

Reserved: to be filled when the work starts. Known so far:

- The provider is chosen, nothing is built.
- Card data never touches our servers or our logs.
- Webhooks are verified by signature before their payload is read.
- Amounts come from Digifactory, never from the browser.
