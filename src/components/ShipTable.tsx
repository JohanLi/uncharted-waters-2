import { useState } from "preact/hooks";
import "./SailorTable.css";
import "./ShipTable.css";

// Every ship model in one table, sortable on its numbers. Each row opens to
// the game's description and the shipyards that build it. Rendered on the
// server too, so the full table is in the HTML without JavaScript.

export interface PortLink {
  name: string;
  href: string;
}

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
  /** The Economy at which any Shipyard can offer it used; null if only the
   * ports that build it can. */
  usedEconomy: number | null;
  /** The layout a used one comes with. Its bunks can exceed maximumCrew. */
  used: {
    durability: number;
    bunks: number;
    gunSpaces: number;
    cargo: number;
  };
  /** The Industry a port needs before its Shipyard builds this ship. */
  industry: number;
  /** Ports that build it when a game starts. */
  fromStart: PortLink[];
  /** Ports that build it once their Industry is raised. */
  afterInvesting: PortLink[];
}

type SortKey =
  | "price"
  | "durability"
  | "capacity"
  | "maximumCrew"
  | "maximumGuns"
  | "tacking"
  | "power"
  | "intoTheWind";
interface Sort {
  key: SortKey;
  descending: boolean;
}

const gold = (n: number) => n.toLocaleString("en");

/** Where a ship can turn up used. The Balsa needs no Economy at all. */
const usedAt = (economy: number | null) => {
  if (economy === null)
    return "Only the ports below, once they have the Industry.";
  if (economy === 0) return "Any port.";
  return `Any port with Economy ${gold(economy)} or more, and the ports below once they have the Industry.`;
};

const PortList = ({ ports }: { ports: PortLink[] }) => (
  <>
    {ports.map((port, index) => (
      <>
        {index > 0 && ", "}
        <a href={port.href}>{port.name}</a>
      </>
    ))}
  </>
);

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

  const ordered = sort
    ? [...rows].sort((a, b) =>
        sort.descending ? b[sort.key] - a[sort.key] : a[sort.key] - b[sort.key],
      )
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
                  </tr>
                  {expanded && (
                    <tr class="details">
                      <td colSpan={9}>
                        <p class="description">“{row.description}”</p>
                        <p class="built">Used</p>
                        <p>{usedAt(row.usedEconomy)}</p>
                        <p>
                          Comes with {row.used.durability} of {row.durability}{" "}
                          durability, {gold(row.used.bunks)} crew bunks,{" "}
                          {row.used.gunSpaces} gun spaces, and{" "}
                          {gold(row.used.cargo)} cargo.
                          {row.used.bunks > row.maximumCrew &&
                            ` That's ${row.used.bunks - row.maximumCrew} more bunks than Load Capacity allows, and changing the layout loses them.`}
                        </p>
                        <p class="built">New</p>
                        <p>Needs Industry {gold(row.industry)}.</p>
                        {row.fromStart.length > 0 && (
                          <p>
                            <b>From the start:</b>{" "}
                            <PortList ports={row.fromStart} />
                          </p>
                        )}
                        {row.afterInvesting.length > 0 && (
                          <p>
                            <b>After investing:</b>{" "}
                            <PortList ports={row.afterInvesting} />
                          </p>
                        )}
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
