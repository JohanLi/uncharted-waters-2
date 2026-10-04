import { getCollection } from "astro:content";
import { byNationThenName, sailors } from "./data";

// The site's navigation: four groups of sections, each section with its
// pages. The header's group menus list them all; a page's section pages are
// the tabs under its title. URLs stay two levels deep (/buildings/market):
// the groups exist only here.
export interface NavPage {
  title: string;
  href: string;
}
export interface NavSection extends NavPage {
  /** The first tab's label, for the section's own page; its title if unset. */
  overview?: string;
  pages: NavPage[];
  /** Whether a page shows its section's pages as tabs (not for 100 ports). */
  tabs: boolean;
}
export interface NavGroup {
  title: string;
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
      href: `/${id}`,
      tabs: true,
      pages: guides
        .filter(
          (other) =>
            other.id.startsWith(`${id}/`) &&
            !other.id.slice(id.length + 1).includes("/"),
        )
        .sort((a, b) => a.data.order - b.data.order)
        .map((page) => ({ title: page.data.title, href: `/${page.id}` })),
    };
  };
  const page = (title: string, href: string): NavSection => ({
    title,
    href,
    tabs: false,
    pages: [],
  });

  return [
    {
      title: "Characters",
      sections: [
        {
          title: "Main characters",
          href: "/characters",
          overview: "Characters",
          tabs: true,
          pages: mains.map((entry) => ({
            title: entry.data.title,
            href: `/characters/${entry.id}`,
          })),
        },
        {
          title: "Everyone else",
          href: "/characters",
          overview: "Characters",
          tabs: true,
          pages: [
            { title: "Vagabonds", href: "/characters/vagabonds" },
            {
              title: "Generated sailors",
              href: "/characters/generated-sailors",
            },
            {
              title: "Scholars and collectors",
              href: "/characters/scholars-and-collectors",
            },
            { title: "Fleet captains", href: "/characters/fleet-captains" },
            { title: "Waitresses", href: "/characters/waitresses" },
          ],
        },
      ],
    },
    {
      title: "World",
      sections: [
        page("Ports", "/ports"),
        {
          title: "Buildings",
          href: "/buildings",
          tabs: true,
          pages: buildings.map((entry) => ({
            title: entry.data.title,
            href: `/buildings/${entry.id}`,
          })),
        },
        guide("nations"),
        guide("exploration"),
      ],
    },
    {
      title: "Sailing",
      sections: [
        guide("at-sea"),
        guide("battle"),
        guide("fleet"),
        page("Ships", "/ships"),
      ],
    },
    {
      title: "Getting ahead",
      sections: [
        guide("getting-started"),
        guide("trade"),
        guide("progression"),
        page("Items", "/items"),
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

/** The section whose tabs a page shows: the one listing it, or the one it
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
