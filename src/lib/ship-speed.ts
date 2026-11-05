import sailWind from "../data/sail-wind.json";

// A ship's speed at sea, as MAIN.EXE 0x36FFB works it out
// (game-details/at-sea.md#fleet-speed). The speed is in half-knots: the game
// shows (speed + 1) / 2 knots, and a fleet covers 1.2 tiles a day per point.

/** The sailing table from MAIN.EXE (DS:0x08DA), by wind angle, then sail type. */
const SAIL_WIND = sailWind as number[][];

/** The wind's angle to the heading, in steps of 45°: 0 downwind, 4 into it. */
export type WindAngle = 0 | 1 | 2 | 3 | 4;

export interface SpeedInputs {
  sailType: number;
  power: number;
  tacking: number;
  minimumCrew: number;
  oared: boolean;
  /** Crew on navigation duty. */
  navigationCrew: number;
  /** Cargo and supplies aboard, in the same units as the capacity. */
  load: number;
  capacity: number;
  navigationLevel: number;
  seamanship: number;
  windStrength: number;
  windAngle: WindAngle;
}

/** Above this many units aboard, −100 × load no longer fits in 16 bits. */
export const LOAD_OVERFLOW = 327;

/**
 * The load factor at sea, with the game's arithmetic (MAIN.EXE 0x370EE): it
 * keeps only the low 16 bits of −100 × load, divides by the capacity, adds
 * 180, and takes the smaller of that and 150 as unsigned numbers. Up to 327
 * units that is 180 minus the load's percentage, at most 150; past it the
 * product wraps and the factor almost always comes out 150, as if empty.
 */
export function loadFactor(load: number, capacity: number): number {
  let product = (-100 * load) & 0xffff;
  if (product & 0x8000) product -= 0x10000;
  const factor = (Math.trunc(product / capacity) + 180) & 0xffff;
  return factor < 150 ? factor : 150;
}

/** The steps after the wind: the crew on navigation, the load factor, and
 * the captain's Navigation Level and Seamanship. */
function crewLoadAndCaptain(
  f: number,
  input: Pick<
    SpeedInputs,
    "navigationCrew" | "minimumCrew" | "navigationLevel" | "seamanship"
  >,
  factor: number,
): number {
  // The game multiplies the navigation share by the whole crew; the crew on
  // navigation is the same product, so this is its share of the minimum crew.
  const manned = Math.min(
    100,
    Math.floor((100 * input.navigationCrew) / input.minimumCrew),
  );
  f = Math.floor((f * manned) / 100);
  f = Math.floor((f * factor) / 100);
  f = Math.min(30, f + Math.floor((f * input.navigationLevel) / 10));
  return Math.min(40, Math.floor((f * input.seamanship) / 75));
}

export function shipSpeed(input: SpeedInputs): number {
  const wind = input.oared
    ? Math.max(3, input.windStrength)
    : input.windStrength;
  const f = crewLoadAndCaptain(
    Math.floor(
      (SAIL_WIND[input.windAngle]![input.sailType]! * input.power * wind) / 150,
    ),
    input,
    loadFactor(input.load, input.capacity),
  );
  return input.windAngle >= 3 ? Math.floor((input.tacking * f) / 100) : f;
}

/**
 * The Spd figure on Crew > Assign Crew (MAIN.EXE FC4:0xC0DC,
 * game-details/fleet-info.md#assign-crew): wind strength 4, the sailing
 * table read at entry number `shipType` instead of by angle and sail type,
 * and no Tacking or oared minimum. Returned in half-knots like shipSpeed.
 */
export function assignCrewSpeed(
  input: Omit<
    SpeedInputs,
    "sailType" | "tacking" | "oared" | "windStrength" | "windAngle"
  > & {
    shipType: number;
  },
): number {
  const entry = SAIL_WIND.flat()[input.shipType]!;
  // The screen takes the load as a percentage first, so nothing overflows;
  // its minimum is unsigned all the same.
  const factor =
    (180 - Math.trunc((100 * input.load) / input.capacity)) & 0xffff;
  return crewLoadAndCaptain(
    Math.floor((input.power * entry * 4) / 150),
    input,
    factor < 150 ? factor : 150,
  );
}

/** A fleet's speed from its slowest ship: never below 2, except a fleet with
 * no oared ship in a dead calm, which doesn't move. */
export function fleetSpeed(slowest: number, calmAndNoOars: boolean): number {
  return calmAndNoOars ? 0 : Math.max(2, slowest);
}

/** Knots as the game shows them. */
export const knots = (speed: number): number => Math.floor((speed + 1) / 2);

/** Tiles a day along each axis the fleet moves on. */
export const tilesPerDay = (speed: number): number => speed * 1.2;
