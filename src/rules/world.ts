import type { KindName } from '../data/glass.ts';
import type { Outline } from './moving/outline.ts';
import type { Dice } from './random.ts';

export type Point = [number, number];

/** Anything that moves. The state is plain data, so `structuredClone` copies a whole world. */
export interface Body {
  id: number;
  kind: KindName;
  hue: number;
  x: number; y: number; a: number;
  vx: number; vy: number; w: number;
  /** Where it was one step ago, so drawing can smooth between steps. */
  ox: number; oy: number; oa: number;
  /** One over its weight, and one over its resistance to turning. */
  im: number; ii: number;
  /** Its outline in the room, refreshed every step. */
  placed: Outline[];
  /** Nothing holds it up any more. */
  free: boolean;
  onFloor: boolean;
  hops: number;
}

/** A place on a body, in the body's own frame; or in the room, when body is null. */
export interface End { body: Body | null; x: number; y: number }

/** It pulls and never pushes. `a` is the upper end, or either end when it runs over wheels. */
export interface Rope { id: number; a: End; b: End; wheels: Point[]; length: number }

export type RuleEvent =
  | { type: 'parted'; rope: Rope; path: Point[]; segment: number; x: number; y: number }
  | { type: 'knock'; speed: number; x: number; y: number; a: Body; b: Body | null }
  | { type: 'land'; body: Body; speed: number; x: number; y: number };

export interface World {
  dice: Dice;
  step: number;
  bodies: Body[];
  ropes: Rope[];
  /** What happened since somebody last emptied this. */
  events: RuleEvent[];
  /** Two pieces of glass met during the last step. */
  touched: boolean;
  nextId: number;
}

export const emptyWorld = (seed: number): World =>
  ({ dice: { state: seed >>> 0 }, step: 0, bodies: [], ropes: [], events: [], touched: false, nextId: 0 });
