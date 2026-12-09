import type { MapPort } from "../components/WorldMap";
import seaPalettes from "../data/sea-palettes.json";
import newGameMap from "../data/new-game-map.json";
import discoveries from "../data/discoveries.json";
import { REGULAR_PORTS, ports, slug } from "./data";
import { pageUrl } from "./site";

const known = new Set(newGameMap.knownPorts);

/** Every port for the world map; regular ports link to their pages, supply
 * ports to the Ports page's section on them. */
export const mapPorts: MapPort[] = ports.map((port, id) => ({
  name: port.name,
  x: port.position.x,
  y: port.position.y,
  knownAtStart: known.has(id),
  ...(id < REGULAR_PORTS
    ? { href: pageUrl(`ports/${slug(port.name)}`) }
    : { link: pageUrl("ports", "supply-ports") }),
}));

/** The 98 villages, each named for the discovery it holds. A discovery's
 * record gives its village's top-left tile in the game's own columns,
 * which start 720 columns east of the map's. */
export const mapVillages: MapPort[] = discoveries.map((discovery) => ({
  name: discovery.name,
  x: (discovery.x + 720) % 2160,
  y: discovery.y,
  village: true,
}));

/** The area a new game's Chart shows, in map tiles. */
export const startChart = newGameMap.charted;

/** The map's colours in daylight. */
export const dayPalette = seaPalettes.day;
