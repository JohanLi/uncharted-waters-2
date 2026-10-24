import { useState } from "preact/hooks";
import WorldMap, {
  addressWantsVillage,
  targetFrom,
  type MapArea,
  type MapOptions,
  type MapPort,
} from "./WorldMap";

// The world map page's map. It shows the world as a new game's Chart does
// until the reader asks for the whole world, a choice remembered across
// visits; on the whole world, a switch adds the villages. An address that
// names a port, village, or place (?port=, ?village=, ?at=), so other pages
// can link to a spot on it, opens the whole world without changing the
// remembered choice; a village turns villages on.

const STORAGE_KEY = "world-map";

function remembered(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "whole";
  } catch {
    return false;
  }
}

function remember(whole: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, whole ? "whole" : "start");
  } catch {}
}

export default function WorldMapExplorer({
  ports,
  palette,
  chart,
  villages,
}: {
  ports: MapPort[];
  palette: number[][];
  chart: MapArea[];
  villages: MapPort[];
}) {
  const [whole, setWhole] = useState(
    () =>
      targetFrom(
        new URLSearchParams(window.location.search),
        ports,
        villages,
      ) !== undefined || remembered(),
  );
  const [showVillages, setShowVillages] = useState(addressWantsVillage);
  const options: MapOptions = {
    supplyPorts: true,
    unknownPorts: true,
    startChart: !whole,
    villages: whole && showVillages,
  };
  return (
    <div class="world-map-explorer">
      <p class="world-map-switches">
        <button
          type="button"
          class="toggle"
          onClick={() => {
            setWhole(!whole);
            remember(!whole);
          }}
        >
          {whole ? "Show only the start" : "Show the whole world"}
        </button>
        {whole && (
          <label>
            <input
              type="checkbox"
              checked={showVillages}
              onChange={(event) => setShowVillages(event.currentTarget.checked)}
            />
            Villages
          </label>
        )}
      </p>
      <WorldMap
        ports={ports}
        palette={palette}
        fromAddress
        options={options}
        chart={chart}
        villages={villages}
      />
    </div>
  );
}
