import { useEffect, useRef, useState } from "preact/hooks";
import "./WorldMap.css";
import { url as siteUrl } from "../lib/site";

// The game's world map, drawn in the browser from its tiles: 2160 × 1080
// tiles of 16 × 16 pixels, wrapping east to west. The tile map comes from
// /data/world-map.bin.gz (one byte per tile) and the tiles' pixels from
// /data/world-tiles.bin (palette indices, 256 bytes per tile). Far out the
// map is one pixel per tile, each tile's average colour; closer in it is
// drawn in square chunks of tiles, each rendered once at the nearest of a
// few resolutions and kept for reuse. Ports are dots and names on top; a
// regular port links to its page.

export interface MapPort {
  name: string;
  /** The port's icon's top-left tile; the icon is 2 × 2 tiles. */
  x: number;
  y: number;
  /** A regular port's page; supply ports have none. */
  href?: string;
  /** Where a click goes for a port without a page of its own. */
  link?: string;
  /** Whether a new game's Chart shows the port. */
  knownAtStart?: boolean;
  /** A village rather than a port, named for its discovery. */
  village?: boolean;
}

/** An area of the map, in tiles. */
export interface MapArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

const COLUMNS = 2160;
const ROWS = 1080;
const TILE = 16;
const TILE_COUNT = 128;
/** Tiles per chunk side; divides both map sides. */
const CHUNK = 40;
/** The largest zoom, in screen pixels per tile: twice the game's size. */
const MAX_SCALE = 32;
/** Chunk pixels kept for reuse before the least recently used go. */
const CACHE_PIXELS = 24_000_000;
/** A place a link points to: close enough to see it clearly. */
const ADDRESS_SCALE = 8;
/** Chunks rendered per frame, so panning stays smooth while they fill in. */
const CHUNKS_PER_FRAME = 6;

/** Plain desert, which spreads into the land beside it. */
const DESERT = 0x59;

const mod = (value: number, by: number) => ((value % by) + by) % by;

/** A tile's latitude and longitude, worked out as the game does (see the
 * cartographer's Locate in the research's buildings.md): 57 rows make 8°
 * of latitude, with the equator at row 640 of the game's own coordinates,
 * and 6 columns make 1° of longitude. Our column 0 is the game's 1440. */
export function latLong(column: number, row: number): string {
  let longitude = mod(Math.floor(column) + 1261, COLUMNS);
  const west = longitude > 1080;
  if (west) longitude = COLUMNS - longitude;
  const fromEquator = 640 - Math.floor(row);
  const latitude = Math.trunc((Math.abs(fromEquator) * 8) / 57);
  return `${latitude}°${fromEquator >= 0 ? "N" : "S"} ${Math.trunc(longitude / 6)}°${west ? "W" : "E"}`;
}

/** The middle of the tiles at a latitude and longitude as the game writes
 * them ("51N", "3W"): latLong turned around. */
export function tileAt(latitude: string, longitude: string) {
  const lat = /^(\d+)°?([NS])$/.exec(latitude);
  const long = /^(\d+)°?([EW])$/.exec(longitude);
  if (!lat || !long) return undefined;
  const fromEquator = ((Number(lat[1]) + 0.5) * 57) / 8;
  const y = 640 + (lat[2] === "N" ? -fromEquator : fromEquator);
  const east = Number(long[1]) * 6 + 3;
  const x = mod((long[2] === "E" ? east : COLUMNS - east) - 1261, COLUMNS);
  return { x, y };
}

/** A name as it appears in a page's address: "São Jorge" → "sao-jorge". */
const slugOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** What the map starts on and rings: a port, or a place by its position. */
export interface Target {
  name: string;
  /** The middle of what's ringed, in tiles. */
  x: number;
  y: number;
  /** How close to start, in screen pixels per tile. */
  scale: number;
}

/** The target a link's query asks for: ?port=lisbon, ?village=stonehenge
 * (by its discovery), or ?at=51N,3W. */
export function targetFrom(
  params: URLSearchParams,
  ports: MapPort[],
  villages: MapPort[],
): Target | undefined {
  for (const [key, list] of [
    ["port", ports],
    ["village", villages],
  ] as const) {
    const wanted = params.get(key);
    const place = wanted && list.find((other) => slugOf(other.name) === wanted);
    if (place)
      return {
        name: place.name,
        x: place.x + 1,
        y: place.y + 1,
        scale: ADDRESS_SCALE,
      };
  }
  const at = params.get("at")?.split(",");
  if (at?.length === 2) {
    const tile = tileAt(at[0]!, at[1]!);
    if (tile)
      return {
        name: latLongLabel(at[0]!, at[1]!),
        x: tile.x,
        y: tile.y,
        scale: ADDRESS_SCALE,
      };
  }
  return undefined;
}
const targetFromAddress = (ports: MapPort[], villages: MapPort[]) =>
  targetFrom(new URLSearchParams(window.location.search), ports, villages);
const latLongLabel = (latitude: string, longitude: string) =>
  `${latitude.replace(/°?([NS])$/, "°$1")} ${longitude.replace(/°?([EW])$/, "°$1")}`;

/** Whether the page's address asks for a village, so villages show. */
export const addressWantsVillage = () =>
  new URLSearchParams(window.location.search).has("village");

/** What the map shows; the world map page has switches for these. */
export interface MapOptions {
  /** The 30 supply ports. */
  supplyPorts: boolean;
  /** Ports a new game's Chart doesn't show yet. */
  unknownPorts: boolean;
  /** Only the area a new game's Chart shows, the rest greyed out. */
  startChart: boolean;
  /** The 98 villages, where discoveries are found. */
  villages: boolean;
}

const ALL: MapOptions = {
  supplyPorts: true,
  unknownPorts: true,
  startChart: false,
  villages: false,
};

async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Unpack unless the server already did (gzip starts 1F 8B).
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

export default function WorldMap({
  ports,
  palette,
  fromAddress = false,
  place,
  options = ALL,
  chart = [],
  villages = [],
}: {
  ports: MapPort[];
  /** The 16 colours, as [red, green, blue]. */
  palette: number[][];
  /** Start on the port or place the page's address names, if any. */
  fromAddress?: boolean;
  /** A target to show, which may change while the map is open. */
  place?: Target;
  options?: MapOptions;
  /** The area a new game's Chart shows, for options.startChart. */
  chart?: MapArea[];
  /** The villages, for options.villages. */
  villages?: MapPort[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const frameRef = useRef<HTMLDivElement>(null);
  // Full screen through the Fullscreen API where there is one; otherwise
  // (iPhone Safari) the map covers the window instead.
  const [fullScreen, setFullScreen] = useState(false);
  const [covering, setCovering] = useState(false);
  useEffect(() => {
    const onChange = () =>
      setFullScreen(document.fullscreenElement === frameRef.current);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCovering(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  // While covering the window, the page behind it doesn't scroll.
  useEffect(() => {
    document.documentElement.style.overflow = covering ? "hidden" : "";
  }, [covering]);
  const toggleFullScreen = () => {
    const frame = frameRef.current!;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (covering) setCovering(false);
    else if (frame.requestFullscreen) void frame.requestFullscreen();
    else setCovering(true);
  };
  const expanded = fullScreen || covering;
  const [position, setPosition] = useState<string | null>(null);
  const [hover, setHover] = useState<{
    port: MapPort;
    left: number;
    top: number;
  } | null>(null);
  const controls = useRef<{
    zoomBy: (factor: number) => void;
    reset: () => void;
    moveTo: () => void;
    redraw: () => void;
  } | null>(null);
  // The address is read once (the map is client-only, so it's there); a
  // given place wins, and moving it moves the map.
  const [fromUrl] = useState<Target | undefined>(() =>
    fromAddress ? targetFromAddress(ports, villages) : undefined,
  );
  const target = place ?? fromUrl;
  const homeLabel =
    options.startChart && chart.length
      ? "Back to the start"
      : target
        ? `Back to ${target.name}`
        : "Show the whole world";
  const targetRef = useRef(target);
  targetRef.current = target;
  // A new place keeps the zoom the reader chose, so places can be compared;
  // only the first one, and the globe button, use the target's own zoom.
  useEffect(
    () => controls.current?.moveTo(),
    [place?.name, place?.x, place?.y],
  );
  // The drawing reads the options through a ref, and redraws when they
  // change.
  const optionsRef = useRef(options);
  optionsRef.current = options;
  useEffect(
    () => controls.current?.redraw(),
    [
      options.supplyPorts,
      options.unknownPorts,
      options.startChart,
      options.villages,
    ],
  );
  // Switching between the whole world and a new game's Chart starts again
  // from that view.
  const startChartRef = useRef(options.startChart);
  useEffect(() => {
    if (startChartRef.current === options.startChart) return;
    startChartRef.current = options.startChart;
    controls.current?.reset();
  }, [options.startChart]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d")!;
    let disposed = false;
    let frame = 0;

    // What the map shows: its top-left corner in tiles (x wraps) and the
    // zoom in CSS pixels per tile.
    const view = { x: 0, y: 0, scale: 1 };
    let width = 0;
    let height = 0;
    let dpr = 1;

    let tiles: Uint8Array | null = null;
    let overview: HTMLCanvasElement | null = null;
    let sea = "#0041d3";
    const atlases = new Map<number, HTMLCanvasElement>();
    const chunks = new Map<string, HTMLCanvasElement>();
    let cachedPixels = 0;
    let createdThisFrame = 0;

    const minScale = () => Math.max(width / COLUMNS, height / ROWS);
    const clampView = () => {
      view.scale = Math.min(MAX_SCALE, Math.max(minScale(), view.scale));
      view.y = Math.min(
        Math.max(view.y, 0),
        Math.max(0, ROWS - height / view.scale),
      );
      view.x = mod(view.x, COLUMNS);
    };
    // The whole world, centred on the Atlantic, or the target and its
    // surroundings; as a new game's Chart, its area.
    const reset = () => {
      const target = targetRef.current;
      if (optionsRef.current.startChart && chart.length) {
        const left = Math.min(...chart.map((area) => area.x));
        const top = Math.min(...chart.map((area) => area.y));
        const right = Math.max(...chart.map((area) => area.x + area.width));
        const bottom = Math.max(...chart.map((area) => area.y + area.height));
        view.scale = Math.min(width / (right - left), height / (bottom - top));
        clampView();
        view.x = (left + right) / 2 - width / view.scale / 2;
        view.y = (top + bottom) / 2 - height / view.scale / 2;
      } else if (target) {
        view.scale = target.scale;
        clampView();
        view.x = target.x - width / view.scale / 2;
        view.y = target.y - height / view.scale / 2;
      } else {
        view.scale = minScale();
        view.x = 1080 - width / view.scale / 2;
        view.y = (ROWS - height / view.scale) / 2;
      }
      clampView();
      redraw();
    };
    const zoomAt = (left: number, top: number, factor: number) => {
      const tileX = view.x + left / view.scale;
      const tileY = view.y + top / view.scale;
      view.scale = Math.min(
        MAX_SCALE,
        Math.max(minScale(), view.scale * factor),
      );
      view.x = tileX - left / view.scale;
      view.y = tileY - top / view.scale;
      clampView();
      redraw();
    };
    controls.current = {
      zoomBy: (factor) => zoomAt(width / 2, height / 2, factor),
      reset,
      moveTo: () => {
        const target = targetRef.current;
        if (!target) return;
        view.x = target.x - width / view.scale / 2;
        view.y = target.y - height / view.scale / 2;
        clampView();
        redraw();
      },
      redraw: () => redraw(),
    };

    // A tile atlas: the 128 tiles side by side at `size` pixels per tile,
    // each smaller one halved from the one above.
    const atlas = (size: number): HTMLCanvasElement => {
      const existing = atlases.get(size);
      if (existing) return existing;
      const larger = atlas(size * 2);
      const canvas = makeCanvas(TILE_COUNT * size, size);
      const atlasContext = canvas.getContext("2d")!;
      atlasContext.imageSmoothingQuality = "high";
      atlasContext.drawImage(larger, 0, 0, canvas.width, canvas.height);
      atlases.set(size, canvas);
      return canvas;
    };

    const chunk = (
      size: number,
      column: number,
      row: number,
      create: boolean,
    ): HTMLCanvasElement | undefined => {
      const asAtStart = optionsRef.current.startChart;
      const key = `${size}:${column}:${row}:${asAtStart ? "start" : "all"}`;
      const existing = chunks.get(key);
      if (existing) {
        chunks.delete(key);
        chunks.set(key, existing);
        return existing;
      }
      if (!create) return undefined;
      createdThisFrame++;
      const tilesAtSize = atlas(size);
      const canvas = makeCanvas(CHUNK * size, CHUNK * size);
      const chunkContext = canvas.getContext("2d")!;
      for (let y = 0; y < CHUNK; y++)
        for (let x = 0; x < CHUNK; x++) {
          const index = (row * CHUNK + y) * COLUMNS + column * CHUNK + x;
          const tile = (asAtStart && startTiles().get(index)) || tiles![index]!;
          chunkContext.drawImage(
            tilesAtSize,
            tile * size,
            0,
            size,
            size,
            x * size,
            y * size,
            size,
            size,
          );
        }
      chunks.set(key, canvas);
      cachedPixels += canvas.width * canvas.height;
      for (const [oldKey, old] of chunks) {
        if (cachedPixels <= CACHE_PIXELS) break;
        chunks.delete(oldKey);
        cachedPixels -= old.width * old.height;
      }
      return canvas;
    };

    // Where each port's centre is on screen, in CSS pixels, for every
    // repeat of the wrapping map in view.
    // As a new game's Chart draws it: a port it doesn't know and every
    // village (none is sighted yet) as plain land in the climate of its
    // rows, or desert where the tile to the left is desert. By tile index.
    let startTilesCache: Map<number, number> | null = null;
    const startTiles = () => {
      if (startTilesCache) return startTilesCache;
      startTilesCache = new Map();
      const hidden = [
        ...ports.filter((port) => !port.knownAtStart),
        ...villages,
      ];
      for (const place of hidden)
        for (let dy = 0; dy < 2; dy++) {
          const y = place.y + dy;
          const plain =
            y < 24 || y >= 1056 ? 0x51 : y < 336 || y >= 744 ? 0x49 : 0x41;
          const left = tiles![y * COLUMNS + mod(place.x - 1, COLUMNS)];
          for (let dx = 0; dx < 2; dx++)
            startTilesCache.set(
              y * COLUMNS + mod(place.x + dx, COLUMNS),
              left === DESERT ? DESERT : plain,
            );
        }
      return startTilesCache;
    };
    const charted = (x: number, y: number) =>
      chart.some(
        (area) =>
          mod(x - area.x, COLUMNS) < area.width &&
          y >= area.y &&
          y < area.y + area.height,
      );
    const portSpots = () => {
      const spots: { port: MapPort; left: number; top: number }[] = [];
      const worldWidth = COLUMNS * view.scale;
      const shown = optionsRef.current;
      for (const port of shown.villages ? [...ports, ...villages] : ports) {
        if (!port.village) {
          if (!port.href && !shown.supplyPorts) continue;
          if (!port.knownAtStart && !shown.unknownPorts) continue;
        }
        // As a new game's Chart: only known ports, no villages (none is
        // sighted yet), and nothing outside its area.
        if (
          shown.startChart &&
          (port.village ||
            !port.knownAtStart ||
            !charted(port.x + 1, port.y + 1))
        )
          continue;
        const top = (port.y + 1 - view.y) * view.scale;
        if (top < -20 || top > height + 20) continue;
        let left = (mod(port.x + 1 - view.x, COLUMNS) - COLUMNS) * view.scale;
        for (; left < width + 20; left += worldWidth)
          if (left > -20) spots.push({ port, left, top });
      }
      return spots;
    };

    const draw = () => {
      frame = 0;
      if (!tiles || !overview) return;
      const deviceScale = view.scale * dpr;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = sea;
      context.fillRect(0, 0, canvas.width, canvas.height);

      // Columns and rows of tiles in view; columns run past the map's
      // width where it wraps.
      const firstColumn = view.x;
      const lastColumn = view.x + width / view.scale;
      const firstRow = Math.max(0, view.y);
      const lastRow = Math.min(ROWS, view.y + height / view.scale);
      const toDeviceX = (column: number) =>
        Math.round((column - view.x) * deviceScale);
      const toDeviceY = (row: number) =>
        Math.round((row - view.y) * deviceScale);

      // The overview first, under everything, so nothing is ever blank.
      context.imageSmoothingEnabled = deviceScale < 1;
      for (
        let repeat = Math.floor(firstColumn / COLUMNS) * COLUMNS;
        repeat < lastColumn;
        repeat += COLUMNS
      ) {
        const from = Math.max(firstColumn, repeat);
        const to = Math.min(lastColumn, repeat + COLUMNS);
        const sourceX = Math.floor(from - repeat);
        const sourceWidth = Math.ceil(to - repeat) - sourceX;
        const sourceY = Math.floor(firstRow);
        const sourceHeight = Math.ceil(lastRow) - sourceY;
        context.drawImage(
          overview,
          sourceX,
          sourceY,
          sourceWidth,
          sourceHeight,
          toDeviceX(repeat + sourceX),
          toDeviceY(sourceY),
          toDeviceX(repeat + sourceX + sourceWidth) -
            toDeviceX(repeat + sourceX),
          toDeviceY(sourceY + sourceHeight) - toDeviceY(sourceY),
        );
      }

      // Chunks, at the smallest resolution no coarser than the screen.
      let pending = false;
      if (deviceScale > 1.25) {
        const size = Math.min(
          TILE,
          2 ** Math.ceil(Math.log2(deviceScale - 0.01)),
        );
        context.imageSmoothingEnabled = deviceScale < size;
        createdThisFrame = 0;
        const lastChunkRow = Math.min(
          ROWS / CHUNK - 1,
          Math.floor(lastRow / CHUNK),
        );
        for (let row = Math.floor(firstRow / CHUNK); row <= lastChunkRow; row++)
          for (
            let column = Math.floor(firstColumn / CHUNK);
            column * CHUNK < lastColumn;
            column++
          ) {
            const image = chunk(
              size,
              mod(column, COLUMNS / CHUNK),
              row,
              createdThisFrame < CHUNKS_PER_FRAME,
            );
            if (!image) {
              pending = true;
              continue;
            }
            const left = toDeviceX(column * CHUNK);
            const top = toDeviceY(row * CHUNK);
            context.drawImage(
              image,
              left,
              top,
              toDeviceX((column + 1) * CHUNK) - left,
              toDeviceY((row + 1) * CHUNK) - top,
            );
          }
      }

      // A new game's Chart: everything outside its area greyed out, every
      // time the world repeats.
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (optionsRef.current.startChart) {
        context.beginPath();
        context.rect(0, 0, width, height);
        const worldWidth = COLUMNS * view.scale;
        for (const area of chart) {
          const top = (area.y - view.y) * view.scale;
          for (
            let left = (mod(area.x - view.x, COLUMNS) - COLUMNS) * view.scale;
            left < width;
            left += worldWidth
          )
            context.rect(
              left,
              top,
              area.width * view.scale,
              area.height * view.scale,
            );
        }
        context.fillStyle = "rgba(27, 31, 36, 0.72)";
        context.fill("evenodd");
      }

      // Ports: a dot each while their icons are too small to see, and
      // names that fit without covering one another, regular ports first.
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const spots = portSpots();
      if (view.scale < 3)
        for (const { port, left, top } of spots) {
          context.beginPath();
          context.arc(left, top, port.href ? 3 : 2.5, 0, Math.PI * 2);
          context.fillStyle = port.village
            ? "#f2b632"
            : port.href
              ? "#ffffff"
              : "#d9dde3";
          context.strokeStyle = "#1b1f24";
          context.lineWidth = 1;
          context.fill();
          context.stroke();
        }
      const showRegular = view.scale >= 1.2;
      const showSupply = view.scale >= 4;
      if (showRegular) {
        // The page's own font, by its computed name: Astro generates one
        // for each font it serves, and a canvas can't read CSS variables.
        context.font = `600 12px ${getComputedStyle(canvas).fontFamily}`;
        context.textAlign = "center";
        context.textBaseline = "top";
        context.lineJoin = "round";
        const taken: { left: number; right: number; top: number }[] = [];
        const below = view.scale < 3 ? 5 : view.scale + 2;
        for (const { port, left, top } of spots) {
          if (!port.href && !showSupply) continue;
          const half = context.measureText(port.name).width / 2 + 3;
          const y = top + below;
          if (
            taken.some(
              (other) =>
                left - half < other.right &&
                other.left < left + half &&
                Math.abs(other.top - y) < 15,
            )
          )
            continue;
          taken.push({ left: left - half, right: left + half, top: y });
          context.lineWidth = 3;
          context.strokeStyle = "rgba(255, 255, 255, 0.9)";
          context.strokeText(port.name, left, y);
          context.fillStyle = port.village
            ? "#7a4b00"
            : port.href
              ? "#1b1f24"
              : "#5b6370";
          context.fillText(port.name, left, y);
        }
      }

      // The target: a ring around it, every time the world repeats.
      const target = targetRef.current;
      if (target) {
        const top = (target.y - view.y) * view.scale;
        const worldWidth = COLUMNS * view.scale;
        for (
          let left = (mod(target.x - view.x, COLUMNS) - COLUMNS) * view.scale;
          left < width + 40;
          left += worldWidth
        ) {
          if (left < -40) continue;
          context.beginPath();
          context.arc(left, top, Math.max(9, view.scale * 1.6), 0, Math.PI * 2);
          context.lineWidth = 3;
          context.strokeStyle = "#ffffff";
          context.stroke();
          context.lineWidth = 1.5;
          context.strokeStyle = "#d34100";
          context.stroke();
        }
      }

      if (pending) redraw();
    };
    const redraw = () => {
      if (!frame && !disposed) frame = requestAnimationFrame(draw);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const first = width === 0;
      width = rect.width;
      height = rect.height;
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      if (first) reset();
      else {
        clampView();
        redraw();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    // Pointers: drag to pan, pinch to zoom, a tap or click on a port to
    // open its page.
    const pointers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    const local = (event: PointerEvent | WheelEvent | MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const portAt = (x: number, y: number) => {
      let best: { port: MapPort; left: number; top: number } | null = null;
      let bestDistance = view.scale >= 3 ? view.scale * 1.5 : 10;
      for (const spot of portSpots()) {
        const distance = Math.hypot(spot.left - x, spot.top - y);
        if (distance < bestDistance) {
          best = spot;
          bestDistance = distance;
        }
      }
      return best;
    };
    const onPointerDown = (event: PointerEvent) => {
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, local(event));
      if (pointers.size === 1) moved = 0;
    };
    // The latitude and longitude of a point on the map, if it's on it.
    const positionAt = (x: number, y: number) => {
      const row = view.y + y / view.scale;
      return row < 0 || row >= ROWS
        ? null
        : latLong(view.x + x / view.scale, row);
    };
    const onPointerMove = (event: PointerEvent) => {
      const point = local(event);
      const previous = pointers.get(event.pointerId);
      if (event.pointerType === "mouse")
        setPosition(positionAt(point.x, point.y));
      if (!previous) {
        const spot =
          event.pointerType === "mouse" ? portAt(point.x, point.y) : null;
        canvas.style.cursor =
          spot?.port.href || spot?.port.link ? "pointer" : "";
        setHover(spot);
        return;
      }
      if (pointers.size === 1) {
        view.x -= (point.x - previous.x) / view.scale;
        view.y -= (point.y - previous.y) / view.scale;
        moved += Math.hypot(point.x - previous.x, point.y - previous.y);
        pointers.set(event.pointerId, point);
        clampView();
        redraw();
      } else if (pointers.size === 2) {
        const [other] = [...pointers].filter(([id]) => id !== event.pointerId);
        const otherPoint = other![1];
        const before = Math.hypot(
          previous.x - otherPoint.x,
          previous.y - otherPoint.y,
        );
        const after = Math.hypot(
          point.x - otherPoint.x,
          point.y - otherPoint.y,
        );
        pointers.set(event.pointerId, point);
        moved += 10;
        if (before > 0)
          zoomAt(
            (point.x + otherPoint.x) / 2,
            (point.y + otherPoint.y) / 2,
            after / before,
          );
        view.x -= (point.x - previous.x) / 2 / view.scale;
        view.y -= (point.y - previous.y) / 2 / view.scale;
        clampView();
      }
      setHover(null);
    };
    const onPointerUp = (event: PointerEvent) => {
      const point = local(event);
      const wasOnly = pointers.size === 1;
      pointers.delete(event.pointerId);
      if (!wasOnly || moved > 5) return;
      const spot = portAt(point.x, point.y);
      if (event.pointerType !== "mouse")
        setPosition(positionAt(point.x, point.y));
      const target = spot?.port.href ?? spot?.port.link;
      if (target) window.location.href = target;
      else if (spot) setHover(spot);
    };
    const onPointerLeave = (event: PointerEvent) => {
      if (!pointers.size) setHover(null);
      if (event.pointerType === "mouse") setPosition(null);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const point = local(event);
      // A pinch on a trackpad arrives as a wheel event with Ctrl held.
      const speed = event.ctrlKey ? 0.01 : 0.0025;
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      zoomAt(point.x, point.y, Math.exp(-delta * speed));
      setHover(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const step = 80 / view.scale;
      const moves: Record<string, () => void> = {
        ArrowLeft: () => (view.x -= step),
        ArrowRight: () => (view.x += step),
        ArrowUp: () => (view.y -= step),
        ArrowDown: () => (view.y += step),
        "+": () => zoomAt(width / 2, height / 2, 1.5),
        "=": () => zoomAt(width / 2, height / 2, 1.5),
        "-": () => zoomAt(width / 2, height / 2, 1 / 1.5),
        "0": reset,
      };
      const move = moves[event.key];
      if (!move) return;
      event.preventDefault();
      move();
      clampView();
      redraw();
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("keydown", onKeyDown);

    Promise.all([
      fetchBytes(siteUrl("/data/world-map.bin.gz")),
      fetchBytes(siteUrl("/data/world-tiles.bin")),
    ])
      .then(([map, pixels]) => {
        if (disposed) return;
        tiles = map;
        sea = `rgb(${palette[pixels[0]!]!.join(",")})`;

        // The full-size atlas, straight from the palette indices.
        const full = makeCanvas(TILE_COUNT * TILE, TILE);
        const fullContext = full.getContext("2d")!;
        const atlasImage = fullContext.createImageData(full.width, TILE);
        const average: number[][] = [];
        for (let tile = 0; tile < TILE_COUNT; tile++) {
          const sum = [0, 0, 0];
          for (let pixel = 0; pixel < TILE * TILE; pixel++) {
            const colour = palette[pixels[tile * TILE * TILE + pixel]!]!;
            const x = tile * TILE + (pixel % TILE);
            const y = Math.floor(pixel / TILE);
            atlasImage.data.set([...colour, 255], (y * full.width + x) * 4);
            for (let channel = 0; channel < 3; channel++)
              sum[channel]! += colour[channel]!;
          }
          average.push(sum.map((value) => Math.round(value / (TILE * TILE))));
        }
        fullContext.putImageData(atlasImage, 0, 0);
        atlases.set(TILE, full);

        // The overview: one pixel per tile.
        overview = makeCanvas(COLUMNS, ROWS);
        const overviewContext = overview.getContext("2d")!;
        const overviewImage = overviewContext.createImageData(COLUMNS, ROWS);
        for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
          const colour = average[map[cell]!]!;
          overviewImage.data[cell * 4] = colour[0]!;
          overviewImage.data[cell * 4 + 1] = colour[1]!;
          overviewImage.data[cell * 4 + 2] = colour[2]!;
          overviewImage.data[cell * 4 + 3] = 255;
        }
        overviewContext.putImageData(overviewImage, 0, 0);

        setStatus("ready");
        redraw();
      })
      .catch(() => {
        if (!disposed) setStatus("failed");
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <div
      ref={frameRef}
      class={["world-map", covering && "covering"].filter(Boolean).join(" ")}
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-label="World map with every port. Drag to move, scroll or pinch to zoom, or use the arrow keys and + and −."
      />
      {status !== "ready" && (
        <p class="world-map-status">
          {status === "loading"
            ? "Loading the map…"
            : "The map could not load."}
        </p>
      )}
      {hover && (
        <span
          class="world-map-tip"
          style={{ left: `${hover.left}px`, top: `${hover.top}px` }}
        >
          {hover.port.name}
          {!hover.port.href && (
            <span class="muted">
              {hover.port.village ? " · village" : " · supply port"}
            </span>
          )}
        </span>
      )}
      {position && (
        <span class="world-map-position" aria-hidden="true">
          {position}
        </span>
      )}
      <div class="world-map-controls">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => controls.current?.zoomBy(1.6)}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => controls.current?.zoomBy(1 / 1.6)}
        >
          −
        </button>
        <button
          type="button"
          aria-label={homeLabel}
          title={homeLabel}
          onClick={() => controls.current?.reset()}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6" />
            <path d="M2 8h12M8 2c-2.2 2.2-2.2 9.8 0 12M8 2c2.2 2.2 2.2 9.8 0 12" />
          </svg>
        </button>
        <button
          type="button"
          aria-label={expanded ? "Exit full screen" : "Full screen"}
          title={expanded ? "Exit full screen" : "Full screen"}
          aria-pressed={expanded}
          onClick={toggleFullScreen}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            {expanded ? (
              <path d="M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" />
            ) : (
              <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />
            )}
          </svg>
        </button>
      </div>
    </div>
  );
}
