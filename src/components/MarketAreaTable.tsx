import { useState } from "preact/hooks";
import { matchesSearch } from "../lib/port-search";
import "./SailorTable.css";
import "./MarketAreaTable.css";

// The 13 market areas in the game's order, in three columns: the area with
// its ports beneath; its goods by the Economy they need, those any port sells
// first; and its ports' specialties, which are on no area's list, by the
// Economy each needs. A search for a good
// keeps the areas that sell it, as a listed good or a specialty, and marks
// it. Rendered on the server too, so the full table is in the HTML without
// JavaScript.

interface Place {
  name: string;
  href: string;
}

export interface MarketAreaRow {
  name: string;
  ports: Place[];
  /** Goods by the minimum Economy they need, lowest first. */
  tiers: [number, string[]][];
  /** Each port's specialty, lowest Economy needed first. */
  specialties: { good: string; economy: number; port: Place }[];
}

export default function MarketAreaTable({ areas }: { areas: MarketAreaRow[] }) {
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const hit = (good: string) => searching && matchesSearch(good, query);
  const shown = areas.filter(
    (area) =>
      !searching ||
      area.tiers.some(([, goods]) => goods.some(hit)) ||
      area.specialties.some((specialty) => hit(specialty.good)),
  );
  const good = (name: string) => (hit(name) ? <mark>{name}</mark> : name);
  // The Economy a line needs; none for goods every port in the area sells.
  const economyOf = (economy: number) =>
    economy > 0 ? economy : <span class="visually-hidden">Any Economy</span>;

  return (
    <div class="sailor-table market-areas">
      <div class="filters">
        <label>
          Good
          <input
            type="search"
            value={query}
            placeholder="Find a good"
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <span class="count" aria-live="polite">
          {searching
            ? `${shown.length} of ${areas.length} market areas`
            : `${areas.length} market areas`}
        </span>
      </div>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col" class="text">
                Market area
              </th>
              <th scope="col" class="text">
                Goods
              </th>
              <th scope="col" class="text">
                Specialties
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((area) => (
              <tr>
                <th scope="row" class="text area">
                  <span class="name">{area.name}</span>
                  <ul class="port-list">
                    {area.ports.map((port) => (
                      <li>
                        <a href={port.href}>{port.name}</a>
                      </li>
                    ))}
                  </ul>
                </th>
                <td class="text">
                  <dl class="tiers">
                    {area.tiers.map(([economy, goods]) => (
                      <div>
                        <dt>{economyOf(economy)}</dt>
                        <dd>
                          {goods.map((name, i) => (
                            <>
                              {i > 0 && ", "}
                              {good(name)}
                            </>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </td>
                <td class="text">
                  <dl class="tiers">
                    {area.specialties.map((specialty) => (
                      <div>
                        <dt>{economyOf(specialty.economy)}</dt>
                        <dd>
                          {good(specialty.good)}{" "}
                          <a class="port" href={specialty.port.href}>
                            {specialty.port.name}
                          </a>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td class="empty" colSpan={3}>
                  No market area sells that.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
