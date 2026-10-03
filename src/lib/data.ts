// Typed access to the data snapshot in src/data, which the research repo's
// `pnpm sync-site` writes. Never edit those files by hand.
import sailorsJson from "../data/sailors.json";
import storiesJson from "../data/stories.json";
import portsJson from "../data/ports.json";
import shipsJson from "../data/ships.json";
import namedJson from "../data/named-characters.json";
import fleetsJson from "../data/fleets.json";

export interface Sailor {
  id: number;
  name: string;
  nation: string;
  /** "main character", "fleet captain", "story fleet", "story", "vagabond". */
  role: string;
  /** A generated portrait: the record can be reused for a new sailor. */
  canVanish: boolean;
  age: number;
  /** Luck is null for main characters: a new game rolls it, 0–100. */
  attributes: Record<string, number | null>;
  navigationLevel: number;
  battleLevel: number;
  skills: string[];
  /** Where an unemployed sailor waits, and in which building. */
  portName: string | null;
  foundIn: "Pub" | "Lodge" | null;
  /** False if the sailor drifts between ports while unemployed. */
  staysInPort: boolean;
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

/** Characters who aren't sailors: collectors, cartographers, rulers, ... */
export interface NamedCharacter {
  id: number;
  name: string;
  role:
    | "collector"
    | "cartographer"
    | "ruler"
    | "story character"
    | "skill teacher"
    | "Pub owner";
  nation?: string;
  portName: string | null;
  /** Collectors: the share of a discovery's gold value they pay. */
  goldPercent?: number;
  /** Cartographers: gold paid per newly charted map square. */
  goldPerCell?: number;
  /** Skill teachers: the skill they teach. */
  skill?: string;
}

/** A fleet when a game starts. IDs are in blocks of ten per nation. */
export interface Fleet {
  id: number;
  nation: string;
  /** "main" is the main character's (or Antonio Khan's) slot. */
  class: "main" | "merchant" | "convoy" | "voyaging";
  captain: number | null;
  active: boolean;
  ships: { ship: number; name: string }[];
}

export const sailors = sailorsJson as Sailor[];
export const fleets = fleetsJson as Fleet[];
export const namedCharacters = namedJson as NamedCharacter[];
export const stories = storiesJson as Story[];
export const ports = portsJson as { name: string }[];
export const ships = shipsJson as unknown as Record<string, { name: string }>;

/** The nations in the order the site lists them everywhere. */
export const NATIONS = [
  "Portugal",
  "Spain",
  "Turkey",
  "England",
  "Italy",
  "Holland",
  "Pirate",
] as const;

/** A nation as the site names it: the data's "Piracy" is "Pirate". */
export const nationName = (nation: string): string =>
  nation === "Piracy" ? "Pirate" : nation;

/** Orders sailors by nation, in NATIONS order. */
export const byNation = (
  a: { nation: string },
  b: { nation: string },
): number =>
  NATIONS.indexOf(nationName(a.nation) as (typeof NATIONS)[number]) -
  NATIONS.indexOf(nationName(b.nation) as (typeof NATIONS)[number]);

/** Orders sailors by nation (in NATIONS order), then by name. */
export const byNationThenName = (
  a: { nation: string; name: string },
  b: { nation: string; name: string },
): number => byNation(a, b) || a.name.localeCompare(b.name);

/** Every skill, in the game's order. */
export const SKILLS = [
  "Celestial Navigation",
  "Cartography",
  "Gunnery",
  "Accounting",
  "Negotiation",
];

/** A sailor's skills in the game's order. */
export const sailorSkills = (sailor: Sailor) =>
  SKILLS.filter((skill) => sailor.skills.includes(skill));

/** A sailor's seven attributes (as the game names them) and two levels. */
export const sailorStats = (sailor: Sailor) => ({
  leadership: sailor.attributes.leadership!,
  seamanship: sailor.attributes.seamanship!,
  knowledge: sailor.attributes.knowledge!,
  intuition: sailor.attributes.intuition!,
  courage: sailor.attributes.courage!,
  charm: sailor.attributes.charm!,
  swordplay: sailor.attributes.swordsmanship!,
  navigation: sailor.navigationLevel,
  battle: sailor.battleLevel,
});

/** The story of a main character, by sailor ID (0–5). */
export const storyOf = (sailor: number): Story => stories[sailor]!;

/** A file name for a name: "João Franco" → "joao-franco". */
export const slug = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Any sailor's portrait, generated faces included. */
export const sailorPortraitUrl = (sailor: { name: string }): string =>
  `/images/sailors/${slug(sailor.name)}.png`;

/** A named character's portrait; a repeated name gets the nation added. */
export const characterPortraitUrl = (character: NamedCharacter): string =>
  `/images/characters/${
    namedCharacters.filter((other) => other.name === character.name).length >
      1 && character.nation
      ? slug(`${character.name} ${character.nation}`)
      : slug(character.name)
  }.png`;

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
