import type { KindName } from '../data/glass.ts';
import type { Outline } from './moving/outline.ts';
import type { Dice } from './random.ts';

export type Point = [number, number];

/** Anything a rope can hold. All state is plain data, so `structuredClone` copies a whole world. */
export interface Mass {
  id: number;
  x: number; y: number; a: number;
  vx: number; vy: number; w: number;
  /** Where it was one step ago, so drawing can smooth between steps. */
  ox: number; oy: number; oa: number;
  /** One over its weight, and one over its resistance to turning. */
  im: number; ii: number;
  /** Nothing holds it up any more. */
  free: boolean;
}

export interface Glass extends Mass {
  kind: KindName;
  hue: number;
  /** Its outline in the room, refreshed every step. */
  placed: Outline[];
  onFloor: boolean;
  hops: number;
}

/** A place on a mass, in its own frame; or in the room, when it is null. */
export interface End { on: Mass | null; x: number; y: number }

/** It pulls and never pushes. `a` is the upper end, or either end when it runs over something. */
export interface Rope {
  id: number;
  a: End; b: End;
  /** What it runs over on the way. A wheel breaks glass snatched up into it; a hook only guides the rope. */
  over: Point[];
  wheels: boolean;
  length: number;
}

export type RuleEvent =
  | { type: 'parted'; rope: Rope; path: Point[]; segment: number; x: number; y: number }
  | { type: 'knock'; speed: number; x: number; y: number; a: Glass; b: Glass | null }
  | { type: 'land'; body: Glass; speed: number; x: number; y: number };

export interface World {
  dice: Dice;
  step: number;
  glass: Glass[];
  /** Points where several ropes meet. One with no weight is a ring fixed in place. */
  knots: Mass[];
  ropes: Rope[];
  /** What happened since somebody last emptied this. */
  events: RuleEvent[];
  /** Two pieces of glass met during the last step. */
  touched: boolean;
  nextId: number;
}

export const emptyWorld = (seed: number): World =>
  ({ dice: { state: seed >>> 0 }, step: 0, glass: [], knots: [], ropes: [], events: [], touched: false, nextId: 0 });
