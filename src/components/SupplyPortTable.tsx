import { matchesSearch, usePortSearch } from "../lib/port-search";
import "./SailorTable.css";
import "./PortTable.css";

// The supply ports, in the game's order, each with where it is (a link to
// the world map). It follows the name search in the main port table's
// filters. Rendered on the server too, so the full table is in the HTML
// without JavaScript.

export interface SupplyPortRow {
  name: string;
  /** Latitude and longitude, and the world map centred on the port. */
  at: string;
  mapHref: string;
}

export default function SupplyPortTable({ rows }: { rows: SupplyPortRow[] }) {
  const search = usePortSearch();
  const shown = rows.filter((row) => matchesSearch(row.name, search));
  return (
    <div class="sailor-table port-table supply-table">
      <div class="scroll">
        <table>
          {/* The main table's Port width, so Where lines up in both. */}
          <colgroup>
            <col class="port-width" />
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
            </tr>
          </thead>
          <tbody>
            {shown.map((port) => (
              <tr>
                <th scope="row" class="text name">
                  {port.name}
                </th>
                <td class="text">
                  <a class="where" href={port.mapHref}>
                    {port.at}
                  </a>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td class="empty" colSpan={2}>
                  None match this search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
