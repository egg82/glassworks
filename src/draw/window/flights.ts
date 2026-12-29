import { ROSE } from '../../data/room.ts';
import { between, roll, type Dice } from '../../rules/random.ts';
import { COLOUR, type Props } from '../props.ts';
import type { Piece } from './cut.ts';

/** Seconds in a frame. The times below are in frames, sixtieths of a second. */
export const FRAME = 1 / 60;
type Spot = readonly [number, number];
/** One piece's way home, in frames: when it sets off and lands, its curve, how far it turns and tumbles, and whether it waits over its place for the snap. */
export interface Flight { piece: Piece; off: number; land: number; curve: readonly [Spot, Spot, Spot]; turn: number; tumble: number; axis: number; last: boolean }
/** A pane coming home in pieces: the pieces in the order they land, the frames that clink, with how many land on each, the frame it snaps home on, which of its parts this is, and whether that makes it `whole`. Any other part lies still from that frame, and nothing snaps. */
export interface Filling { flights: Flight[]; clinks: { at: number; many: number }[]; home: number; calm: boolean; part: number; whole: boolean }
/** How a piece is held: where its middle is, its turn, how flat it lies to the eye, its size, how hot it is, how nearly it is set, and how much of it shows. */
export interface Held { x: number; y: number; turn: number; flat: number; size: number; heat: number; set: number; show: number }

/** In frames: when the first piece and the last but one land, when the last stops waiting, and when it is home. */
const FIRST = 20, REST = 46, GO = 51, SNAP = 54;
/** The glass for it goes from the heap into the fire first: the flare comes with it, in seconds from the press, and in frames the first pieces set off this long after it, within so many more. */
const BURNS_AT = 0.2, SETS_OFF = { after: 9, within: 4 };
/** With reduced motion: how long a piece takes to show, when the clinks come, and the snap. */
const FADE = 10, CALM = [12, 20, 28, 36], CALM_SNAP = 44;
/** Just out of sight below and to the right of the window, on the way from the furnace. */
const FROM = { x: 2420, y: 1270 };

/** The furnace flares at once where the pieces will come from. Seconds until the flare has died down. */
const FLARES_FOR = 0.35;
export function flare(props: Props, age: number): void {
  const since = age - BURNS_AT, left = since < 0 ? 0 : Math.max(0, 1 - since / FLARES_FOR) ** 2;
  if (left > 0) for (const [size, bright] of [[430, 0.7], [200, 1.6]] as const) props.glow(FROM.x, FROM.y, size, COLOUR.flame, bright * left);
}
/** How much of its glow an open pane keeps while it fills: all of it until the first piece lands, so that the press is seen to take. */
export const glowLeft = ({ clinks }: Filling, age: number): number => Math.exp(-Math.max(0, age - clinks[0]!.at * FRAME) * 9);

const glide = (t: number) => 1 - (1 - t) ** 1.45;
const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** Pieces land in a loose sweep across the pane, each pane its own way, and the biggest is kept for last. */
function inOrder(pieces: Piece[], dice: Dice): Piece[] {
  const way = roll(dice) * Math.PI * 2, reach = Math.max(...pieces.map(p => Math.hypot(p.x - pieces[0]!.x, p.y - pieces[0]!.y)));
  const biggest = pieces.reduce((a, b) => (b.share > a.share ? b : a));
  const when = new Map(pieces.map(p => [p, p === biggest ? Infinity : (p.x * Math.cos(way) + p.y * Math.sin(way)) / reach + roll(dice) * 0.7]));
  return [...pieces].sort((a, b) => when.get(a)! - when.get(b)!);
}

/** The curves of one pane bend the same way and come in from about the same side, so together they are a stream. */
function flightsOf(pieces: Piece[], dice: Dice, calm: boolean, whole: boolean): Flight[] {
  const hand = roll(dice) < 0.5 ? -1 : 1, bend = between(dice, 0.10, 0.26) * hand, swing = between(dice, 0.5, 1.1) * hand, n = pieces.length - 1;
  return inOrder(pieces, dice).map((piece, k): Flight => {
    const last = whole && k === n, u = Math.min(1, k / Math.max(1, n - 1)), x = FROM.x + between(dice, -70, 70), y = FROM.y + between(dice, -110, 110);
    const dx = piece.x - x, dy = piece.y - y, aside = bend * (0.5 + u) + between(dice, -0.07, 0.07), into = Math.atan2(-dy, -dx) + swing * between(dice, 0.6, 1.3), near = ROSE.r * between(dice, 0.35, 0.65);
    const land = calm ? last ? CALM_SNAP : CALM[Math.floor(u * 3.99)]! : last ? REST : Math.round(FIRST + (REST - FIRST) * Math.min(1, Math.max(0, u + (k && k < n - 1 ? between(dice, -0.07, 0.07) : 0))));
    return {
      piece, land, last, off: calm ? land - FADE : SETS_OFF.after + roll(dice) * SETS_OFF.within, turn: between(dice, -3, 3), tumble: between(dice, 0.7, 1.6) * Math.PI * 2, axis: roll(dice) * Math.PI,
      curve: [[x, y], [x + dx * 0.4 - dy * aside, y + dy * 0.4 + dx * aside], [piece.x + Math.cos(into) * near, piece.y + Math.sin(into) * near]],
    };
  }).sort((a, b) => Number(a.last) - Number(b.last) || a.land - b.land);
}

/** Works out how the pieces of one part of a pane come home. The same part always fills the same way. */
export function fillingOf(pane: number, all: Piece[], part: number, whole: boolean, calm: boolean): Filling {
  const flights = flightsOf(all.filter(p => p.part === part), { state: pane * 7919 + part * 131 + 3 }, calm, whole), many = new Map<number, number>();
  for (const { land, last } of flights) if (!last) many.set(land, (many.get(land) ?? 0) + 1);
  return { flights, calm, part, whole, home: calm ? CALM_SNAP : SNAP, clinks: [...many].map(([at, many]) => ({ at, many })) };
}

/** How hard a pane that has just snapped home still shakes what is round it, `since` seconds after. */
export const jolt = (since: number): number => since < 0 ? 0 : Math.exp(-since * 20) * Math.cos(since * 75);

/** Where a piece's middle is, part `t` of the way along its curve. */
function along({ curve: [a, b, c], piece }: Flight, t: number): Spot {
  const s = 1 - t, i = s * s * s, j = 3 * s * s * t, k = 3 * s * t * t, l = t * t * t;
  return [a[0] * i + b[0] * j + c[0] * k + piece.x * l, a[1] * i + b[1] * j + c[1] * k + piece.y * l];
}

/** How a piece is held, `age` seconds after the press. */
export function heldAt(flight: Flight, age: number, calm: boolean): Held {
  const { piece, off, land, turn, tumble, last } = flight, now = age / FRAME, t = Math.max(0, Math.min(1, (now - off) / (land - off)));
  if (calm) return { x: piece.x, y: piece.y, turn: 0, flat: 1, size: 1, heat: 0, set: 1, show: smooth(t) };
  const k = glide(t), [x, y] = along(flight, k), left = 1 - k, cooled = Math.max(0, now - land);
  // the last piece waits a little proud of its place, still warm, then goes in
  const wait = last ? 1 - Math.max(0, Math.min(1, (now - GO) / (SNAP - GO))) ** 1.7 : 0, [, , c] = flight.curve, short = 0.09 * wait * k;
  return {
    x: x + (c[0] - piece.x) * short, y: y + (c[1] - piece.y) * short, turn: turn * left + 0.22 * Math.sign(turn) * wait, flat: Math.cos(tumble * left), size: 1 + 0.8 * left + 0.35 * wait * k,
    heat: Math.max(0, 1 - 0.8 * k * k) * Math.exp(-cooled * (last ? 0.05 : 0.2)), set: smooth((k - 0.75) * 4) * (1 - wait), show: now < off ? 0 : 1,
  };
}
