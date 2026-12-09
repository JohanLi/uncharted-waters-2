// Site-wide names. The final site name is not decided yet; keep it here so
// it changes in one place.
export const SITE_NAME = "Uncharted Waters 2";
/** The English release title, which players search for. */
export const SITE_SUBTITLE = "Uncharted Waters: New Horizons";

export const FAME_NAMES = {
  adventure: "Adventure Fame",
  trade: "Trade Fame",
  piracy: "Piracy Fame",
} as const;

// The site is served under a path of its domain (`base` in
// astro.config.mjs), which every URL within the site starts with.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/** The URL of a path within the site, e.g. "/images/world-map.png". */
export const url = (path: string): string =>
  path === "/" ? BASE || "/" : `${BASE}${path}`;

/** Internal links take a page path without a leading slash. */
export const pageUrl = (page: string, anchor?: string): string =>
  `${url(`/${page}`)}${anchor ? `#${anchor}` : ""}`;
