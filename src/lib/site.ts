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

/** Internal links take a page path without a leading slash. */
export const pageUrl = (page: string, anchor?: string): string =>
  `/${page}${anchor ? `#${anchor}` : ""}`;
