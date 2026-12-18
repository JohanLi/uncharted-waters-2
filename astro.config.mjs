// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import markdoc from "@astrojs/markdoc";
import preact from "@astrojs/preact";

// A fully static site: Cloudflare Workers serves dist/ as static assets (see
// wrangler.jsonc), so no adapter is needed.
export default defineConfig({
  // Served at johan.li/uncharted-waters-2, next to the site of the johan.li
  // repo. Cloudflare looks a request's path up in dist/ as it is, so the
  // build goes into a folder named after the base. Every URL within the site
  // needs the base too: see `url` in src/lib/site.ts.
  site: "https://johan.li",
  base: "/uncharted-waters-2",
  outDir: "./dist/uncharted-waters-2",
  trailingSlash: "never",
  // Compression drops a line break next to an inline element, which eats
  // the space between words in prose ("and<b>voyaging</b>").
  compressHTML: false,
  build: { format: "file" },
  integrations: [markdoc(), preact()],
  // Downloaded from Google when building and served with the site, so that
  // visitors' browsers never contact Google. optimizedFallbacks is off
  // because it would put Arial before the system font, which draws the
  // symbols these fonts lack (⌘, ▲, ★).
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Figtree",
      cssVariable: "--font-figtree",
      weights: [400, 600, 700],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["system-ui", "sans-serif"],
      optimizedFallbacks: false,
    },
    {
      provider: fontProviders.google(),
      name: "JetBrains Mono",
      cssVariable: "--font-jetbrains-mono",
      weights: [400, 600],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["ui-monospace", "monospace"],
      optimizedFallbacks: false,
    },
  ],
});
