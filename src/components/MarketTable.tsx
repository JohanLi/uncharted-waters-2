import { useState } from "preact/hooks";
import "./MarketTable.css";

// A port's Market Buy list with its prices worked out the game's way, at the
// start or with every price index moved by the slider, and with or without
// a Tax Free Permit. Each good's price follows its category's price index
// (50–150; 100 is the base price):
//   ordinary price = floor(index × base price / 100)
//   price          = floor(ordinary price × 1.2), or the ordinary price with
//                    the port's ally's Tax Free Permit
// The specialty is out of stock while its index is 140 or more. Index
// values show as percentages, as the game's Market Rate shows them.

export interface MarketRow {
  name: string;
  basePrice: number;
  /** The good's category's price index at the start. */
  index: number;
  specialty: boolean;
}

const MIN_INDEX = 50;
const MAX_INDEX = 150;
const SPECIALTY_LIMIT = 140;

/** A good the Market adds once the port's Economy is high enough. */
export interface LaterRow {
  name: string;
  /** The Economy it needs. */
  economy: number;
  specialty: boolean;
}

export default function MarketTable({
  rows,
  later = [],
  permitApplies,
}: {
  rows: MarketRow[];
  /** Goods it doesn't sell yet, fewest Economy first, dimmed below the rest
   * with what each needs. */
  later?: LaterRow[];
  /** Whether the port has an ally, whose Tax Free Permit removes the
   * markup. */
  permitApplies: boolean;
}) {
  const [shift, setShift] = useState(0);
  const [permit, setPermit] = useState(false);

  const indexOf = (row: MarketRow) =>
    Math.min(MAX_INDEX, Math.max(MIN_INDEX, row.index + shift));
  const priceOf = (row: MarketRow) => {
    const ordinary = Math.floor((indexOf(row) * row.basePrice) / 100);
    return permit ? ordinary : Math.floor((ordinary * 12) / 10);
  };
  // How far every index can move and stay within 50–150 for some good.
  const lowest = Math.min(...rows.map((row) => row.index));
  const highest = Math.max(...rows.map((row) => row.index));

  return (
    <div class="market-table">
      <div class="market-controls">
        <label class="shift">
          <span>
            Price index{" "}
            <b>
              {shift === 0
                ? "as at the start"
                : `${shift > 0 ? "+" : "−"}${Math.abs(shift)}`}
            </b>
          </span>
          <input
            type="range"
            min={MIN_INDEX - highest}
            max={MAX_INDEX - lowest}
            step={1}
            value={shift}
            onInput={(event) => setShift(Number(event.currentTarget.value))}
          />
        </label>
        {permitApplies && (
          <label class="permit">
            <input
              type="checkbox"
              checked={permit}
              onChange={(event) => setPermit(event.currentTarget.checked)}
            />
            With Tax Free Permit
          </label>
        )}
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Goods</th>
            <th scope="col" class="num">
              Price index
            </th>
            <th scope="col" class="num">
              Price
            </th>
            {later.length > 0 && <th scope="col">Requires</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const gone = row.specialty && indexOf(row) >= SPECIALTY_LIMIT;
            return (
              <tr class={gone ? "gone" : undefined}>
                <td>
                  {row.name}
                  {row.specialty && <span class="tag">specialty</span>}
                </td>
                <td class="num">{indexOf(row)}%</td>
                <td class="num">{gone ? "out of stock" : priceOf(row)}</td>
                {later.length > 0 && <td />}
              </tr>
            );
          })}
          {later.map((row) => (
            <tr class="later">
              <td>
                {row.name}
                {row.specialty && <span class="tag">specialty</span>}
              </td>
              <td />
              <td />
              <td class="requires">
                Economy {row.economy.toLocaleString("en")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
