import { useState } from "preact/hooks";
import WorldMap, {
  addressWantsVillage,
  type MapArea,
  type MapOptions,
  type MapPort,
} from "./WorldMap";

// The world map page's map: switches for what it shows, above the map. It
// starts on the port, village, or place the address names (?port=,
// ?village=, ?at=), so other pages can link to a spot on it; a village
// turns villages on.

const SWITCHES: { key: keyof MapOptions; label: string }[] = [
  { key: "supplyPorts", label: "Supply ports" },
  { key: "villages", label: "Villages" },
  { key: "unknownPorts", label: "Ports unknown at the start" },
  { key: "startChart", label: "Only the area charted at the start" },
];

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
  const [options, setOptions] = useState<MapOptions>(() => ({
    supplyPorts: true,
    unknownPorts: true,
    startChart: false,
    villages: addressWantsVillage(),
  }));
  return (
    <div class="world-map-explorer">
      <fieldset class="world-map-switches">
        <legend class="visually-hidden">Show on the map</legend>
        {SWITCHES.map(({ key, label }) => (
          <label
            class={
              options.startChart && key !== "startChart" ? "off" : undefined
            }
          >
            <input
              type="checkbox"
              checked={options[key]}
              // A new game's Chart decides these itself.
              disabled={options.startChart && key !== "startChart"}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                setOptions((current) => ({ ...current, [key]: checked }));
              }}
            />
            {label}
          </label>
        ))}
      </fieldset>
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
