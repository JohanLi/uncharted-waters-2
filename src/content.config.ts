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

export const collections = { mainCharacters };
