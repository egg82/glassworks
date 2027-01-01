import type { Breaks } from '../rules/breaking/held.ts';
import type { HitBy } from '../rules/world.ts';
import type { GlassClass } from './glass.ts';

/** How something breaks flat glass: how far from its middle it still meets some, the least speed at which it does, and how hard it sets the sheet swinging. */
export interface FlatWay extends Breaks { wide: number; from: number; kick: number }

const BALL: FlatWay = { hole: 21, ragged: 0, neat: true, runs: 5, reach: [50, 210], bend: 0.12, rings: [], growOn: 90, wide: 15, from: 300, kick: 14 };
const HAMMER: FlatWay = { hole: 26, ragged: 0.3, neat: false, runs: 9, reach: [100, 330], bend: 0.3, rings: [55, 105], growOn: 180, fells: true, wide: 15, from: 0, kick: 45 };
/** A bang knocks out a little at the edge nearest to it. */
const PEG: FlatWay = { hole: 20, ragged: 0.4, neat: false, runs: 4, reach: [50, 180], bend: 0.3, rings: [], growOn: 60, wide: 15, from: 200, kick: 20 };
const THICK: FlatWay = {
  hole: 34, ragged: 0.4, neat: false, runs: 11, reach: [150, 460], bend: 0.3, rings: [75, 125, 200], growOn: 220, tears: { blades: [85, 165], plate: [230, 310] }, fells: true, wide: 46, from: 250, kick: 60,
};
/** A bottle that comes fast leaves a small hole with short cracks. */
const MIDDLE: FlatWay = { hole: 18, ragged: 0.3, neat: false, runs: 4, reach: [40, 130], bend: 0.3, rings: [], growOn: 40, wide: 15, from: 450, kick: 10 };

/** What breaks flat glass where it meets it. Glass does it by its class, and thin glass does nothing. */
export const FLAT_WAYS: { readonly [by in HitBy]?: FlatWay } = { ball: BALL, hammer: HAMMER, peg: PEG, rocket: PEG, crossbow: BALL, anvil: THICK };
export const FLAT_GLASS_WAYS: { readonly [c in GlassClass]?: FlatWay } = { thick: THICK, middle: MIDDLE };
/** The bits it knocks out of the sheet, which are only seen: about how big each is, and how hard they fly. */
interface Bits { size: number; push: number }
export const FLAT_BITS: { readonly [by in HitBy]?: Bits } = { ball: { size: 80, push: 420 }, hammer: { size: 200, push: 560 }, peg: { size: 120, push: 420 }, rocket: { size: 120, push: 420 }, anvil: { size: 330, push: 620 } };
export const FLAT_GLASS_BITS: { readonly [c in GlassClass]?: Bits } = { thick: { size: 330, push: 620 }, middle: { size: 80, push: 420 } };
/** What bursts the whole of it. */
export const FLAT_BURSTS: readonly HitBy[] = ['floor', 'spikes'];

export const FLAT = {
  /** With less than this share of its glass left, the rest drops out of the frame, and it counts as broken. */
  least: 0.1,
  /** Glass slower than this passes in front of it, and its frame hits nothing while it is slower. */
  passes: 150,
  /** How much of its speed something keeps that goes through, or that breaks on it, and how fast it comes back where the sheet stands. */
  keeps: 0.5, back: 0.25,
  /** A ball that has gone through drops behind it: how fast it goes sideways at most, and up. */
  drops: 80, up: 120,
  /** What the frame weighs without its glass. */
  frame: 30,
} as const;

/** Great pieces of flat glass on their way down. */
export const PLATES = {
  /** Seconds until one comes loose after a blow. */
  loosens: [0.05, 0.1],
  /** As the sheet lands: the most seconds that a plate on the floor waits before it bursts, how near the floor that is, and the share of the sheet's speed that the plates above still have. */
  stagger: 0.09, stands: 27, stillFalls: 0.15,
  /** One bigger than this is crushed only at its foot when it lands. The rest parts into plates of about this size, which keep this share of its speed and land in turn. */
  great: 13000, keeps: 0.4,
  /** How near the floor one has landed: the frame's lower bar lies between them. */
  touches: 12,
  /** How fast they drift and turn apart at most. */
  drifts: 28, turns: 0.5,
  /** The share of a blow that glass they meet is shoved with. */
  shoves: 0.3,
} as const;
