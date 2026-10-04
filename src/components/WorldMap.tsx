import { useEffect, useRef, useState } from "preact/hooks";
import "./WorldMap.css";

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
/** A focused port's zoom: its region in view, its icon just visible. */
const FOCUS_SCALE = 3;
/** Chunks rendered per frame, so panning stays smooth while they fill in. */
const CHUNKS_PER_FRAME = 6;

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
  focus,
  compact = false,
}: {
  ports: MapPort[];
  /** The 16 colours, as [red, green, blue]. */
  palette: number[][];
  /** A port to start on, zoomed in and ringed, instead of the whole world. */
  focus?: MapPort;
  /** A smaller map, as a locator on a page. */
  compact?: boolean;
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
  } | null>(null);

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
    // The whole world, centred on the Atlantic, or the focused port and
    // its surroundings.
    const reset = () => {
      if (focus) {
        view.scale = FOCUS_SCALE;
        clampView();
        view.x = focus.x + 1 - width / view.scale / 2;
        view.y = focus.y + 1 - height / view.scale / 2;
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
      const key = `${size}:${column}:${row}`;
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
          const tile =
            tiles![(row * CHUNK + y) * COLUMNS + column * CHUNK + x]!;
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
    const portSpots = () => {
      const spots: { port: MapPort; left: number; top: number }[] = [];
      const worldWidth = COLUMNS * view.scale;
      for (const port of ports) {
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

      // Ports: a dot each while their icons are too small to see, and
      // names that fit without covering one another, regular ports first.
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const spots = portSpots();
      if (view.scale < 3)
        for (const { port, left, top } of spots) {
          context.beginPath();
          context.arc(left, top, port.href ? 3 : 2, 0, Math.PI * 2);
          context.fillStyle = port.href ? "#ffffff" : "#d9dde3";
          context.strokeStyle = "#1b1f24";
          context.lineWidth = 1;
          context.fill();
          context.stroke();
        }
      const showRegular = view.scale >= 1.2;
      const showSupply = view.scale >= 4;
      if (showRegular) {
        context.font = "600 12px Figtree, system-ui, sans-serif";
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
          context.fillStyle = port.href ? "#1b1f24" : "#5b6370";
          context.fillText(port.name, left, y);
        }
      }

      // The focused port: a ring around its icon.
      if (focus)
        for (const { port, left, top } of spots) {
          if (port.name !== focus.name) continue;
          context.beginPath();
          context.arc(left, top, Math.max(9, view.scale * 1.6), 0, Math.PI * 2);
          context.lineWidth = 3;
          context.strokeStyle = "#ffffff";
          context.stroke();
          context.lineWidth = 1.5;
          context.strokeStyle = "#d34100";
          context.stroke();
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
        canvas.style.cursor = spot?.port.href ? "pointer" : "";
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
      if (spot?.port.href) window.location.href = spot.port.href;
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
      fetchBytes("/data/world-map.bin.gz"),
      fetchBytes("/data/world-tiles.bin"),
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
      class={["world-map", compact && "compact", covering && "covering"]
        .filter(Boolean)
        .join(" ")}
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
          {!hover.port.href && <span class="muted"> · supply port</span>}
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
          aria-label={focus ? `Back to ${focus.name}` : "Show the whole world"}
          title={focus ? `Back to ${focus.name}` : "Show the whole world"}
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
