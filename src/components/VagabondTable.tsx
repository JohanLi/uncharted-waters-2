import { useState } from "preact/hooks";
import "./VagabondTable.css";

// The vagabonds as one sortable table, filtered by nation and skill. Each
// group (permanent, temporary) keeps its own section of rows; sorting
// applies within each. Rendered on the server too, so the full table is in
// the HTML without JavaScript.

export interface VagabondRow {
  name: string;
  portrait: string;
  nation: string;
  port: string;
  building: string;
  wanders: boolean;
  stats: Record<StatKey, number>;
  skills: string[];
}

export interface VagabondGroup {
  title: string;
  rows: VagabondRow[];
}

type StatKey =
  | "leadership"
  | "seamanship"
  | "knowledge"
  | "intuition"
  | "courage"
  | "charm"
  | "swordplay"
  | "navigation"
  | "battle";

// Columns in the game's order, abbreviated with the full name as a tooltip.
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

const SKILLS = [
  "Celestial Navigation",
  "Cartography",
  "Gunnery",
  "Accounting",
  "Negotiation",
];

// Only the attributes and levels sort: they answer "who's best at this?".
interface Sort {
  key: StatKey;
  descending: boolean;
}

export default function VagabondTable({
  groups,
  nations,
}: {
  groups: VagabondGroup[];
  nations: string[];
}) {
  const [nation, setNation] = useState("");
  const [skill, setSkill] = useState("");
  const [sort, setSort] = useState<Sort | null>(null);

  const shown = (row: VagabondRow) =>
    (!nation || row.nation === nation) &&
    (!skill || row.skills.includes(skill));
  const ordered = (rows: VagabondRow[]) => {
    const kept = rows.filter(shown);
    if (!sort) return kept;
    return [...kept].sort((a, b) => {
      const order = a.stats[sort.key] - b.stats[sort.key];
      return sort.descending ? -order : order;
    });
  };

  // Each click on a header cycles: highest first, lowest first, then back
  // to the default order (by nation, then name).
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
  // A faint ↕ marks a sortable column at rest; ▼ or ▲ when sorted by it.
  const header = (key: StatKey, label: string, title?: string, cls = "") => (
    <th scope="col" class={cls} aria-sort={ariaSort(key)}>
      <button type="button" onClick={() => sortBy(key)} title={title}>
        {label}
        <span
          class={sort?.key === key ? "arrow active" : "arrow"}
          aria-hidden="true"
        >
          {sort?.key === key ? (sort.descending ? "▼" : "▲") : "↕"}
        </span>
      </button>
    </th>
  );

  const total = groups.reduce((n, group) => n + group.rows.length, 0);
  const count = groups.reduce(
    (n, group) => n + group.rows.filter(shown).length,
    0,
  );

  return (
    <div class="vagabonds">
      <div class="filters">
        <label>
          Nation
          <select
            value={nation}
            onChange={(e) => setNation(e.currentTarget.value)}
          >
            <option value="">All</option>
            {nations.map((n) => (
              <option value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Skill
          <select
            value={skill}
            onChange={(e) => setSkill(e.currentTarget.value)}
          >
            <option value="">Any</option>
            {SKILLS.map((s) => (
              <option value={s}>{s}</option>
            ))}
          </select>
        </label>
        <span class="count" aria-live="polite">
          {count === total
            ? `${total} vagabonds`
            : `${count} of ${total} vagabonds`}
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
              <th scope="col" class="text">
                Nation
              </th>
              <th scope="col" class="text">
                Found in
              </th>
              {STATS.map(([key, label, title]) =>
                header(key, label, title, "num"),
              )}
              <th scope="col" class="text skills-col">
                Skills
              </th>
            </tr>
          </thead>
          {groups.map((group) => {
            const rows = ordered(group.rows);
            return (
              <tbody>
                <tr class="group">
                  <th scope="rowgroup" colSpan={STATS.length + 5}>
                    {group.title}
                  </th>
                </tr>
                {rows.length === 0 ? (
                  <tr>
                    <td class="empty" colSpan={STATS.length + 5}>
                      None match these filters.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr>
                      <td class="portrait-col">
                        <img
                          src={row.portrait}
                          alt=""
                          width={64}
                          height={80}
                          loading="lazy"
                        />
                      </td>
                      <th scope="row" class="text name">
                        {row.name}
                      </th>
                      <td class="text">{row.nation}</td>
                      {/* The port, with the building and any wandering
                          under it. */}
                      <td class="text found">
                        <span class="port">{row.port}</span>
                        <span class="building">
                          {row.building}
                          {row.wanders && <span class="wanders">wanders</span>}
                        </span>
                      </td>
                      {STATS.map(([key]) => (
                        <td class="num">{row.stats[key]}</td>
                      ))}
                      <td class="text skills-col">
                        {row.skills.length ? row.skills.join(", ") : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            );
          })}
        </table>
      </div>
    </div>
  );
}
