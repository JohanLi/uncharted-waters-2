// @ts-check
import { component, defineMarkdocConfig } from "@astrojs/markdoc/config";

// Every tag declares its attributes, so an unknown tag or a bad attribute
// fails the build.
export default defineMarkdocConfig({
  tags: {
    // One story part, the unit of spoilers: what happens, then a
    // walkthrough tag with the steps.
    part: {
      render: component("./src/components/markdoc/Part.astro"),
      attributes: { section: { type: Number, required: true } },
    },
    walkthrough: {
      render: component("./src/components/markdoc/Walkthrough.astro"),
    },
    // Event art from the current main character's story.
    event: {
      render: component("./src/components/markdoc/Event.astro"),
      selfClosing: true,
      attributes: { image: { type: Number, required: true } },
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
    note: {
      render: component("./src/components/markdoc/Note.astro"),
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
