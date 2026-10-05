import type { CollectionEntry } from "astro:content";
import { sailors, storyOf } from "./data";

type MainCharacter = CollectionEntry<"mainCharacters">["data"];

/** The index of the page's part that plays a story section; part 1 if none. */
export const partOf = (data: MainCharacter, section: number) =>
  Math.max(
    0,
    data.parts.findIndex((part) => part.section === section),
  );

/** A story's characters, each with the part they first appear in. Portraits
 * stand for characters, so a revealed identity isn't listed twice, and the
 * crew, who have a section of their own, aren't listed at all. */
export function castOf(data: MainCharacter) {
  const story = storyOf(data.sailor);
  const hidden = new Set(
    data.identities.map((identity) => identity.revealed.portrait),
  );
  const crew = new Set(
    story.recruits.map((recruit) => sailors[recruit.sailor]!.portrait.kao),
  );
  return story.characters
    .filter(
      (character) =>
        !hidden.has(character.portrait) && !crew.has(character.portrait),
    )
    .map((character) => ({
      name: data.names[character.portrait] ?? character.name ?? "Unknown",
      kao: character.portrait,
      part: partOf(data, character.firstSection),
      /** Another main character's sailor ID (0–5), whose page they have. */
      mainCharacter:
        character.kind === "sailor" &&
        character.id !== undefined &&
        character.id < 6
          ? character.id
          : undefined,
    }));
}
