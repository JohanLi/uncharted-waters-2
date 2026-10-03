# Uncharted Waters 2 wiki

A player-facing guide to Uncharted Waters 2 (Uncharted Waters: New Horizons,
DOS). Built with [Astro](https://astro.build) as a fully static site and
served by Cloudflare Workers as static assets.

## Commands

| Command        | What it does                                                 |
| -------------- | ------------------------------------------------------------ |
| `pnpm dev`     | Local dev server (search isn't available here)               |
| `pnpm build`   | Builds `dist/`, then indexes it for search with Pagefind     |
| `pnpm preview` | Serves `dist/` with Wrangler, as Cloudflare would            |
| `pnpm deploy`  | Builds and deploys to Cloudflare Workers                     |
| `pnpm check`   | Type-checks the Astro project, including content frontmatter |
| `pnpm format`  | Formats everything with Prettier                             |

## Layout

- `src/content/main-characters/*.mdoc`: prose pages in
  [Markdoc](https://markdoc.dev). Frontmatter is validated by
  `src/content.config.ts`; the tags (`part`, `event`, `link`, `note`, `main`)
  are declared in `markdoc.config.mjs`, so an unknown tag or attribute fails
  the build.
- `src/pages/`: routes. Data pages are Astro templates.
- `src/components/markdoc/`: the components behind the Markdoc tags.
- `src/data/` and `public/images/`: **a generated snapshot** of game data and
  art. Don't edit them by hand; they're overwritten by the research repo's
  `pnpm sync-site` (run its exporters first with `pnpm extract-all`).
- Interactive tools are [Preact](https://preactjs.com) islands.

## Conventions

- IDs are zero-based, the game's own numbering; the wiki never shows them.
- Values are as at the start of a new game.
- Spoilers stay in the HTML (so they're indexed) but aren't displayed: a
  blurred placeholder stands in for each, whose button shows that part
  only. "Show all spoilers" is one remembered, site-wide setting
  (`src/components/Spoilers.astro`).
