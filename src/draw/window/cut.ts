import { PANES, type Pane } from '../../data/panes.ts';
import { ROSE } from '../../data/room.ts';
import { buildMesh, connected, crumble, type Mesh } from '../../rules/breaking/mesh.ts';
import { roll, type Dice } from '../../rules/random.ts';
import { middleOf } from '../../rules/unlocking/places.ts';

/** A corner of a triangle: its place in the room, its place in the pane, and how far it is from the nearest cut, all but the first in window units. */
export type Tip = [x: number, y: number, side: number, out: number, edge: number];
/** A piece of a pane: its middle in the room, how much of the pane it is, which of the pane's parts it comes with, from 0, and its triangles, three tips each. */
export interface Piece { x: number; y: number; share: number; part: number; tips: Tip[] }

/** By ring: about how many pieces a pane is cut into, and where its middle is, outward, and how far it reaches from there. */
const CUTS = [{ pieces: 30, middle: 0, reach: 0.19 }, { pieces: 26, middle: 0.46, reach: 0.29 }, { pieces: 13, middle: 0.842, reach: 0.085 }] as const;
/** Cells to a piece, and how much longer than wide a cell is. */
const CELLS = 1, LONG = 1.9;
const { hypot, abs, max, min, sin, cos, sqrt } = Math;

const quat = (x: number, y: number) => { const a = max(abs(x), abs(y)), b = min(abs(x), abs(y)); return min(hypot(a - 0.07, b) - 0.052, hypot(a, b) - 0.0784); };
/** How far a place lies outside a pane: the shader's `shape`. */
export function shape(ring: Pane['ring'], x: number, y: number): number {
  const r = hypot(x, y), s = abs(x);
  if (ring === 0) return min(quat(x, y), max(r - 0.176, 0.013 - quat(x, y)));
  if (ring === 2) return hypot(x, y - 0.842) - 0.08;
  const wedge = max(s * 0.9659258 - y * 0.2588190 + 0.013, 0.206 - r, y - 0.59);
  return min(wedge, hypot(x, y - 0.655) - 0.07, hypot(x, y - 0.59) - 0.092, hypot(s - 0.075, y - 0.605) - 0.062);
}

/** Places spread evenly over a pane, each standing for `STEP` squared of it. */
const STEP = 0.004;
function samples({ ring }: Pane): [number, number][] {
  const { middle, reach } = CUTS[ring], out: [number, number][] = [];
  for (let x = -reach; x < reach; x += STEP) for (let y = -reach; y < reach; y += STEP) if (shape(ring, x, y + middle) < 0) out.push([x, y + middle]);
  return out;
}

/** Which piece each cell belongs to. A piece with too little glass in it to be seen joins the one it touches most. */
function owners(m: Mesh, glass: number[], least: number): Map<number, number> {
  const of = new Map<number, number>(), size: number[] = [];
  connected(m).forEach((group, i) => { group.forEach(c => of.set(c, i)); size[i] = group.reduce((t, c) => t + glass[c]!, 0); });
  for (const small of size.keys()) {
    if (size[small]! >= least) continue;
    const beside = new Map<number, number>();
    for (const { cells: [a, b] } of m.sides) {
      const p = of.get(a), q = of.get(b), other = p === small ? q : q === small ? p : undefined;
      if (other !== undefined && other !== small) beside.set(other, (beside.get(other) ?? 0) + 1);
    }
    const into = [...beside].sort((p, q) => q[1] - p[1])[0]?.[0];
    if (into === undefined) continue;
    size[into]! += size[small]!;
    size[small] = Infinity;
    for (const [c, whose] of of) if (whose === small) of.set(c, into);
  }
  return of;
}

/** Cuts a pane into pieces that make it exactly, the way glass is crumbled when it breaks. */
function cutPane(pane: Pane, i: number): Piece[] {
  const dice: Dice = { state: i * 977 + 5 }, { pieces, middle, reach } = CUTS[pane.ring], all = samples(pane);
  // the mesh is squeezed along a slant that differs from pane to pane, so its cells come out as long shards
  const slant = roll(dice) * Math.PI, c = cos(slant), s = sin(slant), wide = 1 / sqrt(LONG), long = sqrt(LONG), far = reach * 1.9;
  const toPane = (a: number, b: number): [number, number] => [a * wide * c - b * long * s, a * wide * s + b * long * c + middle];
  const mesh = buildMesh(dice, { left: -far, right: far, top: -far, bottom: far, inside: () => false }, sqrt((all.length * STEP * STEP) / (pieces * CELLS * 0.87)));
  const sites = mesh.cells.map(({ x, y }) => toPane(x, y)), squeeze = ([x, y]: readonly number[]) => [(x! * c + (y! - middle) * s) / wide, ((y! - middle) * c - x! * s) / long];
  const glass = mesh.cells.map(() => 0);
  for (const at of all) {
    const [a, b] = squeeze(at) as [number, number];
    let best = 0, least = Infinity;
    mesh.cells.forEach((cell, k) => { const d = (cell.x - a) ** 2 + (cell.y - b) ** 2; if (d < least) { least = d; best = k; } });
    glass[best]!++;
  }
  mesh.cells.forEach((cell, k) => { cell.inside = glass[k]! > 0; });
  crumble(mesh, dice, CELLS);
  const of = owners(mesh, glass, (all.length / pieces) * 0.3), out = new Map<number, Piece>();
  const [mx, my] = middleOf(pane), r = hypot(mx, my), dx = r ? mx / r : 0, dy = r ? my / r : -1;
  const tip = ([side, up]: readonly [number, number], edge: number): Tip => [ROSE.x + ROSE.r * (dx * up - dy * side), ROSE.y + ROSE.r * (dy * up + dx * side), side, up, edge];
  for (const [cell, whose] of of) {
    const piece = out.get(whose) ?? { x: 0, y: 0, share: 0, part: 0, tips: [] }, { corners, sides } = mesh.cells[cell]!, site = sites[cell]!, [x, y] = tip(site, 0), n = glass[cell]! / all.length;
    out.set(whose, piece);
    piece.x += x * n; piece.y += y * n; piece.share += n;
    sides.forEach((k, j) => {
      const { cells } = mesh.sides[k]!, next = of.get(cells[0] === cell ? cells[1] : cells[0]), cut = next !== undefined && next !== whose;
      const [p, q] = [corners[j]!, corners[(j + 1) % corners.length]!].map(at => toPane(mesh.corners[at]!.x, mesh.corners[at]!.y)) as [[number, number], [number, number]];
      const high = abs((q[0] - p[0]) * (site[1] - p[1]) - (q[1] - p[1]) * (site[0] - p[0])) / (hypot(q[0] - p[0], q[1] - p[1]) || 1);
      piece.tips.push(tip(site, cut ? high : 1), tip(p, cut ? 0 : 1), tip(q, cut ? 0 : 1));
    });
  }
  return inParts([...out.values()].map(p => ({ ...p, x: p.x / p.share, y: p.y / p.share })), pane, [dx, dy]);
}

/** Shares a pane's pieces out among its parts, about the same glass to each. They are laid as a glazier would, from the lead at one end to the other: outward in a petal, and up from the foot in the round ones. */
function inParts(pieces: Piece[], { ring, parts }: Pane, [dx, dy]: readonly [number, number]): Piece[] {
  const up = (p: Piece) => (ring === 1 ? p.x * dx + p.y * dy : -p.y);
  let laid = 0;
  return pieces.sort((a, b) => up(a) - up(b)).map(p => {
    const part = min(parts.length - 1, Math.floor((laid + p.share / 2) * parts.length));
    laid += p.share;
    return { ...p, part };
  });
}

const cut: Piece[][] = [];
/** A pane's pieces. Cutting takes long enough to be felt, so ask once before they are needed. */
export const piecesOf = (i: number): Piece[] => (cut[i] ??= cutPane(PANES[i]!, i));
