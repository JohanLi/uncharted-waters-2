import { useState } from "preact/hooks";
import "./SailorTable.css";

// A table of sailors, shared by the vagabonds and fleet captains pages:
// portrait, name, the page's own text columns, the seven attributes, and the
// two levels. Rows come in sections, optionally split into sub-sections
// (each sorted on its own), and the page
// chooses its filters. Only the attributes and levels sort: they answer
// "who's best at this?". Rendered on the server too, so the full table is in
// the HTML without JavaScript.

export type StatKey =
  | "leadership"
  | "seamanship"
  | "knowledge"
  | "intuition"
  | "courage"
  | "charm"
  | "swordplay"
  | "navigation"
  | "battle";

/** A text column after the name, e.g. "Found in" or "Ships". */
export interface TextColumn {
  key: string;
  label: string;
  /** Where the column goes: before the stats (default) or after them. */
  after?: boolean;
  /** Text that may wrap onto more lines. */
  wrap?: boolean;
  /** Smaller, muted text, for long lists. */
  muted?: boolean;
}

/** A row's anchor, as the site slugs names: "Luka Ullman" → "luka-ullman"
 * (lib/data's slug, kept here so the client bundle doesn't import the data). */
const anchorOf = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A text cell: a main line, and an optional smaller line and tag under it. */
export interface Cell {
  text: string;
  /** Where the main line links to, e.g. a port's page. */
  href?: string;
  sub?: string;
  tag?: string;
}

export interface SailorRow {
  name: string;
  /** A tag under the name, e.g. "generated". */
  nameTag?: string;
  portrait: string;
  cells: Record<string, Cell>;
  stats: Record<StatKey, number>;
  /** The values each filter matches against (a list matches any). */
  filters: Record<string, string | string[]>;
}

/** A section of rows, optionally split into titled sub-sections. */
export interface SailorGroup {
  title: string;
  rows?: SailorRow[];
  subgroups?: { title: string; rows: SailorRow[] }[];
}

const allRows = (group: SailorGroup) =>
  group.subgroups
    ? group.subgroups.flatMap((subgroup) => subgroup.rows)
    : (group.rows ?? []);

export interface Filter {
  key: string;
  label: string;
  /** The label of the "no filter" choice, e.g. "All" or "Any". */
  any: string;
  options: string[];
}

// Stat columns in the game's order, abbreviated with the full name as a
// tooltip.
const STATS: [StatKey, string, string][] = [
  ["leadership", "Lead", "Leadership"],
  ["seamanship", "Sea", "Seamanship"],
  ["knowledge", "Know", "Knowledge"],
  ["intuition", "Intu", "Intuition"],
  ["courage", "Cour", "Courage"],
  ["charm", "Charm", "Charm"],
  ["swordplay", "Sword", "Swordplay"],
  ["navigation", "Nav", "Navigation Level"],
  ["battle", "Bat", "Battle Level"],
];

interface Sort {
  key: StatKey;
  descending: boolean;
}

export default function SailorTable({
  groups,
  columns,
  filters,
  noun,
}: {
  groups: SailorGroup[];
  columns: TextColumn[];
  filters: Filter[];
  /** What the rows are, for the count: "vagabonds", "captains". */
  noun: string;
}) {
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<Sort | null>(null);

  const shown = (row: SailorRow) =>
    filters.every(({ key }) => {
      const want = chosen[key];
      const have = row.filters[key];
      return (
        !want || (Array.isArray(have) ? have.includes(want) : have === want)
      );
    });
  const ordered = (rows: SailorRow[]) => {
    const kept = rows.filter(shown);
    if (!sort) return kept;
    return [...kept].sort((a, b) => {
      const order = a.stats[sort.key] - b.stats[sort.key];
      return sort.descending ? -order : order;
    });
  };

  // Each click on a header cycles: highest first, lowest first, then back
  // to the page's default order.
  const sortBy = (key: StatKey) =>
    setSort((current) =>
      current?.key !== key
        ? { key, descending: true }
        : current.descending
          ? { key, descending: false }
          : null,
    );
  const ariaSort = (key: StatKey) =>
    sort?.key === key ? (sort.descending ? "descending" : "ascending") : "none";

  const before = columns.filter((column) => !column.after);
  const after = columns.filter((column) => column.after);
  const span = 2 + columns.length + STATS.length;
  const total = groups.reduce((n, group) => n + allRows(group).length, 0);
  const count = groups.reduce(
    (n, group) => n + allRows(group).filter(shown).length,
    0,
  );

  const textHeader = (column: TextColumn) => (
    <th
      scope="col"
      class={["text", column.wrap && "wrap", column.muted && "muted"]
        .filter(Boolean)
        .join(" ")}
    >
      {column.label}
    </th>
  );
  const textCell = (column: TextColumn, row: SailorRow) => {
    const cell = row.cells[column.key];
    return (
      <td
        class={["text", column.wrap && "wrap", column.muted && "muted"]
          .filter(Boolean)
          .join(" ")}
      >
        {cell && (
          <>
            <span class="main">
              {cell.href ? <a href={cell.href}>{cell.text}</a> : cell.text}
            </span>
            {(cell.sub || cell.tag) && (
              <span class="sub">
                {cell.sub}
                {cell.tag && <span class="tag">{cell.tag}</span>}
              </span>
            )}
          </>
        )}
      </td>
    );
  };

  return (
    <div class="sailor-table">
      <div class="filters">
        {filters.map((filter) => (
          <label>
            {filter.label}
            <select
              value={chosen[filter.key] ?? ""}
              onChange={(e) =>
                setChosen({ ...chosen, [filter.key]: e.currentTarget.value })
              }
            >
              <option value="">{filter.any}</option>
              {filter.options.map((option) => (
                <option value={option}>{option}</option>
              ))}
            </select>
          </label>
        ))}
        <span class="count" aria-live="polite">
          {count === total
            ? `${total} ${noun}`
            : `${count} of ${total} ${noun}`}
        </span>
      </div>

      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col" class="portrait-col">
                <span class="visually-hidden">Portrait</span>
              </th>
              <th scope="col" class="text">
                Name
              </th>
              {before.map(textHeader)}
              {STATS.map(([key, label, title]) => (
                <th scope="col" class="num" aria-sort={ariaSort(key)}>
                  {/* A faint ↕ marks a sortable column at rest; ▼ or ▲ when
                      sorted by it. */}
                  <button
                    type="button"
                    onClick={() => sortBy(key)}
                    title={title}
                  >
                    {label}
                    <span
                      class={sort?.key === key ? "arrow active" : "arrow"}
                      aria-hidden="true"
                    >
                      {sort?.key === key ? (sort.descending ? "▼" : "▲") : "↕"}
                    </span>
                  </button>
                </th>
              ))}
              {after.map(textHeader)}
            </tr>
          </thead>
          {groups.map((group) => {
            // Sub-sections with no matching rows are left out entirely.
            const sections = (
              group.subgroups ?? [{ title: "", rows: group.rows ?? [] }]
            )
              .map((section) => ({ ...section, rows: ordered(section.rows) }))
              .filter((section) => section.rows.length > 0);
            // A section with nothing to show is left out too.
            if (sections.length === 0) return null;
            return (
              <tbody>
                <tr class="group">
                  <th scope="rowgroup" colSpan={span}>
                    {group.title}
                  </th>
                </tr>
                {sections.map((section) => (
                  <>
                    {section.title && (
                      <tr class="subgroup">
                        <th scope="rowgroup" colSpan={span}>
                          {section.title}
                        </th>
                      </tr>
                    )}
                    {section.rows.map((row) => (
                      <tr id={anchorOf(row.name)}>
                        <td class="portrait-col">
                          <img
                            class="pixel"
                            src={row.portrait}
                            alt=""
                            width={64}
                            height={80}
                            loading="lazy"
                          />
                        </td>
                        <th scope="row" class="text name">
                          <span class="main">{row.name}</span>
                          {row.nameTag && (
                            <span class="sub">
                              <span class="tag name-tag">{row.nameTag}</span>
                            </span>
                          )}
                        </th>
                        {before.map((column) => textCell(column, row))}
                        {STATS.map(([key]) => (
                          <td class="num">{row.stats[key]}</td>
                        ))}
                        {after.map((column) => textCell(column, row))}
                      </tr>
                    ))}
                  </>
                ))}
              </tbody>
            );
          })}
          {count === 0 && (
            <tbody>
              <tr>
                <td class="empty" colSpan={span}>
                  None match these filters.
                </td>
              </tr>
            </tbody>
          )}
        </table>
      </div>
    </div>
  );
}
