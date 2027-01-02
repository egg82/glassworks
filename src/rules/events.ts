import type { CrossbowEvent } from './acting/crossbow.ts';
import type { FizzEvent } from './acting/fizz.ts';
import type { RocketEvent } from './acting/rockets.ts';
import type { HelpingEvent } from './hanging/helping.ts';
import type { Ball, Blow, Bolt, Glass, Joint, Plate, Point, Rack, Rope, Target } from './world.ts';

/** What a step reports to whoever draws it or plays its sounds. */
export type RuleEvent =
  | { type: 'fired'; bolt: Bolt }
  /** Fire reached a target, which `parted` then reports rope by rope. */
  | { type: 'landed'; target: Target; x: number; y: number }
  | { type: 'missed'; bolt: Bolt; x: number; y: number }
  /** A fireball went off here. What it reached is then `landed` on, one by one. */
  | { type: 'burst'; x: number; y: number; reach: number }
  /** A press with no burner lit. */
  | { type: 'puff'; x: number; y: number }
  | { type: 'warmed'; glass: Glass }
  /** A stroke went on this far, in a straight line. */
  | { type: 'drawn'; from: Point; to: Point }
  | { type: 'parted'; rope: Rope; path: Point[]; segment: number; x: number; y: number; burnt: boolean }
  | { type: 'knock'; speed: number; x: number; y: number; a: Glass; b: Glass | Ball | null }
  | { type: 'thrown'; ball: Ball }
  /** A ball has come back off the floor, a wall or the beam. */
  | { type: 'bounced'; ball: Ball; speed: number; x: number; y: number; on: 'floor' | 'wall' }
  | { type: 'cracked'; glass: Glass; blow: Blow }
  /** The blow has landed; the glass flies apart a moment later. */
  | { type: 'going'; glass: Glass; blow: Blow }
  /** `chain` counts the breaks that have followed each other closely, this one included. `into` is the glass it left behind, and it
   * `counts` when that was the last of something that was hung. */
  | { type: 'shattered'; glass: Glass; blow: Blow; chain: number; into: Glass[]; counts: boolean }
  /** A crack has taken this part off a piece, which carries on without it. */
  | { type: 'shed'; glass: Glass; off: Glass }
  /** A glass joint has given way here. */
  | { type: 'snapped'; joint: Joint; x: number; y: number }
  /** Nothing holds a rack any more. Everything tied to it has let go, and it is only seen from here on. */
  | { type: 'rackFell'; rack: Rack }
  /** A blow has broken flat glass here, in the sheet's own frame, and knocked these cells of its mesh `out`. Its cracks are in `glass.sheet`. */
  | { type: 'struck'; glass: Glass; blow: Blow; at: Point; out: number[] }
  /** Plates have come out of a sheet: after a blow, or all of it as it lands. */
  | { type: 'loosed'; glass: Glass; plates: Plate[] }
  /** A plate has met the ground here. These cells of it are `crushed`, and the rest goes on as other plates. */
  | { type: 'plateBurst'; plate: Plate; x: number; y: number; crushed: number[]; into: Plate[] }
  /** A rope has caught something giant that fell in, and pulls at the beam here. */
  | { type: 'strained'; x: number; y: number }
  /** Gold has gone from a piece that paid for it to one that still hangs. */
  | { type: 'gilded'; from: Glass; to: Glass }
  /** A crate has burst here, and these came out of it. */
  | { type: 'unpacked'; crate: Glass; out: Glass[] }
  /** Nothing holds this up any more. */
  | { type: 'freed'; glass: Glass }
  | { type: 'land'; body: Glass; speed: number; x: number; y: number }
  /** A peg here has gone off, or a snowflake, whose bang is `small`. */
  | { type: 'bang'; x: number; y: number; reach: number; small?: true }
  | HelpingEvent | RocketEvent | FizzEvent | CrossbowEvent
  | { type: 'fireOut' }
  | { type: 'over'; how: 'cleared' | 'stopped' | 'out' }
  /** A press after the run is over. */
  | { type: 'idle'; x: number; y: number }
  /** The hammer came down here. `struck` is empty when it met nothing. */
  | { type: 'swung'; x: number; y: number; struck: Glass[] };
