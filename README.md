# Uncharted Waters 2

A player-facing guide to the PC version of
[Uncharted Waters: New Horizons](https://en.wikipedia.org/wiki/Uncharted_Waters#Uncharted_Waters:_New_Horizons)
(大航海時代II). It's an open-world RPG and simulation game from 1994, set
during the Age of Exploration.

Built with [Astro](https://astro.build) and served by Cloudflare Workers at
[johan.li/uncharted-waters-2](https://johan.li/uncharted-waters-2).

<p align="center">
  <img src=".github/readme/uncharted-waters-2.png" alt="Uncharted Waters: New Horizons">
  Screenshots of the original game
</p>

## Where's the remake of the original game?

This repo used to hold a partial remake of the game. You can still find that
code in the many forks of this repo.

Since then I've researched the game in depth with the help of frontier
models, and built a full browser-based remake. I'm keeping that one private
because of copyright risk.

## Commands

| Command        | What it does                                                  |
| -------------- | ------------------------------------------------------------- |
| `pnpm dev`     | Local dev server (search isn't available here)                |
| `pnpm build`   | Builds into `dist/`, then indexes it for search with Pagefind |
| `pnpm preview` | Serves `dist/` with Wrangler, as Cloudflare would             |
| `pnpm deploy`  | Builds and deploys to Cloudflare Workers                      |
| `pnpm check`   | Type-checks the Astro project, including content frontmatter  |
| `pnpm format`  | Formats everything with Prettier                              |

## Layout

- `src/content/`: prose pages in [Markdoc](https://markdoc.dev), in
  `guides/`, `buildings/`, and `main-characters/`. Frontmatter is validated
  by `src/content.config.ts`; the tags are declared in `markdoc.config.mjs`,
  so an unknown tag or attribute fails the build.
- `src/pages/`: routes. Data pages are Astro templates.
- `src/components/markdoc/`: the components behind the Markdoc tags.
- `src/data/` and `public/images/`: **a generated snapshot** of game data and
  art, exported from a separate research repo. Don't edit them by hand;
  they're overwritten on each export.
- Interactive tools are [Preact](https://preactjs.com) islands.

## Conventions

- The site lives under `/uncharted-waters-2` (`base` in `astro.config.mjs`).
  URLs within the site go through `url` or `pageUrl` in `src/lib/site.ts`,
  which add that prefix; a hard-coded `/images/...` or `/ports` would point
  outside the site.
- IDs are zero-based, the game's own numbering; the wiki never shows them.
- Values are as at the start of a new game.
- Spoilers stay in the HTML (so they're indexed) but aren't displayed: a
  blurred placeholder stands in for each, whose button shows that part
  only. "Show all spoilers" is one remembered, site-wide setting
  (`src/components/Spoilers.astro`).
