import { useState } from "preact/hooks";
import { matchesSearch } from "../lib/port-search";
import "./SailorTable.css";
import "./AreaTable.css";

// The eleven shipyard groups, each shown by its ports (the game doesn't name
// them), with its ships by the Industry they need. A search for a ship or a
// port keeps the groups that build or include it, and marks the match. Rendered on the server too, so the full table
// is in the HTML without JavaScript.

interface Place {
  name: string;
  href: string;
}

export interface ShipyardGroupRow {
  ports: Place[];
  /** Ships by the minimum Industry they need, lowest first. */
  tiers: [number, Place[]][];
}

export default function ShipyardGroupTable({
  groups,
}: {
  groups: ShipyardGroupRow[];
}) {
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const hit = (name: string) => searching && matchesSearch(name, query);
  const shown = groups.filter(
    (group) =>
      !searching ||
      group.tiers.some(([, ships]) => ships.some((s) => hit(s.name))) ||
      group.ports.some((port) => hit(port.name)),
  );
  const marked = (name: string) => (hit(name) ? <mark>{name}</mark> : name);

  return (
    <div class="sailor-table area-table">
      <div class="filters">
        <label>
          Ship or port
          <input
            type="search"
            value={query}
            placeholder="Find a ship or port"
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <span class="count" aria-live="polite">
          {searching
            ? `${shown.length} of ${groups.length} shipyard groups`
            : `${groups.length} shipyard groups`}
        </span>
      </div>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col" class="text">
                Ports
              </th>
              <th scope="col" class="text">
                Ships, by the Industry they need
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((group) => (
              <tr>
                <th scope="row" class="text area">
                  <ul class="port-list group-ports">
                    {group.ports.map((port) => (
                      <li>
                        <a href={port.href}>{marked(port.name)}</a>
                      </li>
                    ))}
                  </ul>
                </th>
                <td class="text">
                  <dl class="tiers">
                    {group.tiers.map(([industry, ships]) => (
                      <div>
                        <dt>{industry}</dt>
                        <dd>
                          {ships.map((ship, i) => [
                            i > 0 && ", ",
                            <a href={ship.href}>{marked(ship.name)}</a>,
                          ])}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td class="empty" colSpan={2}>
                  No ship or port matches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
