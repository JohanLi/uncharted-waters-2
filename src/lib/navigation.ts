import { getCollection } from "astro:content";
import { EVERY_PORT_BUILDINGS, byNationThenName, sailors } from "./data";
import { pageUrl, url } from "./site";

// The site's navigation: four groups of sections, each section with its
// pages. The header's group menus list them all; a page's section pages are
// the header's second row, the section bar. URLs stay two levels deep (/buildings/market):
// the groups exist only here.
export interface NavPage {
  title: string;
  href: string;
}
export interface NavSection extends NavPage {
  pages: NavPage[];
  /** The pages split into labelled lists side by side in the header menu,
   * for a section too long for one. */
  menuGroups?: { title: string; pages: NavPage[] }[];
  /** Whether a page shows its section's pages in the section bar (not for
   * 100 ports). */
  tabs: boolean;
}
export interface NavGroup {
  title: string;
  /** A page for the whole group, listed first in its menu. Sections that
   * share its page show their titles as plain labels, not links to it. */
  overview?: NavPage;
  sections: NavSection[];
}

export async function navigation(): Promise<NavGroup[]> {
  const guides = await getCollection("guides");
  const buildings = (await getCollection("buildings")).sort(
    (a, b) => a.data.order - b.data.order,
  );
  // In the site's nation order, as everywhere else.
  const mains = (await getCollection("mainCharacters")).sort((a, b) =>
    byNationThenName(sailors[a.data.sailor]!, sailors[b.data.sailor]!),
  );

  const guide = (id: string): NavSection => {
    const entry = guides.find((other) => other.id === id);
    if (!entry) throw new Error(`No guide page ${id}`);
    return {
      title: entry.data.title,
      href: pageUrl(id),
      tabs: true,
      pages: guides
        .filter(
          (other) =>
            other.id.startsWith(`${id}/`) &&
            !other.id.slice(id.length + 1).includes("/"),
        )
        .sort((a, b) => a.data.order - b.data.order)
        .map((page) => ({ title: page.data.title, href: pageUrl(page.id) })),
    };
  };
  const buildingPage = (entry: (typeof buildings)[number]): NavPage => ({
    title: entry.data.title,
    href: url(`/buildings/${entry.id}`),
  });
  const inEveryPort = (entry: (typeof buildings)[number]) =>
    EVERY_PORT_BUILDINGS.includes(entry.data.ids[0]!);
  const page = (title: string, href: string): NavSection => ({
    title,
    href,
    tabs: false,
    pages: [],
  });

  return [
    {
      title: "Characters",
      overview: { title: "All characters", href: url("/characters") },
      sections: [
        {
          title: "Main characters",
          href: url("/characters"),
          tabs: true,
          pages: mains.map((entry) => ({
            title: entry.data.title,
            href: url(`/characters/${entry.id}`),
          })),
        },
        {
          title: "Everyone else",
          href: url("/characters"),
          tabs: true,
          // Alphabetical, as on the Characters page.
          pages: [
            {
              title: "Fleet captains",
              href: url("/characters/fleet-captains"),
            },
            {
              title: "Generated sailors",
              href: url("/characters/generated-sailors"),
            },
            {
              title: "Scholars and collectors",
              href: url("/characters/scholars-and-collectors"),
            },
            { title: "Vagabonds", href: url("/characters/vagabonds") },
            { title: "Waitresses", href: url("/characters/waitresses") },
          ],
        },
      ],
    },
    {
      // The pages to look things up in, as on the home page.
      title: "Reference",
      sections: [
        page("World map", url("/world-map")),
        page("Ports", url("/ports")),
        page("Ships", url("/ships")),
        page("Items", url("/items")),
        page("Discoveries", url("/exploration/discoveries")),
        {
          title: "Buildings",
          href: url("/buildings"),
          tabs: true,
          pages: buildings.map(buildingPage),
          // Split as on the Buildings page.
          menuGroups: [
            {
              title: "In every port",
              pages: buildings.filter(inEveryPort).map(buildingPage),
            },
            {
              title: "In some ports",
              pages: buildings
                .filter((entry) => !inEveryPort(entry))
                .map(buildingPage),
            },
          ],
        },
      ],
    },
    {
      // The guides, grouped as in the home page's Learn section.
      title: "Sailing",
      sections: [guide("at-sea"), guide("battle"), guide("fleet")],
    },
    {
      title: "Getting ahead",
      sections: [
        guide("strategy"),
        guide("trade"),
        guide("nations"),
        guide("progression"),
        guide("exploration"),
      ],
    },
  ];
}

/** Whether `path` is `href` or a page under it. */
const within = (path: string, href: string) =>
  path === href || path.startsWith(`${href}/`);

/** The group a path belongs to, for highlighting its menu. */
export const groupOf = (groups: NavGroup[], path: string) =>
  groups.find((group) =>
    group.sections.some(
      (section) =>
        within(path, section.href) ||
        section.pages.some((page) => page.href === path),
    ),
  );

/** The section whose pages a page's section bar shows: the one listing it, or the one it
 * heads; none for a section with no pages or too many. */
export const sectionOf = (groups: NavGroup[], path: string) => {
  const sections = groups.flatMap((group) => group.sections);
  const heads = sections.filter(
    (other) => other.href === path && other.pages.length > 0,
  );
  const section =
    sections.find((other) => other.pages.some((page) => page.href === path)) ??
    // A page heading two sections (/characters) lists them itself.
    (heads.length === 1 ? heads[0] : undefined);
  return section?.tabs ? section : undefined;
};
