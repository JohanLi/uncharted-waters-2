import { useEffect, useState } from "preact/hooks";
import type { ComponentType } from "preact";
import type { MapPort, Target } from "./WorldMap";
import "./MapSheet.css";

// The world map in a sheet beside the page. A click on a link to the world
// map page (/world-map?port=…, ?village=…, ?at=…) opens it here instead,
// ringed on that place, and another such click moves it; the table stays
// in view. Everything shows: ports, supply ports, and villages. A click
// with a modifier key, or a middle click, still follows the link, and the
// map's code and data load only when the sheet first opens.

const EVERYTHING = {
  supplyPorts: true,
  unknownPorts: true,
  startChart: false,
  villages: true,
};

type Loaded = {
  WorldMap: ComponentType<Record<string, unknown>>;
  targetFrom: (
    params: URLSearchParams,
    ports: MapPort[],
    villages: MapPort[],
  ) => Target | undefined;
};

export default function MapSheet({
  ports,
  villages,
  palette,
}: {
  ports: MapPort[];
  villages: MapPort[];
  palette: number[][];
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [link, setLink] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = (event.target as Element).closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || url.pathname !== "/world-map")
        return;
      if (!url.search || anchor.closest(".map-sheet")) return;
      event.preventDefault();
      setLink(url.pathname + url.search);
      if (!loaded)
        void import("./WorldMap").then((module) =>
          setLoaded({
            WorldMap: module.default as unknown as Loaded["WorldMap"],
            targetFrom: module.targetFrom,
          }),
        );
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [loaded]);

  // While open on a wide screen, the page moves over to make room, so the
  // links under the sheet can still be clicked.
  useEffect(() => {
    document.documentElement.classList.toggle("map-sheet-open", !!link);
  }, [link]);

  // Escape closes the sheet, unless the map is full screen.
  useEffect(() => {
    if (!link) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.fullscreenElement) setLink(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [link]);

  if (!link) return null;
  const target = loaded?.targetFrom(
    new URLSearchParams(link.slice(link.indexOf("?"))),
    ports,
    villages,
  );
  const WorldMap = loaded?.WorldMap;
  return (
    <aside class="map-sheet" aria-label="World map">
      <header class="map-sheet-head">
        <strong>{target?.name ?? "World map"}</strong>
        <a href={link}>Open the World map page</a>
        <button
          type="button"
          class="map-sheet-close"
          aria-label="Close the map"
          title="Close"
          onClick={() => setLink(null)}
        >
          ✕
        </button>
      </header>
      <div class="map-sheet-body">
        {WorldMap ? (
          <WorldMap
            ports={ports}
            villages={villages}
            palette={palette}
            options={EVERYTHING}
            place={target}
          />
        ) : (
          <p class="map-sheet-loading">Loading the map…</p>
        )}
      </div>
    </aside>
  );
}
