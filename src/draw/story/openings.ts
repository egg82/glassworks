import { COLOURS } from '../../data/colours.ts';
import type { Rgb } from '../../data/light.ts';
import { OLD_GLASS } from '../../data/story.ts';
import { buildMesh } from '../../rules/breaking/mesh.ts';
import type { Dice } from '../../rules/random.ts';
import { shape } from '../window/cut.ts';

/** A piece of the old window. Places are in window units, and `home` ones are seen from the opening's own side: aside, then outward. */
export interface Splinter {
  x: number; y: number;
  /** The opening it comes from: 0 the middle, 1 a petal, 2 a round, 3 what lies between two rounds. And which way outward that is. */
  kind: number; out: readonly [number, number];
  tint: Rgb;
  /** Three to a triangle, each with how far it is from the piece's edge. */
  tips: { x: number; y: number; edge: number }[];
}

const TURN = Math.PI / 6, SA = Math.sin(TURN / 2), CA = Math.cos(TURN / 2);
/** About how long a piece is, and how far apart the places are that say which openings it reaches. */
const SIZE = 0.1, STEP = 0.011;
const { hypot, abs, max, min, sin, cos, round, floor } = Math;
const quat = (x: number, y: number, c: number, r: number) => { const a = max(abs(x), abs(y)), b = min(abs(x), abs(y)); return min(hypot(a - c, b) - r, hypot(a, b) - c * 1.12); };

/** How far a place lies outside what is between two rounds: the shader's `between`. */
function between(x: number, y: number): number {
  const qx = abs(SA * y - CA * abs(x)), qy = CA * y + SA * abs(x), qu = quat(x, y - 0.815, 0.035, 0.034);
  return min(qu, max(hypot(x, y) - 0.952, 0.6 - hypot(x, y), 0.018 - min(hypot(qx, qy - 0.842) - 0.08, qu, shape(1, qx, qy))));
}

/** Which opening a place is in, as four times the part of the turn plus the kind, or -1 for stone. */
function openingAt(x: number, y: number): number {
  const r = hypot(x, y), turn = Math.atan2(x, -y);
  if (r < 0.19) return shape(0, x, y) < 0 ? 0 : -1;
  const near = round(turn / TURN), off = turn - near * TURN, part = (near + 12) % 12, side = sin(off) * r, up = cos(off) * r;
  if (shape(1, side, up) < 0) return part * 4 + 1;
  if (shape(2, side, up) < 0) return part * 4 + 2;
  const gap = floor(turn / TURN), lean = turn - (gap + 0.5) * TURN;
  return between(sin(lean) * r, cos(lean) * r) < 0 ? ((gap + 12) % 12) * 4 + 3 : -1;
}

const NAMES = ['middle', 'petal', 'round', 'between'] as const;
const tintOf = (kind: number, part: number): Rgb => COLOURS[OLD_GLASS[NAMES[kind]!][part % 2]!]!.glass;
/** For the floor's shader: the colour of every kind of opening, the even ones and then the odd. */
export const OLD_TINTS = new Float32Array(NAMES.flatMap((_, kind) => [0, 1].flatMap(part => [...tintOf(kind, part), 1])));

/** Cuts the whole window into pieces that make it exactly. None spans two openings. */
export function cutWindow(dice: Dice): Splinter[] {
  const mesh = buildMesh(dice, { left: -1, right: 1, top: -1, bottom: 1, inside: (x, y) => hypot(x, y) < 1 }, SIZE), cells = mesh.cells.filter(c => c.inside);
  const reached = cells.map(() => new Map<number, { x: number; y: number; n: number }>());
  for (let x = -1; x < 1; x += STEP) for (let y = -1; y < 1; y += STEP) {
    const opening = hypot(x, y) < 0.96 ? openingAt(x, y) : -1;
    if (opening < 0) continue;
    let best = 0, least = Infinity;
    cells.forEach((c, i) => { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < least) { least = d; best = i; } });
    const sum = reached[best]!.get(opening) ?? { x: 0, y: 0, n: 0 };
    reached[best]!.set(opening, { x: sum.x + x, y: sum.y + y, n: sum.n + 1 });
  }
  return cells.flatMap((cell, i) => [...reached[i]!].map(([opening, { x, y, n }]): Splinter => {
    const kind = opening % 4, part = floor(opening / 4), turn = (part + (kind === 3 ? 0.5 : 0)) * TURN, corners = cell.corners.map(c => mesh.corners[c]!);
    const tips = corners.flatMap((p, k) => {
      const q = corners[(k + 1) % corners.length]!, edge = abs((q.x - p.x) * (cell.y - p.y) - (q.y - p.y) * (cell.x - p.x)) / (hypot(q.x - p.x, q.y - p.y) || 1);
      return [{ x: cell.x, y: cell.y, edge }, { x: p.x, y: p.y, edge: 0 }, { x: q.x, y: q.y, edge: 0 }];
    });
    return { x: x / n, y: y / n, kind, out: kind ? [sin(turn), -cos(turn)] : [0, -1], tint: tintOf(kind, part), tips };
  }));
}
