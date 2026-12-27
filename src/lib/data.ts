// Typed access to the data snapshot in src/data, exported from a separate
// research repo. Never edit those files by hand.

import { url } from "./site";
import sailorsJson from "../data/sailors.json";
import storiesJson from "../data/stories.json";
import portsJson from "../data/ports.json";
import shipsJson from "../data/ships.json";
import namedJson from "../data/named-characters.json";
import fleetsJson from "../data/fleets.json";
import waitressesJson from "../data/waitresses.json";
import itemsJson from "../data/items.json";
import portMarketsJson from "../data/port-markets.json";
import marketsJson from "../data/markets.json";
import goodsJson from "../data/goods.json";
import portraitFilesJson from "../data/portrait-files.json";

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
  /** Where an unemployed sailor waits (a port ID), and in which building. */
  port: number | null;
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
export interface Port {
  name: string;
  position: { x: number; y: number };
  /** The region's index in REGIONS; supply ports have none. */
  regionId?: string;
  /** Regular ports only: their values when a game starts. */
  economy?: number;
  industry?: number;
  /** Each nation's support (%), Portugal to Holland. */
  allegiances?: number[];
  /** The town's look; 2 is Middle Eastern, whose religious building is a
   * Mosque. */
  tileset?: number;
  /** The port's buildings' entrances in town tiles (0–93), keyed by
   * building ID (see BUILDINGS). */
  buildings?: Record<string, { x: number; y: number }>;
  /** Regular ports only: the Pub's drink, an index into DRINKS. */
  drink?: number;
}

/** The Pubs' drinks by drink ID, with the price of a bottle. */
export const DRINKS: { name: string; price: number }[] = [
  { name: "Rum", price: 3 },
  { name: "Wine", price: 4 },
  { name: "Whiskey", price: 5 },
  { name: "Brandy", price: 6 },
  { name: "Gin", price: 3 },
  { name: "Beer", price: 3 },
  { name: "Vodka", price: 2 },
  { name: "Tequila", price: 2 },
  { name: "Mango juice", price: 1 },
  { name: "Palm wine", price: 1 },
  { name: "Mint tea", price: 3 },
  { name: "Fenny", price: 2 },
  { name: "Plum wine", price: 3 },
  { name: "Sake", price: 2 },
];
export const ports = portsJson as Port[];

/** The game's eight regions, by region ID. */
export const REGIONS = [
  "Europe",
  "New World",
  "West Africa",
  "East Africa",
  "Middle East",
  "India",
  "Southeast Asia",
  "Far East",
];

/** The 13 market areas by market ID, as the port screen names them under
 * the port's name. Every port in one shares a list of goods. */
export const MARKET_AREAS = [
  "Iberia",
  "Northern Europe",
  "The Mediterranean",
  "North Africa",
  "Ottoman Empire",
  "West Africa",
  "Central America",
  "South America",
  "East Africa",
  "Middle East",
  "India",
  "Southeast Asia",
  "Far East",
];

export const HOUSE_OF_FORTUNE = "11";

/** Building names by building ID. */
export const BUILDINGS = [
  "Market",
  "Pub",
  "Shipyard",
  "Harbor",
  "Lodge",
  "Palace",
  "Guild",
  "Residence",
  "Bank",
  "Item Shop",
  "Church",
  "House of Fortune",
];

/** Opening hours by building ID, in the game's 20-minute steps; a closing
 * time is the first step at which the building is closed. */
export const BUILDING_HOURS = [
  "4:00 AM to 8:00 PM",
  "8:00 AM to 4:00 AM",
  "4:00 AM to 8:00 PM",
  "Always open",
  "Always open",
  "4:00 AM to 8:00 PM",
  "4:00 AM to 8:00 PM",
  "Always open",
  "4:00 AM to 8:00 PM",
  "8:00 AM to 8:00 PM, and 2:00 AM to 3:00 AM",
  "4:00 AM to midnight",
  "4:00 PM to midnight",
];

/** The building IDs every regular port has. */
export const EVERY_PORT_BUILDINGS = [0, 1, 2, 3, 4, 6];

/** The first 100 ports are regular ports; the rest are supply ports. */
export const REGULAR_PORTS = 100;

/** The IDs of the regular ports that have a building. */
export const portsWith = (building: number): number[] =>
  ports
    .slice(0, REGULAR_PORTS)
    .flatMap((port, id) =>
      String(building) in (port.buildings ?? {}) ? [id] : [],
    );

/** A building's vendor portrait, by its image name (e.g. "market"). */
export const vendorUrl = (name: string): string =>
  url(`/images/buildings/${name}.png`);

/** A port's building names; a Middle Eastern town has a Mosque. */
export const buildingsOf = (port: Port): string[] =>
  Object.keys(port.buildings ?? {}).map((id) =>
    id === "10" && port.tileset === 2 ? "Mosque" : BUILDINGS[Number(id)]!,
  );

/** A port's ally, as the game calls it: the nation with 75% support or
 * more there. */
export const allyOf = (port: Port): string | undefined => {
  const index = port.allegiances?.findIndex((support) => support >= 75);
  return index === undefined || index < 0 ? undefined : NATIONS[index];
};

export interface PortMarket {
  port: number;
  name: string;
  /** The market area whose list of goods the port shares (MARKET_AREAS). */
  market: number;
  economy: number;
  /** Each goods category's stored rate; its price index is the rate + 50. */
  categoryRates: number[];
  specialty: {
    good: number;
    name: string;
    basePrice: number;
    /** The port's Economy needed before the Market sells it. */
    minimumEconomy: number;
  } | null;
  buy: {
    good: number;
    name: string;
    basePrice: number;
    category: number;
    price: number;
    priceWithPermit: number;
  }[];
}
export const portMarkets = portMarketsJson as unknown as PortMarket[];

/** A market area's list of goods, which every port in it draws on: each
 * good is sold once the port's Economy reaches its minimum. */
export interface MarketArea {
  id: number;
  ports: number[];
  listed: { good: number; name: string; minimumEconomy: number }[];
}
export const marketAreas = marketsJson as unknown as MarketArea[];

/** The ten kinds of goods by kind ID, as Market Rate's "Type of Goods" list
 * names them. Each kind has its own price index in every port. */
export const GOODS_KINDS = [
  "Spice",
  "Special",
  "Food",
  "Fabric",
  "Cloth",
  "Gem",
  "Jewelry",
  "Ore",
  "Luxury",
  "Other",
];

/** Every good, with its kind (an index into GOODS_KINDS). */
export const goods = goodsJson as {
  id: number;
  name: string;
  category: number;
}[];

/** The region a port belongs to, or undefined for a supply port. */
export const regionOf = (port: number | null): string | undefined => {
  const id = port === null ? undefined : ports[port]?.regionId;
  return id === undefined ? undefined : REGIONS[Number(id)];
};

/** A Pub attendant when a game starts: record 0 is Carlotta, the Lisbon
 * Pub's owner; the others are waitresses. */
export interface Waitress {
  id: number;
  name: string;
  port: number;
  portName: string;
  /** Whether the Pub's Waitress command can reach her. */
  waitress: boolean;
  preference: "Stories" | "Treasure" | "Accessories" | "Everything";
  /** The favor she needs before she'll investigate a fleet. */
  investigationFavor: number;
}
export const waitresses = waitressesJson as Waitress[];

export interface Item {
  name: string;
  price: number;
  /** How much a waitress likes it as a gift. */
  rating: number;
  /** Index into the item categories: 10 Accessory, 11 Treasure, ... */
  categoryId: string;
}
export const items = (
  Array.isArray(itemsJson) ? itemsJson : Object.values(itemsJson)
) as Item[];
export const ships = shipsJson as unknown as Record<string, { name: string }>;

/** A ship model as the Shipyard builds it, keyed by ship ID. */
export interface ShipModel {
  name: string;
  description: string;
  basePrice: number;
  durability: number;
  tacking: number;
  power: number;
  capacity: number;
  minimumCrew: number;
  maximumCrew: number;
  maximumGuns: number;
  /** The space a new ship gives crew and guns before you change it. */
  usedCrew: number;
  usedGuns: number;
  /** The wind table's column (0–7): higher sails closer into the wind. */
  sailType: number;
  /** The Industry a port needs before its Shipyard builds it. */
  industryRequirement: number;
}
export const shipModels = shipsJson as unknown as Record<string, ShipModel>;

/** Ship IDs 18–24 have oars, so they keep moving in a calm. */
export const isOared = (shipId: number): boolean => shipId >= 18;

/** How well each sail type works straight into the wind, in percent: the wind
 * table's 180° row, by sail type. Not a share of the type's downwind speed. */
export const INTO_THE_WIND = [40, 60, 60, 70, 70, 80, 90, 100];

/** The game's item categories, by category ID. */
export const ITEM_CATEGORIES = [
  "Straight Sword",
  "Fencing Sword",
  "Curved Sword",
  "Heavy Sword",
  "Shield",
  "Protector",
  "Armor",
  "Measuring Instrument",
  "Voyager’s Aid",
  "Emergency Item",
  "Accessory",
  "Treasure",
  "Map",
  "Hidden Treasure",
];

/** An item record with its description, keyed by item ID (IDs have gaps,
 * so look items up by ID here rather than by position in `items`). */
export interface ItemRecord extends Item {
  description: string;
}
export const itemById = itemsJson as unknown as Record<string, ItemRecord>;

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
  swordplay: sailor.attributes.swordplay!,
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

// Every character's portrait is in /images/characters, by name: sailors,
// named characters, waitresses, and the people in the stories.

/** Any sailor's portrait, generated faces included. */
export const sailorPortraitUrl = (sailor: { name: string }): string =>
  url(`/images/characters/${slug(sailor.name)}.png`);

/** A port's town map; the supply ports share one. */
export const townMapUrl = (port: { name: string }, id: number): string =>
  url(
    `/images/towns/${id >= REGULAR_PORTS ? "supply-port" : slug(port.name)}.png`,
  );

/** A ship model's picture, 128 × 96, by its name. */
export const shipImageUrl = (ship: { name: string }): string =>
  url(`/images/ships/${slug(ship.name)}.png`);

/** A discovery's picture, 48 × 48, by its name. */
export const discoveryImageUrl = (discovery: { name: string }): string =>
  url(`/images/discoveries/${slug(discovery.name)}.png`);

/** An item's picture, by its name (the two Telescopes share one). */
export const itemImageUrl = (item: { name: string }): string =>
  url(`/images/items/${slug(item.name)}.png`);

/** A waitress's portrait. */
export const waitressPortraitUrl = (waitress: { name: string }): string =>
  url(`/images/characters/${slug(waitress.name)}.png`);

/** A named character's portrait; a repeated name gets the nation added. */
export const characterPortraitUrl = (character: NamedCharacter): string =>
  url(
    `/images/characters/${
      namedCharacters.filter((other) => other.name === character.name).length >
        1 && character.nation
        ? slug(`${character.name} ${character.nation}`)
        : slug(character.name)
    }.png`,
  );

/** The portrait with picture number `kao`, the number stories use. */
export const portraitUrl = (kao: number): string => {
  const file = (portraitFilesJson as Record<string, string>)[String(kao)];
  if (!file) throw new Error(`No portrait file for picture ${kao}`);
  return url(`/images/characters/${file}.png`);
};

/** The event art a story shows as image `image`, or undefined. */
export const eventArtUrl = (
  story: Story,
  image: number,
): string | undefined => {
  const art = story.eventArt.find((entry) => entry.image === image);
  return art && url(`/images/event-art/${art.file.split("/").pop()}`);
};
