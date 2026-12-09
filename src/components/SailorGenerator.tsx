import { useEffect, useRef, useState } from "preact/hooks";
import "./SailorGenerator.css";
import { url } from "../lib/site";

// Rolls a new generated sailor for each of the seven nations, the way the
// game builds one: a face composed from the nation's portrait parts, a name
// from its name list, an age, and skills. The part banks are fetched from
// /data/generated-faces.bin (exported from the game's KAO.LZW).

const NATIONS = [
  "Portugal",
  "Spain",
  "Turkey",
  "England",
  "Italy",
  "Holland",
  "Pirate",
];
const ADJECTIVES = [
  "Portuguese",
  "Spanish",
  "Turkish",
  "English",
  "Italian",
  "Dutch",
];
// The first four skills; the game never gives a new sailor Celestial
// Navigation.
const SKILLS = ["Negotiation", "Accounting", "Gunnery", "Cartography"];

const WIDTH = 64;
const HEIGHT = 80;
const ROW_BYTES = 24; // 64 pixels × 3 bitplanes / 8
const NATION_ROWS = 1032;
const PALETTE = [
  "#000000",
  "#00a060",
  "#d04000",
  "#f0a060",
  "#0040d0",
  "#00a0f0",
  "#d060a0",
  "#f0e0d0",
];
// Each part's first row in a nation's block, its height, where it's drawn,
// and whether it's ORed onto the palette indices already there.
const PARTS = [
  { base: 0, height: 33, y: 0, or: false, bits: 0, mask: 7 }, // head
  { base: 264, height: 47, y: 33, or: false, bits: 3, mask: 7 }, // body
  { base: 640, height: 18, y: 21, or: true, bits: 8, mask: 7 }, // eyes
  { base: 784, height: 24, y: 29, or: true, bits: 6, mask: 3 }, // nose
  { base: 880, height: 19, y: 45, or: true, bits: 11, mask: 7 }, // mouth
];

const random = (n: number) => Math.floor(Math.random() * n);

/** The palette index of one pixel in the part banks. */
function pixel(bank: Uint8Array, row: number, x: number): number {
  const group = row * ROW_BYTES + Math.floor(x / 8) * 3;
  const shift = 7 - (x % 8);
  return (
    (((bank[group]! >> shift) & 1) << 2) |
    (((bank[group + 1]! >> shift) & 1) << 1) |
    ((bank[group + 2]! >> shift) & 1)
  );
}

/** A 64×80 face from a nation's parts, chosen by a selector word. */
function compose(bank: Uint8Array, nation: number, selector: number) {
  const indices = new Uint8Array(WIDTH * HEIGHT);
  for (const part of PARTS) {
    const choice = (selector >> part.bits) & part.mask;
    const first = nation * NATION_ROWS + part.base + choice * part.height;
    for (let row = 0; row < part.height; row++)
      for (let x = 0; x < WIDTH; x++) {
        const value = pixel(bank, first + row, x);
        const at = (part.y + row) * WIDTH + x;
        indices[at] = part.or ? indices[at]! | value : value;
      }
  }
  return indices;
}

interface Rolled {
  nation: number;
  name: string;
  /** Pirates have no name list and borrow another nation's: "Spanish". */
  namesFrom?: string;
  selector: number;
  age: number;
  skills: string[];
}

type Names = { first: string; last: string }[][];

function roll(names: Names): Rolled[] {
  const taken = new Set<string>();
  return NATIONS.map((_, nation) => {
    // First and last names are drawn separately from the nation's 16, and
    // drawn again if someone already has that full name.
    const from = nation < 6 ? nation : random(6);
    let name: string;
    do
      name = `${names[from]![random(16)]!.first} ${names[from]![random(16)]!.last}`;
    while (taken.has(name));
    taken.add(name);
    const skillBits = random(16);
    return {
      nation,
      name,
      ...(from !== nation ? { namesFrom: ADJECTIVES[from] } : {}),
      selector: random(0x3fff) | 0xc000,
      age: 20 + random(16),
      skills: SKILLS.filter((_, bit) => skillBits & (1 << bit)),
    };
  });
}

function Face({ bank, sailor }: { bank: Uint8Array; sailor: Rolled }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const indices = compose(bank, sailor.nation, sailor.selector);
    for (let i = 0; i < indices.length; i++) {
      context.fillStyle = PALETTE[indices[i]!]!;
      context.fillRect(i % WIDTH, Math.floor(i / WIDTH), 1, 1);
    }
  }, [bank, sailor]);
  return (
    <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />
  );
}

export default function SailorGenerator({ names }: { names: Names }) {
  const [bank, setBank] = useState<Uint8Array | null>(null);
  const [failed, setFailed] = useState(false);
  const [sailors, setSailors] = useState(() => roll(names));

  useEffect(() => {
    fetch(url("/data/generated-faces.bin"))
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.arrayBuffer();
      })
      .then((buffer) => setBank(new Uint8Array(buffer)))
      .catch(() => setFailed(true));
  }, []);

  if (failed)
    return <p class="generator-error">The portrait data couldn't be loaded.</p>;

  return (
    <div class="generator">
      <button
        type="button"
        class="btn"
        onClick={() => setSailors(roll(names))}
        disabled={!bank}
      >
        Generate new sailors
      </button>
      <ul class="generated" aria-live="polite">
        {sailors.map((sailor) => (
          <li>
            {bank ? (
              <Face bank={bank} sailor={sailor} />
            ) : (
              <span class="blank" />
            )}
            <span class="who">
              <b>{sailor.name}</b>
              <span class="nation">
                {NATIONS[sailor.nation]}
                {sailor.namesFrom &&
                  ` (${/^[AEIOU]/.test(sailor.namesFrom) ? "an" : "a"} ${sailor.namesFrom} name)`}
              </span>
              <span class="facts">
                Age {sailor.age}
                {" · "}
                {sailor.skills.length ? sailor.skills.join(", ") : "No skills"}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
