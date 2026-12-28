import type { Voices } from '../../src/sound/voices.ts';

/** How a pane is held: its turn, how far aside and outward it is, how proud the caught end and the other end stand, how much of it shows. */
export interface Pose { turn: number; side: number; out: number; near: number; far: number; show: number }
/** A move and the stop it ends at. Between a stop and the next move the pane is still. Times are in frames, sixtieths of a second. */
interface Move extends Pose { from: number; at: number; by: (t: number) => number; sound?: 'tap' | 'clunk' | 'snap' }
/** One pane's way home. It turns about `pivot`, measured outward from the middle of the window. */
export interface Fitting { pivot: number; moves: Move[] }

export const FRAME = 1 / 60;
/** Where the inner and the outer end of a petal are, outward from the middle of the window. */
export const ENDS = [0.22, 0.71] as const;
export const HOME: Pose = { turn: 0, side: 0, out: 0, near: 0, far: 0, show: 1 };

// a landing and a push are still moving when they meet the stop
const land = (t: number) => 1 - (1 - t) ** 1.45;
const push = (t: number) => t ** 1.7;
const swing = (t: number) => t * t * (3 - 2 * t);

/** From -1 to 1, and always the same for the same pane. */
const vary = (pane: number, k: number) => { const x = Math.sin(pane * 12.99 + k * 78.23) * 43758.55; return (x - Math.floor(x)) * 2 - 1; };

/** Each nudge: how long the hand rests before it, how long it takes, and where it stops. */
const NUDGES = [
  { rest: 8, takes: 4, turn: -0.10, side: -0.016, far: 0.115 },
  { rest: 5, takes: 5, turn: 0.09, side: 0.014, far: 0.09 },
  { rest: 3, takes: 3, turn: -0.05, side: -0.008, far: 0.105 },
];

/** A petal catches by one end, is nudged about that end until it finds its place, drops in there, and snaps home at the other. */
function petal(pane: number): Fitting {
  const hand = pane % 2 ? 1 : -1;
  const moves: Move[] = [
    { ...HOME, turn: 0.30 * hand, side: 0.09 * hand, out: -0.10, near: 0.26, far: 0.40, show: 0, from: 0, at: 0, by: land },
    { ...HOME, turn: 0.17 * hand, side: 0.024 * hand, near: 0.05, far: 0.13, from: 0, at: 13, by: land, sound: 'tap' },
  ];
  const next = (rest: number, takes: number, by: Move['by'], to: Partial<Move>) => {
    const from = moves.at(-1)!.at + rest;
    moves.push({ ...HOME, ...to, from, at: from + takes, by });
  };
  NUDGES.slice(0, pane % 3 ? 3 : 2).forEach(({ rest, takes, turn, side, far }, k) => {
    const more = (1 + 0.3 * vary(pane, k)) * hand;
    next(rest + Math.round(1.4 * vary(pane, k + 3)), takes, push, { turn: turn * more, side: side * more, near: 0.035, far, sound: 'tap' });
  });
  next(4, 3, push, { turn: 0.018 * hand, far: 0.10, sound: 'tap' });
  next(4, 3, push, { near: -0.02, far: -0.06, sound: 'snap' });
  next(1, 4, swing, {});
  return { pivot: ENDS[vary(pane, 9) > 0 ? 1 : 0], moves };
}

/** A round pane comes up askew, turns like a key, and snaps in. */
const key = (pivot: number): Fitting => ({ pivot, moves: [
  { ...HOME, turn: -1.15, near: 0.55, far: 0.55, show: 0, from: 0, at: 0, by: land },
  { ...HOME, turn: -1.15, near: 0.05, far: 0.05, from: 0, at: 30, by: land, sound: 'clunk' },
  { ...HOME, near: 0.05, far: 0.05, from: 30, at: 44, by: swing },
  { ...HOME, near: -0.04, far: -0.04, from: 44, at: 47, by: push, sound: 'snap' },
  { ...HOME, from: 48, at: 52, by: swing },
] });

/** With reduced motion a pane only fades in. */
const fade = (pivot: number): Fitting => ({ pivot, moves: [
  { ...HOME, show: 0, from: 0, at: 0, by: swing },
  { ...HOME, from: 0, at: 30, by: swing, sound: 'snap' },
] });

export const fitting = (pane: number, long: boolean, pivot: number, calm: boolean): Fitting => calm ? fade(pivot) : long ? petal(pane) : key(pivot);

/** Seconds from the press until a pane is home, which is when it snaps. */
export const homeAt = ({ moves }: Fitting): number => moves.find(m => m.sound === 'snap')!.at * FRAME;

/** How a pane is held, `age` seconds after the press. */
export function poseAt({ moves }: Fitting, age: number): Pose {
  const i = Math.max(1, moves.findLastIndex(m => m.from * FRAME <= age)), a = moves[i - 1]!, b = moves[i]!;
  const k = b.by(Math.min(1, (age / FRAME - b.from) / (b.at - b.from))), mix = (part: keyof Pose) => a[part] + (b[part] - a[part]) * k;
  return { turn: mix('turn'), side: mix('side'), out: mix('out'), near: mix('near'), far: mix('far'), show: mix('show') };
}

/** How hard a snap still shakes what is round it, `since` seconds after it. */
export const jolt = (since: number): number => since < 0 ? 0 : Math.exp(-since * 20) * Math.cos(since * 75);

const SCALE = [0, 2, 4, 7, 9];
/** Each pane has a note of its own, up two octaves of the scale that the breaking glass climbs. Below 0 the scale carries on down. */
export const noteOf = (i: number) => 293.66 * 2 ** ((SCALE[((i % 5) + 5) % 5]! + 12 * Math.floor(i / 5)) / 12);

/** Wood stopping against an edge, pitched a little apart from the stop before. */
function tap(voices: Voices, pan: number, at: number, k: number): void {
  voices.play('thud', 0.13, 2.5 + 0.2 * (k % 3), pan, at);
  voices.tone(610 + 50 * (k % 3), at, 0.03, 0.045, pan, 'triangle', 420);
  voices.hiss(at, 0.018, 0.035, 1900, 1);
}

/** A round pane slides up, stops in its opening, and ticks as it turns. */
function clunk(voices: Voices, pan: number, at: number): void {
  voices.hiss(0, at, 0.07, 600, 0.9, 'bandpass', 0.3);
  voices.play('thud', 0.34, 1.25, pan, at);
  for (let k = 1; k < 5; k++) voices.play('tick', 0.22 + k * 0.03, 0.55 + k * 0.05, pan, at + k * 0.056);
}

/** A pane seating like a wooden piece, with a little weight under it. */
export function snap(voices: Voices, pan: number, at: number): void {
  voices.play('thud', 0.5, 1.9, pan, at);
  voices.tone(430, at, 0.055, 0.17, pan, 'triangle', 250);
  voices.hiss(at, 0.035, 0.13, 1500, 1);
  voices.tone(104, at, 0.13, 0.14, pan, 'triangle', 66);
}

const SOUNDS = { tap, clunk, snap };
/** Everything a pane sounds like on its way home, timed from the press, and then it rings. */
export function play(voices: Voices, fit: Fitting, pane: number, pan: number): void {
  const home = homeAt(fit);
  fit.moves.forEach((m, k) => { if (m.sound) SOUNDS[m.sound](voices, pan, m.at * FRAME, k); });
  ring(voices, pane, home);
}

/** A pane rings on its own note, just after it snaps. */
export function ring(voices: Voices, pane: number, home: number): void {
  voices.chime(noteOf(pane), home + 0.05, 2.6, 0.13);
  voices.chime(noteOf(pane) * 2, home + 0.07, 1.4, 0.03);
}
