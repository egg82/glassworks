import type { GlassClass, KindName } from '../data/glass.ts';
import { KIT, type Kit } from '../data/kit.ts';
import type { Crossbow } from './acting/crossbow.ts';
import type { Fizzing } from './acting/fizz.ts';
import type { Hop } from './acting/jump.ts';
import type { Rocket } from './acting/rockets.ts';
import type { Ringing } from './breaking/ring.ts';
import type { Helping } from './hanging/helping.ts';
import type { Lead } from './hanging/turns.ts';
import type { HeldSheet } from './breaking/held.ts';
import type { Mesh } from './breaking/mesh.ts';
import type { RuleEvent } from './events.ts';
import { fullHeat } from './paying/heat.ts';
import type { Outline } from './moving/outline.ts';
import type { Stand } from './moving/stand.ts';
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
  /** How quickly the air slows it while it hangs, as a share per second, where that is not as other things. */
  drag?: number;
  /** Nothing holds it up any more. */
  free: boolean;
}

/** Something that meets glass. */
export interface Body extends Mass {
  /** One over what all it is joined to weighs together, itself included. */
  gim: number;
  /** Its outline in the room, refreshed every step. */
  placed: Outline[];
}

export interface Glass extends Body {
  steel?: never;
  kind: KindName;
  hue: number;
  /** The hung thing it counts towards, which is smashed once nothing of it is left. Debris counts towards none. */
  piece: number | null;
  /** All the glass it is joined to: the same number for each. */
  group: number;
  onFloor: boolean;
  hops: number;
  /** The change of speed that shatters it now. The first crack halves it. */
  toughness: number;
  cracked: boolean;
  /** How many of the blows its kind stands have been used up. */
  stood?: number;
  /** Seconds in which only a harder blow than the last can hurt it, so one blow is never counted twice, and how hard the last was. */
  spared: number; struck: number;
  /** Seconds it has been stuck in the air. */
  jammed: number;
  /** The blow that finished it, and the seconds until it flies apart. */
  going: { blow: Blow; left: number } | null;
  /** What its cracks grow from: the same seed and marks always give the same ones. */
  seed: number;
  marks: Mark[];
  /** The arm it was hung by, if it wasn't by its own neck. */
  hungBy?: Glass;
  /** Fire has made it glow. It bursts when it breaks, and once it is loose any hard landing breaks it. */
  hot?: true;
  /** An oil lamp that has flared. */
  burnt?: true;
  /** A jar with steel balls in it. */
  balls?: true;
  /** How many rockets are in it, if it is the bottle of them. */
  rockets?: number;
  /** The glass that stands in its frame, if it is flat. */
  sheet?: HeldSheet;
  /** A ring along the floor has thrown it up, and it hasn't landed since. */
  thrown?: true;
  /** Where it stands on a board, until it slides off. */
  standsOn?: Stand;
  /** A corked bottle that has been hit hard enough, until it bursts. */
  fizzing?: Fizzing;
  /** Which way a corked bottle sets out, in radians off straight up, if that isn't left to chance. */
  setsOut?: number;
  /** What stands in a crate, which isn't in the room yet. Each has its place in the crate's own frame. */
  packed?: Glass[];
  /** It has a gold rim, which goes dull once it lies on the floor or on what is there. */
  gilded?: 'bright' | 'dull';
  /** Its gold came from another piece, so it goes no further. */
  gildedLate?: true;
  /** No rope was ever round it. Only for looks. */
  bare?: true;
}

/** A steel ball that has been thrown. */
export interface Ball extends Body {
  steel: true;
  /** Steps until it reaches the place it was thrown at. Until then it is in front of the room, and meets only the glass it was thrown `at`, by id. */
  coming: number; at: number[];
  /** Steps until it is gone, and whether it has met the floor. */
  left: number; landed: boolean;
  /** It has gone through flat glass, and is behind any from then on. */
  behind?: true;
}

/** A bar that hangs on ropes and has glass tied under it, reaching `half` to each side. */
export interface Rack extends Mass {
  half: number;
  /** What it carries is a giant. */
  giant?: true;
  /** Glass lands on it. */
  tray?: true;
  /** It has shelves: where each is in its own frame, and which end of it has no board. */
  shelves?: readonly { y: number; open: -1 | 1 }[];
  /** How thick it is, where that is not as other bars. */
  thick?: number;
  /** How high the posts at its ends are, with a rail between them, if it has any. */
  posts?: number;
  /** It is an iron frame with nothing in it, reaching this far up and down, and not a bar. */
  tall?: number;
}

/** A piece of flat glass on its way down. It is no longer part of anything hung, and breaks what it meets until it bursts on the ground. */
export interface Plate extends Mass {
  hue: number;
  /** What it was cut from: the mesh, which of its cells, and where its own middle was on that. */
  mesh: Mesh; cells: number[]; middle: Point;
  /** In its own frame. */
  outline: Point[]; area: number;
  /** Seconds until it comes loose, and the ids of the glass it has hit. */
  waits: number; met: number[];
}

export type HitBy = 'floor' | 'wall' | 'spikes' | 'peg' | 'glass' | 'wheel' | 'jam' | 'hammer' | 'ball' | 'shock' | 'flake' | 'rocket' | 'crossbow' | 'ring' | 'anvil' | 'hot';
/** `speed` is the change of speed it forced on the glass, in units per second. */
export interface Blow { speed: number; x: number; y: number; by: HitBy;
  /** The class of the glass that struck, where flat glass is hit by some. */
  of?: GlassClass }

/**
 * A hit as the glass remembers it: when, where in its own profile's units, and how hard as a share of its toughness. The
 * cracks themselves are worked out from these only when somebody needs them.
 */
export interface Mark { step: number; x: number; y: number; force: number; shatters: boolean }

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
  /** How far it slips, once, when the rope beside it on the same piece goes. */
  slips: number;
  /** It is an iron chain, which fire doesn't part. */
  iron?: true;
  /** Fine wire, which fire passes as it does iron. */
  wire?: true;
  /** Where it has hung of late, without its swinging. Kept only for a bolt that jumps. */
  hung?: Point[];
}

/** Glass drawn from one piece into another. It holds them as they were until a hit or a jerk snaps it. */
export interface Joint { id: number; a: End; b: End; turn: number }

/** What a bolt can take: a rope, or a knot with every rope that meets there, or a lamp, or glass that it makes hot. */
export type Target = { knot: Mass; rope: null; lamp?: null; glows?: null } | { knot: null; rope: Rope; lamp?: null; glows?: null } | { knot: null; rope: null; lamp: Glass; glows?: null } | { knot: null; rope: null; lamp?: null; glows: Glass };

/** Where the hammer goes on swinging by itself, at anything or only when there is glass in its reach. */
export interface Hold { at: Point; atAnything: boolean }

/** A bolt in the air. */
export interface Bolt {
  /** Chosen at the press. None means it was fired at bare wall, or is a fireball, which takes what it finds. */
  target: Target | null;
  /** Where the press was, and where the bolt is heading now. */
  aim: Point; to: Point;
  /** Where it set out from, whether it is past what it was aimed at and parts all it meets, and whether it has parted anything. */
  from: Point; through: boolean; took: boolean;
  /** The steps the flight takes, and the steps flown. */
  steps: number; flown: number;
  /** The ids of the glass it has passed. */
  warmed: number[];
  /** Where it jumps on to, chosen at the press too. */
  hops?: Hop[];
}

/** A ring on its way along the floor: where the blow was, how far it has got, how far it goes, and the ids of the glass it has met. */
export interface Shock { x: number; far: number; reach: number; met: number[] }

/** A line of fire being drawn. */
export interface Stroke {
  /** Where it has got to. */
  at: Point;
  /** How much further it can go. None until it has burnt something, because until then it is free. */
  left: number | null;
}

export interface Heat {
  /** Burners lit, with the part of the one that is relighting. */
  lit: number;
  /** Burners put out so far. */
  spent: number;
  /** Breaks in the chain so far, and the step of the last one. */
  chain: number; broke: number;
}

/** A round peg: its middle, its size, and the seconds until it can go off again. */
export interface Peg { round: true; x: number; y: number; r: number; rests: number }

/** A strip of spikes in the floor: its middle, half its width, how far up it is from 0 to 1, how fast it moves down, and what glass meets of it. */
export interface Spikes { x: number; half: number; up: number; vy: number; placed: Outline[] }

/** One round, from the first press to the count. */
export interface Run {
  /** The step the clock started on, or null while it waits for the first press. */
  begun: number | null;
  hung: number; smashed: number;
  /** What the glass broken so far is worth. It can still rise after the end, while glass is falling. */
  earned: number;
  /** The fire has gone out, and how many seconds everything has lain still since. */
  out: boolean; quiet: number;
  over: { how: 'cleared' | 'stopped' | 'out'; step: number } | null;
}

export interface World {
  /** What this run was started with. */
  kit: Kit;
  dice: Dice;
  step: number;
  glass: Glass[];
  /** Points where several ropes meet. One with no weight is a ring fixed in place. */
  knots: Mass[];
  racks: Rack[];
  plates: Plate[];
  ropes: Rope[];
  /** Iron pegs in the wall. They never move. */
  pegs: Peg[];
  spikes: Spikes | null;
  joints: Joint[];
  bolts: Bolt[];
  /** What a press up among the ropes does: fire a bolt, or start a stroke. */
  fire: 'bolt' | 'streak';
  stroke: Stroke | null;
  balls: Ball[];
  /** Steps in which a press up among the ropes still throws a ball in place of that, steps until the next can be thrown, and the press waiting for it. */
  steel: { left: number; rest: number; kept: Point | null };
  heat: Heat;
  run: Run & Helping & Ringing;
  /** What happened since somebody last emptied this. */
  events: RuleEvent[];
  /** The pieces that met during the last step, two by two. */
  touching: [Glass, Glass][];
  /** Steps until it can swing again, the press waiting for that, and steps until it swings by itself if it is held. */
  hammer: { rest: number; kept: Point | null; holds: number };
  nextId: number;
  /** Rings running along the floor, once there has been one. */
  shocks?: Shock[];
  /** The step from which a blow may send the next ring. */
  shockAfter?: number;
  /** Rockets in the air or about to leave, once there have been some. */
  rockets?: Rocket[];
  /** The crossbow on the left wall, in a room that has one. */
  crossbow?: Crossbow;
  /** The glass is still coming in: the steps until it can be harmed, and how each thing hangs at rest, with the speed aside that it is caught with. */
  coming?: { left: number; rest: ({ on: Mass; aside: number } & Pick<Mass, 'x' | 'y' | 'a' | 'vx' | 'vy' | 'w'>)[] };
  /** Steps in which the swing that the glass came in with is still slowed. */
  settles?: number;
  /** The set pieces that this room was hung from, first to last. */
  sets: readonly string[];
  /** The new kind of glass whose room this is, or null in the workshop's own. */
  leads: Lead;
}

export const emptyWorld = (seed: number, kit = KIT): World =>
  ({
    kit,
    dice: { state: seed >>> 0 }, step: 0, glass: [], knots: [], racks: [], plates: [], pegs: [], spikes: null, ropes: [], joints: [], bolts: [], fire: 'bolt', stroke: null, balls: [], steel: { left: 0, rest: 0, kept: null }, heat: fullHeat(kit),
    run: { begun: null, hung: 0, smashed: 0, earned: 0, out: false, quiet: 0, over: null }, hammer: { rest: 0, kept: null, holds: 0 },
    events: [], touching: [], nextId: 0, sets: [], leads: null,
  });
