import { useEffect, useState } from "preact/hooks";
import {
  assignCrewSpeed,
  fleetSpeed,
  knots,
  LOAD_OVERFLOW,
  shipSpeed,
  tilesPerDay,
  type WindAngle,
} from "../lib/ship-speed";
import "./SpeedCalculator.css";
import { url } from "../lib/site";

// One ship's speed under the game's own rule (src/lib/ship-speed.ts), with
// the ship, its crew and load, its captain, and the wind to play with. A
// patch of sea shows your fleet's sprite with the speed it would make on each
// of the eight headings; beside it, the sea panel's Wind and Direction dials
// and the speed, as the game shows them. The pictures come from the game's
// files (scripts/sea-panel).

export interface CalculatorShip {
  id: string;
  name: string;
  sailType: number;
  power: number;
  tacking: number;
  minimumCrew: number;
  maximumCrew: number;
  capacity: number;
  /** Oared ships always count at least wind strength 3. */
  oared: boolean;
}

/** The eight directions, clockwise from north, as the game numbers them. */
const DIRECTIONS = [
  { code: "n", name: "north" },
  { code: "ne", name: "northeast" },
  { code: "e", name: "east" },
  { code: "se", name: "southeast" },
  { code: "s", name: "south" },
  { code: "sw", name: "southwest" },
  { code: "w", name: "west" },
  { code: "nw", name: "northwest" },
];

/** The angle between where the wind blows and the heading, in 45° steps. */
const windAngleOf = (wind: number, heading: number): WindAngle => {
  const difference = Math.abs(wind - heading) % 8;
  return Math.min(difference, 8 - difference) as WindAngle;
};

/** The fleet sprite's pose for a heading: the three easterly headings share
 * one, the three westerly another. */
const poseOf = (heading: number): string =>
  heading === 0
    ? "north"
    : heading === 4
      ? "south"
      : heading < 4
        ? "east"
        : "west";

const image = (name: string) => url(`/images/sea/${name}.png`);

// The wind always blows toward the south: only its angle to the heading
// matters, and the eight headings cover every angle.
const WIND_DIRECTION = 4;

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onInput: (value: number) => void;
}) {
  return (
    <label class="speed-slider">
      <span class="speed-label">
        {props.label}
        <output>
          {props.value}
          {props.unit ?? ""}
        </output>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        onInput={(event) =>
          props.onInput(Number((event.target as HTMLInputElement).value))
        }
      />
    </label>
  );
}

export default function SpeedCalculator({
  ships,
}: {
  ships: CalculatorShip[];
}) {
  const [shipId, setShipId] = useState(
    ships.find((ship) => ship.name === "Caravela Latina")?.id ?? ships[0]!.id,
  );
  const ship = ships.find((candidate) => candidate.id === shipId)!;
  const [navigationCrew, setNavigationCrew] = useState(ship.minimumCrew);
  const [loadShare, setLoadShare] = useState(0);
  // João's own Navigation Level and Seamanship at the start of a game.
  const [navigationLevel, setNavigationLevel] = useState(1);
  const [seamanship, setSeamanship] = useState(75);
  const [windStrength, setWindStrength] = useState(3);
  // The fleet starts sailing with the wind, so both dials point the same way.
  const [heading, setHeading] = useState(WIND_DIRECTION);
  // The sprite's two frames alternate, as at sea, unless motion is reduced.
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setFrame((current) => 1 - current), 400);
    return () => clearInterval(timer);
  }, []);

  const oared = ship.oared;
  const shownCrew = Math.min(navigationCrew, ship.minimumCrew);
  const load = Math.floor((loadShare * ship.capacity) / 100);
  const speedAt = (direction: number) =>
    fleetSpeed(
      shipSpeed({
        ...ship,
        navigationCrew: shownCrew,
        load,
        navigationLevel,
        seamanship,
        windStrength,
        windAngle: windAngleOf(WIND_DIRECTION, direction),
      }),
      windStrength === 0 && !oared,
    );
  const speed = speedAt(heading);
  const assignCrew = assignCrewSpeed({
    ...ship,
    shipType: Number(ship.id),
    navigationCrew: shownCrew,
    load,
    navigationLevel,
    seamanship,
  });

  return (
    <div class="speed-calculator">
      <div class="speed-inputs">
        <fieldset>
          <legend>Ship</legend>
          <label class="speed-select">
            <span class="visually-hidden">Ship</span>
            <select
              value={shipId}
              onChange={(event) => {
                const next = (event.target as HTMLSelectElement).value;
                setShipId(next);
                setNavigationCrew(
                  ships.find((s) => s.id === next)!.minimumCrew,
                );
              }}
            >
              {ships.map((option) => (
                <option value={option.id}>{option.name}</option>
              ))}
            </select>
          </label>
          <Slider
            label="Crew assigned to navigation"
            value={shownCrew}
            min={1}
            max={ship.minimumCrew}
            unit={` of ${ship.minimumCrew} needed`}
            onInput={setNavigationCrew}
          />
          <Slider
            label="Load"
            value={loadShare}
            min={0}
            max={100}
            step={5}
            unit={`% (${load} of ${ship.capacity})`}
            onInput={setLoadShare}
          />
          {load > LOAD_OVERFLOW && (
            <p class="speed-hint speed-warning">
              Past {LOAD_OVERFLOW} aboard, the game's arithmetic overflows and
              the load stops slowing the ship.
            </p>
          )}
        </fieldset>
        <fieldset>
          <legend>Captain</legend>
          <Slider
            label="Navigation Level"
            value={navigationLevel}
            min={1}
            max={99}
            onInput={setNavigationLevel}
          />
          <Slider
            label="Seamanship"
            value={seamanship}
            min={1}
            max={100}
            onInput={setSeamanship}
          />
        </fieldset>
      </div>

      <div class="sea-panel">
        <div
          class="sea-view"
          style={{ backgroundImage: `url(${image("sea")})` }}
        >
          <div class="sea-rose">
            <img
              class="pixel sea-fleet"
              src={image(
                `fleet-${oared ? "oared" : "sailing"}-${poseOf(heading)}-${frame}`,
              )}
              alt={`Your fleet heading ${DIRECTIONS[heading]!.name}`}
              width="32"
              height="32"
            />
            {DIRECTIONS.map(({ name }, direction) => {
              const angle = (direction * Math.PI) / 4;
              return (
                <button
                  type="button"
                  class={`sea-heading${direction === heading ? " chosen" : ""}`}
                  style={{
                    left: `${50 + 38 * Math.sin(angle)}%`,
                    top: `${50 - 38 * Math.cos(angle)}%`,
                  }}
                  aria-pressed={direction === heading}
                  aria-label={`Head ${name}: ${knots(speedAt(direction))} knots`}
                  onClick={() => setHeading(direction)}
                >
                  {knots(speedAt(direction))}
                </button>
              );
            })}
          </div>
        </div>
        <div class="sea-gauges">
          <div class="sea-gauge">
            <span class="sea-caption">Wind</span>
            <img
              class="pixel sea-dial"
              src={image(
                windStrength === 0
                  ? "dial-calm"
                  : `dial-${DIRECTIONS[WIND_DIRECTION]!.code}`,
              )}
              alt={
                windStrength === 0
                  ? "No wind"
                  : `Wind blowing ${DIRECTIONS[WIND_DIRECTION]!.name}`
              }
              width="40"
              height="40"
            />
            <Slider
              label="Strength"
              value={windStrength}
              min={0}
              max={7}
              onInput={setWindStrength}
            />
          </div>
          <div class="sea-gauge">
            <span class="sea-caption">Direction</span>
            <img
              class="pixel sea-dial"
              src={image(`dial-${DIRECTIONS[heading]!.code}`)}
              alt={`Heading ${DIRECTIONS[heading]!.name}`}
              width="40"
              height="40"
            />
          </div>
          <p class="sea-speed" aria-live="polite">
            <span class="sea-caption">Speed</span>{" "}
            <strong>{knots(speed)} knots</strong>
            <span class="sea-tiles">
              {tilesPerDay(speed).toFixed(1)} tiles a day
            </span>
          </p>
        </div>
      </div>
      <p class="speed-hint">
        Choose a heading on the sea. Crew → Assign Crew shows this ship as{" "}
        {knots(assignCrew)}, whatever the wind.
      </p>
    </div>
  );
}
