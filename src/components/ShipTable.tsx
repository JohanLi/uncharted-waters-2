import { useState } from "preact/hooks";
import "./SailorTable.css";
import "./ShipTable.css";

// Every ship model in one table, sortable on its numbers. Each row opens to
// the game's description and the shipyards that build it. Rendered on the
// server too, so the full table is in the HTML without JavaScript.

export interface ShipRow {
  name: string;
  /** The model's picture, 128 × 96. */
  image: string;
  description: string;
  price: number;
  durability: number;
  capacity: number;
  minimumCrew: number;
  maximumCrew: number;
  maximumGuns: number;
  tacking: number;
  power: number;
  /** Speed straight into the wind, as a share of downwind speed. */
  intoTheWind: number;
  oars: boolean;
  /** The Economy from which any Shipyard can offer it used, or null when
   * only the Shipyards that build it do. */
  usedFrom: number | null;
  /** Where it's built, with the Industry each shipyard needs. */
  builtAt: { ports: string; industry: number }[];
}

type SortKey =
  | "price"
  | "durability"
  | "capacity"
  | "maximumCrew"
  | "maximumGuns"
  | "tacking"
  | "power"
  | "intoTheWind"
  | "usedFrom";
interface Sort {
  key: SortKey;
  descending: boolean;
}

const gold = (n: number) => n.toLocaleString("en");

/** A ship's row anchor, so pages can link to it: "Flemish Galleon" →
 * "flemish-galleon", as the site's slugs. */
const anchorOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default function ShipTable({ rows }: { rows: ShipRow[] }) {
  const [sort, setSort] = useState<Sort | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  // Ships with no value (never offered in the shared used slots) sort last
  // either way.
  const ordered = sort
    ? [...rows].sort((a, b) => {
        const x = a[sort.key];
        const y = b[sort.key];
        if (x === null || y === null)
          return (x === null ? 1 : 0) - (y === null ? 1 : 0);
        return sort.descending ? y - x : x - y;
      })
    : rows;

  // Each click on a header cycles: highest first, lowest first, then back to
  // the game's order.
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

  return (
    <div class="sailor-table ship-table">
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col" class="text">
                Ship
              </th>
              {header("price", "Price")}
              {header("durability", "Durability")}
              {header("capacity", "Capacity")}
              {header("maximumCrew", "Crew")}
              {header("maximumGuns", "Guns")}
              {header("tacking", "Tacking")}
              {header("power", "Power")}
              {header("intoTheWind", "Into wind")}
              {header("usedFrom", "Used from")}
            </tr>
          </thead>
          <tbody>
            {ordered.map((row) => {
              const expanded = open === row.name;
              return (
                <>
                  <tr id={anchorOf(row.name)}>
                    <th scope="row" class="text name">
                      <button
                        type="button"
                        class="expand"
                        aria-expanded={expanded}
                        onClick={() => setOpen(expanded ? null : row.name)}
                      >
                        <span class="caret" aria-hidden="true">
                          {expanded ? "▾" : "▸"}
                        </span>
                        <img
                          class="pixel thumb"
                          src={row.image}
                          alt=""
                          width={128}
                          height={96}
                          loading="lazy"
                        />
                        {row.name}
                      </button>
                      {row.oars && <span class="tag">oars</span>}
                    </th>
                    <td class="num">{gold(row.price)}</td>
                    <td class="num">{row.durability}</td>
                    <td class="num">{gold(row.capacity)}</td>
                    <td class="num">
                      {row.minimumCrew}–{row.maximumCrew}
                    </td>
                    <td class="num">{row.maximumGuns}</td>
                    <td class="num">{row.tacking}</td>
                    <td class="num">{row.power}</td>
                    <td class="num">{row.intoTheWind}%</td>
                    <td class="num">
                      {row.usedFrom === null ? "—" : gold(row.usedFrom)}
                    </td>
                  </tr>
                  {expanded && (
                    <tr class="details">
                      <td colSpan={10}>
                        <p class="description">“{row.description}”</p>
                        <p class="built">Built at:</p>
                        <ul>
                          {row.builtAt.map((place) => (
                            <li>
                              {place.ports}, from Industry{" "}
                              {gold(place.industry)}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
