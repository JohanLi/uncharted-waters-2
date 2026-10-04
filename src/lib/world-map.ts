import type { MapPort } from "../components/WorldMap";
import seaPalettes from "../data/sea-palettes.json";
import { REGULAR_PORTS, ports, slug } from "./data";
import { pageUrl } from "./site";

/** Every port for the world map; regular ports link to their pages. */
export const mapPorts: MapPort[] = ports.map((port, id) => ({
  name: port.name,
  x: port.position.x,
  y: port.position.y,
  ...(id < REGULAR_PORTS ? { href: pageUrl(`ports/${slug(port.name)}`) } : {}),
}));

/** The map's colours in daylight. */
export const dayPalette = seaPalettes.day;
