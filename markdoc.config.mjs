// @ts-check
import { component, defineMarkdocConfig } from "@astrojs/markdoc/config";

// Every tag declares its attributes, so an unknown tag or a bad attribute
// fails the build.
export default defineMarkdocConfig({
  nodes: {
    // Tables scroll sideways on a narrow screen (see the component).
    table: {
      render: component("./src/components/markdoc/Table.astro"),
    },
  },
  tags: {
    // One story part, the unit of spoilers: what happens, then a
    // walkthrough tag with the steps. `events` picks the story's event art
    // shown beside it, by image number.
    part: {
      render: component("./src/components/markdoc/Part.astro"),
      attributes: {
        section: { type: Number, required: true },
        events: { type: Array },
      },
    },
    walkthrough: {
      render: component("./src/components/markdoc/Walkthrough.astro"),
    },
    // An internal link by page path, e.g. page="progression/fame".
    link: {
      render: component("./src/components/markdoc/Link.astro"),
      attributes: {
        page: { type: String, required: true },
        anchor: { type: String },
      },
    },
    // Story details, hidden while spoilers are hidden.
    spoiler: {
      render: component("./src/components/markdoc/Spoiler.astro"),
      attributes: { label: { type: String, required: true } },
    },
    // The catalogue of all 98 possible discoveries.
    discoveries: {
      render: component("./src/components/markdoc/Discoveries.astro"),
      selfClosing: true,
    },
    // The 13 market areas: their ports, and their goods by the Economy each
    // needs.
    markets: {
      render: component("./src/components/markdoc/Markets.astro"),
      selfClosing: true,
    },
    // Several tables with the same columns, up to four, lined up: `widths` is
    // each column's width in rem.
    "aligned-tables": {
      render: component("./src/components/markdoc/AlignedTables.astro"),
      attributes: { widths: { type: Array, required: true } },
    },
    // A detail most readers can skip, placed inline right after the
    // sentence it qualifies: in the margin on wide screens, behind a marker
    // on narrow ones.
    sidenote: {
      render: component("./src/components/markdoc/Sidenote.astro"),
    },
    // A tip, or a warning about something easy to miss that costs the
    // player.
    // The ten kinds of goods and the goods of each.
    "goods-kinds": {
      render: component("./src/components/markdoc/GoodsKinds.astro"),
      selfClosing: true,
    },
    // The eleven shipyard groups: their ports, and their ships by the
    // Industry each needs.
    "shipyard-groups": {
      render: component("./src/components/markdoc/ShipyardGroups.astro"),
      selfClosing: true,
    },
    // The ten figureheads with their pictures, Economy, and price.
    figureheads: {
      render: component("./src/components/markdoc/Figureheads.astro"),
      selfClosing: true,
    },
    // The six nations and the pirates: capitals, rulers, and allied ports.
    powers: {
      render: component("./src/components/markdoc/Powers.astro"),
      selfClosing: true,
    },
    // The summer and winter winds and the currents over the world map.
    "wind-map": {
      render: component("./src/components/markdoc/WindMap.astro"),
      selfClosing: true,
    },
    // One ship's speed by ship, crew, load, captain, and wind.
    "speed-calculator": {
      render: component("./src/components/markdoc/SpeedCalculator.astro"),
      selfClosing: true,
    },
    // A supply's icon, before its name in the Harbor's Supply table.
    "supply-icon": {
      render: component("./src/components/markdoc/SupplyIcon.astro"),
      attributes: {
        name: {
          type: String,
          required: true,
          matches: ["water", "food", "lumber", "shot"],
        },
      },
      selfClosing: true,
    },
    // The forty sea event tiles, named.
    "sea-events": {
      render: component("./src/components/markdoc/SeaEventMap.astro"),
      selfClosing: true,
    },
    // The regions where Storm, No Wind, and Fog can begin.
    "weather-map": {
      render: component("./src/components/markdoc/WeatherMap.astro"),
      selfClosing: true,
    },
    // A paragraph about a storm, rats, scurvy, a game over at sea, or a lost
    // battle with the game's picture for it beside it.
    // Fleet Info's formation of ten ships.
    "fleet-formation": {
      render: component("./src/components/markdoc/FleetFormation.astro"),
    },
    // The duel screen at sea and inside a building.
    "duel-screens": {
      render: component("./src/components/markdoc/DuelScreens.astro"),
    },
    "event-picture": {
      render: component("./src/components/markdoc/EventPicture.astro"),
      attributes: {
        name: {
          type: String,
          required: true,
          matches: ["storm", "rats", "scurvy", "game-over", "defeat"],
        },
        // The picture alone, with its text as a caption below.
        stacked: { type: Boolean },
      },
    },
    // The Info menu's Chart at the start, as far as ships reach, and whole.
    "chart-states": {
      render: component("./src/components/markdoc/ChartStates.astro"),
      selfClosing: true,
    },
    // The Pubs' drinks: price per bottle and the ports serving each.
    "pub-drinks": {
      render: component("./src/components/markdoc/PubDrinks.astro"),
      selfClosing: true,
    },
    note: {
      render: component("./src/components/markdoc/Note.astro"),
      attributes: {
        kind: { type: String, matches: ["tip", "warning"], default: "tip" },
      },
    },
    // A "Main article" pointer to the page that owns a topic.
    main: {
      render: component("./src/components/markdoc/Main.astro"),
      selfClosing: true,
      attributes: {
        page: { type: String, required: true },
        anchor: { type: String },
        title: { type: String },
      },
    },
  },
});
