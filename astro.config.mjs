// @ts-check
import { defineConfig } from "astro/config";
import markdoc from "@astrojs/markdoc";
import preact from "@astrojs/preact";

// A fully static site: Cloudflare Workers serves dist/ as static assets (see
// wrangler.jsonc), so no adapter is needed.
export default defineConfig({
  // The final domain isn't chosen yet; set it before the first deploy.
  // site: "https://example.com",
  trailingSlash: "never",
  build: { format: "file" },
  integrations: [markdoc(), preact()],
});
