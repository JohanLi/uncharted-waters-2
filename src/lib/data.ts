// Typed access to the data snapshot in src/data, which the research repo's
// `pnpm sync-site` writes. Never edit those files by hand.
import sailorsJson from "../data/sailors.json";
import storiesJson from "../data/stories.json";
import portsJson from "../data/ports.json";
import shipsJson from "../data/ships.json";

export interface Sailor {
  id: number;
  name: string;
  nation: string;
  age: number;
  /** Luck is null for main characters: a new game rolls it, 0–100. */
  attributes: Record<string, number | null>;
  navigationLevel: number;
  battleLevel: number;
  skills: string[];
  portrait: { kind: string; kao?: number };
}

export interface StoryCharacter {
  portrait: number;
  firstSection: number;
  name: string | null;
  kind:
    "sailor" | "named character" | "waitress" | "story character" | "unknown";
  id?: number;
}

export interface Story {
  mainCharacter: number;
  name: string;
  /** The character-selection screen's description. */
  description: string;
  sections: number;
  recruits: { sailor: number; name: string; section: number }[];
  characters: StoryCharacter[];
  ports: { port: number; name: string; sections: number[] }[];
  eventArt: { section: number; image: number; file: string }[];
}

export const sailors = sailorsJson as Sailor[];
export const stories = storiesJson as Story[];
export const ports = portsJson as { name: string }[];
export const ships = shipsJson as unknown as Record<string, { name: string }>;

/** The story of a main character, by sailor ID (0–5). */
export const storyOf = (sailor: number): Story => stories[sailor]!;

export const portraitUrl = (kao: number): string =>
  `/images/portraits/${kao}.png`;

/** The event art a story shows as image `image`, or undefined. */
export const eventArtUrl = (
  story: Story,
  image: number,
): string | undefined => {
  const art = story.eventArt.find((entry) => entry.image === image);
  return art && `/images/event-art/${art.file.split("/").pop()}`;
};
