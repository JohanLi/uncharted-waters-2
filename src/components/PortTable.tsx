import { useState } from "preact/hooks";
import {
  matchesSearch,
  setPortSearch,
  usePortSearch,
} from "../lib/port-search";
import "./SailorTable.css";
import "./PortTable.css";

// Every regular port in one table, in a section per region and in the game's own
// port order within each: name, where it is (a link to the world map), allied nation, Economy and Industry
// (the two that sort, within each section),
// the Market's specialty, and the buildings not every port has. A name
// search, which the supply ports' table below follows too, and filters for
// region, nation, and building. Rendered on the server too, so the full
// table is in the HTML without JavaScript.

export interface PortRow {
  name: string;
  href: string;
  /** Latitude and longitude, and the world map centred on the port. */
  where: string;
  mapHref: string;
  region: string;
  /** The nation the port is allied with, or "Neutral". */
  ally: string;
  economy: number;
  industry: number;
  specialty: string;
  /** The buildings not every port has. */
  buildings: string[];
}

type SortKey = "economy" | "industry";
interface Sort {
  key: SortKey;
  descending: boolean;
}

export default function PortTable({
  groups,
  regions,
  nations,
  buildings,
  supplyPorts,
}: {
  groups: { title: string; rows: PortRow[] }[];
  regions: string[];
  nations: string[];
  buildings: string[];
  /** The supply ports' names, to count those the search finds. */
  supplyPorts: string[];
}) {
  const query = usePortSearch();
  const [region, setRegion] = useState("");
  const [nation, setNation] = useState("");
  const [building, setBuilding] = useState("");
  const [sort, setSort] = useState<Sort | null>(null);

  const shown = (row: PortRow) =>
    matchesSearch(row.name, query) &&
    (!region || row.region === region) &&
    (!nation || row.ally === nation) &&
    (!building || row.buildings.includes(building));
  // Sorting applies within each section.
  const ordered = (rows: PortRow[]) => {
    const kept = rows.filter(shown);
    if (!sort) return kept;
    return [...kept].sort((a, b) =>
      sort.descending ? b[sort.key] - a[sort.key] : a[sort.key] - b[sort.key],
    );
  };
  const total = groups.reduce((n, group) => n + group.rows.length, 0);
  const count = groups.reduce(
    (n, group) => n + group.rows.filter(shown).length,
    0,
  );

  // Supply ports are only counted while searching: none has an ally or a
  // region to filter by.
  const supplyFound = query.trim()
    ? supplyPorts.filter((name) => matchesSearch(name, query)).length
    : 0;

  // Each click on a header cycles: highest first, lowest first, then back to
  // the game's port order.
  const sortBy = (key: SortKey) =>
    setSort((current) =>
      current?.key !== key
        ? { key, descending: true }
        : current.descending
          ? { key, descending: false }
          : null,
    );
  const header = (key: SortKey, label: string) => (
    <th
      scope="col"
      class="num"
      aria-sort={
        sort?.key === key
          ? sort.descending
            ? "descending"
            : "ascending"
          : "none"
      }
    >
      <button type="button" onClick={() => sortBy(key)}>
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

  const select = (
    label: string,
    value: string,
    set: (value: string) => void,
    options: string[],
  ) => (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.currentTarget.value)}>
        <option value="">All</option>
        {options.map((option) => (
          <option value={option}>{option}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div class="sailor-table port-table">
      <div class="filters">
        <label>
          Port
          <input
            type="search"
            value={query}
            placeholder="Find a port"
            onInput={(e) => setPortSearch(e.currentTarget.value)}
          />
        </label>
        {select("Region", region, setRegion, regions)}
        {select("Allied with", nation, setNation, nations)}
        {select("Building", building, setBuilding, buildings)}
        <span class="count" aria-live="polite">
          {count === total ? `${total} ports` : `${count} of ${total} ports`}
          {supplyFound > 0 && (
            <>
              {", and "}
              <a href="#supply-ports">
                {supplyFound === 1
                  ? "1 supply port"
                  : `${supplyFound} supply ports`}
              </a>
            </>
          )}
        </span>
      </div>
      <div class="scroll">
        <table class="fixed">
          {/* Fixed widths, so the columns stay put when a search or filter
              changes the rows. */}
          <colgroup>
            <col class="port-width" />
            <col class="where-width" />
            <col class="ally-width" />
            <col class="economy-width" />
            <col class="industry-width" />
            <col class="specialty-width" />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" class="text">
                Port
              </th>
              <th scope="col" class="text">
                Where
              </th>
              <th scope="col" class="text">
                Allied with
              </th>
              {header("economy", "Economy")}
              {header("industry", "Industry")}
              <th scope="col" class="text">
                Specialty
              </th>
              <th scope="col" class="text wrap">
                Buildings
              </th>
            </tr>
          </thead>
          {groups.map((group) => {
            const rows = ordered(group.rows);
            if (rows.length === 0) return null;
            return (
              <tbody>
                <tr class="group">
                  <th scope="rowgroup" colSpan={7}>
                    {group.title}
                  </th>
                </tr>
                {rows.map((row) => (
                  <tr>
                    <th scope="row" class="text name">
                      <span class="main">
                        <a href={row.href}>{row.name}</a>
                      </span>
                    </th>
                    <td class="text">
                      <a class="where" href={row.mapHref}>
                        {row.where}
                      </a>
                    </td>
                    <td class="text">{row.ally}</td>
                    <td class="num">{row.economy}</td>
                    <td class="num">{row.industry}</td>
                    <td class="text">{row.specialty || "—"}</td>
                    <td class="text wrap">
                      <span class="chips">
                        {row.buildings.map((name) => (
                          <span class="chip">{name}</span>
                        ))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            );
          })}
          {count === 0 && (
            <tbody>
              <tr>
                <td class="empty" colSpan={7}>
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
