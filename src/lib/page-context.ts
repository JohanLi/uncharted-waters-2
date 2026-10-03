import { getEntry } from "astro:content";

// Markdoc tag components only receive their attributes. Those that need the
// page they're on (a part's title, a story's event art) look it up from the
// URL, which in a static build is the page being rendered.
export async function mainCharacterAt(url: URL) {
  const slug = url.pathname.split("/").filter(Boolean).pop() ?? "";
  const entry = await getEntry("mainCharacters", slug.replace(/\.html$/, ""));
  if (!entry) throw new Error(`No main character page at ${url.pathname}`);
  return entry;
}
