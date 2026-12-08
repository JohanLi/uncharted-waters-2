import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Main character pages: Markdoc prose plus the hand-written story data the
// layout renders (At a glance, crew and characters) and the parts that spoilers are hidden by.
const mainCharacters = defineCollection({
  loader: glob({ pattern: "*.mdoc", base: "./src/content/main-characters" }),
  schema: z.object({
    title: z.string(),
    aliases: z.array(z.string()).default([]),
    /** Short key for the story, used to remember which parts are revealed. */
    story: z.string(),
    /** Sailor ID of the main character (0–5); their story is SNR(sailor + 1). */
    sailor: z.number().int().min(0).max(5),
    fame: z.enum(["adventure", "trade", "piracy"]),
    start: z.object({
      port: z.number().int(),
      ship: z.object({ model: z.number().int(), name: z.string() }),
      summary: z.string(),
    }),
    /** Story sections in order; each is one spoiler part. */
    parts: z
      .array(
        z.object({
          section: z.number().int(),
          gate: z.string().optional(),
          title: z.string(),
          /** Who comes first among the part's newcomers, by name; anyone
           * not named follows in the story file's order. */
          cast: z.array(z.string()).optional(),
        }),
      )
      .min(1),
    /** Names for this story's portraits that the data leaves unnamed. */
    names: z.record(z.string(), z.string()).default({}),
    /** A crew member who is revealed to be someone else in a later part. */
    identities: z
      .array(
        z.object({
          cover: z.object({ sailor: z.number().int() }),
          revealed: z.object({ portrait: z.number().int() }),
          section: z.number().int(),
        }),
      )
      .default([]),
  }),
});

// Building pages: Markdoc prose about what you do there, plus the menu the
// layout renders. Opening hours, the vendor, and which ports have the
// building come from the data.
const buildings = defineCollection({
  loader: glob({ pattern: "*.mdoc", base: "./src/content/buildings" }),
  schema: z.object({
    title: z.string(),
    aliases: z.array(z.string()).default([]),
    /** Building IDs the page covers (Church and Mosque share 10). */
    ids: z.array(z.number().int().min(0).max(11)).min(1),
    /** Position on /buildings: every-port buildings first. */
    order: z.number().int(),
    /** One line for the card on /buildings. */
    summary: z.string(),
    /** What the vendor says on entering, in the game's words. */
    greetings: z.array(z.string()).default([]),
    /** The main menu in the game's order, and where each command is
     * explained (an anchor on this page or another page's path). */
    menu: z
      .array(
        z.object({
          command: z.string(),
          page: z.string().optional(),
          anchor: z.string().optional(),
        }),
      )
      .default([]),
  }),
});

// Guide pages: every other prose page, by path. A section page sits at
// "<section>.mdoc" and its pages under "<section>/"; the section page lists
// them after its own text.
const guides = defineCollection({
  loader: glob({ pattern: "**/*.mdoc", base: "./src/content/guides" }),
  schema: z.object({
    title: z.string(),
    aliases: z.array(z.string()).default([]),
    /** One line for the section page's list and the page description. */
    summary: z.string(),
    /** Position among the section's pages. */
    order: z.number().int().default(0),
    /** Pages in other sections that cover the same ground, by path
     * ("nations/royal-missions", "ships"), listed under See also. */
    related: z.array(z.string()).default([]),
  }),
});

export const collections = { mainCharacters, buildings, guides };
