import { roll, type Dice } from '../random.ts';
import type { Point } from '../world.ts';

/** A patch of glass. The mesh is only ever seen where a crack has run along it. */
export interface Cell { x: number; y: number; corners: number[]; sides: number[]; inside: boolean }
export interface Side { a: number; b: number; cells: [number, number]; cut: boolean }
export interface Corner { x: number; y: number; homeX: number; homeY: number; sides: number[] }
export interface Mesh { spacing: number; cells: Cell[]; corners: Corner[]; sides: Side[] }

/** Inside is asked in the piece's own frame. */
export interface Region { left: number; right: number; top: number; bottom: number; inside(x: number, y: number): boolean }

type Marked = [x: number, y: number, beyond: number];

/** Uneven points on a six-sided grid, so cells differ but none is tiny. */
function scatter(dice: Dice, r: Region, spacing: number): { points: Point[]; across: number } {
  const out: Point[] = [], rise = spacing * 0.87, across = Math.ceil((r.right - r.left) / spacing) + 4;
  for (let j = -2; r.top + j * rise < r.bottom + 2 * spacing; j++) {
    for (let i = -2; i < across - 2; i++) {
      out.push([r.left + (i + (j & 1) * 0.5 + (roll(dice) - 0.5) * 0.8) * spacing, r.top + (j + (roll(dice) - 0.5) * 0.8) * rise]);
    }
  }
  return { points: out, across };
}

/** The ground nearer to one point than to any other. Each corner remembers which point lies across the side that leaves it. */
function around(points: Point[], across: number, i: number, spacing: number): Marked[] {
  const [x, y] = points[i]!, far = spacing * 3;
  let shape: Marked[] = [[x - far, y - far, -1], [x + far, y - far, -2], [x + far, y + far, -3], [x - far, y + far, -4]];
  const near: [number, number][] = [], row = Math.floor(i / across), column = i % across;
  for (let v = Math.max(0, row - 2); v <= row + 2; v++) {
    for (let u = Math.max(0, column - 2); u <= Math.min(across - 1, column + 2); u++) {
      const k = v * across + u, p = points[k];
      if (p && k !== i) near.push([(p[0] - x) ** 2 + (p[1] - y) ** 2, k]);
    }
  }
  near.sort((p, q) => p[0] - q[0]);
  const furthest = () => shape.reduce((most, p) => Math.max(most, (p[0] - x) ** 2 + (p[1] - y) ** 2), 0);
  let most = furthest();
  for (const [away, k] of near) {
    // from here on, halfway to the next point lies past every corner
    if (away > most * 4.001) break;
    const nx = points[k]![0] - x, ny = points[k]![1] - y, half = (nx * nx + ny * ny) / 2;
    const d = shape.map(p => (p[0] - x) * nx + (p[1] - y) * ny - half);
    if (d.every(v => v <= 0)) continue;
    const kept: Marked[] = [];
    shape.forEach((p, m) => {
      const n = (m + 1) % shape.length, q = shape[n]!, a = d[m]!, b = d[n]!;
      if (a <= 0) kept.push(p);
      if ((a <= 0) === (b <= 0)) return;
      const u = a / (a - b);
      kept.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, a <= 0 ? k : p[2]]);
    });
    shape = kept;
    most = furthest();
  }
  return shape;
}

export function buildMesh(dice: Dice, region: Region, spacing: number): Mesh {
  const { points, across } = scatter(dice, region, spacing), mesh: Mesh = { spacing, cells: [], corners: [], sides: [] };
  const cornerAt = new Map<number, number>(), sideAt = new Map<number, number>(), many = points.length;
  points.forEach(([x, y], i) => {
    const shape = around(points, across, i, spacing), n = shape.length, rim = shape.some(p => p[2] < 0);
    const cell: Cell = { x, y, corners: [], sides: [], inside: !rim && (region.inside(x, y) || shape.some(p => region.inside(p[0], p[1]))) };
    mesh.cells.push(cell);
    if (rim) return;
    shape.forEach((p, m) => {
      const q = shape[(m + n - 1) % n]![2], low = Math.min(i, q, p[2]), high = Math.max(i, q, p[2]), key = (low * many + i + q + p[2] - low - high) * many + high;
      let c = cornerAt.get(key);
      if (c === undefined) {
        c = mesh.corners.push({ x: p[0], y: p[1], homeX: p[0], homeY: p[1], sides: [] }) - 1;
        cornerAt.set(key, c);
      }
      cell.corners.push(c);
    });
    shape.forEach((p, m) => {
      const a = cell.corners[m]!, b = cell.corners[(m + 1) % n]!, key = Math.min(i, p[2]) * many + Math.max(i, p[2]);
      let s = sideAt.get(key);
      if (s === undefined) {
        s = mesh.sides.push({ a, b, cells: [i, p[2]], cut: false }) - 1;
        sideAt.set(key, s);
        mesh.corners[a]!.sides.push(s);
        mesh.corners[b]!.sides.push(s);
      }
      cell.sides.push(s);
    });
  });
  return mesh;
}

/** How many of a side's two cells are glass: 2 within it, 1 on its edge, 0 beyond it. */
export const glassBeside = (m: Mesh, s: Side): number =>
  Number(!!m.cells[s.cells[0]]?.inside) + Number(!!m.cells[s.cells[1]]?.inside);
/** A crack or the piece's own edge already reaches this corner. */
export const isOpen = (m: Mesh, corner: number): boolean =>
  m.corners[corner]!.sides.some(k => m.sides[k]!.cut || glassBeside(m, m.sides[k]!) === 1);
export const otherEnd = (s: Side, corner: number): number => (s.a === corner ? s.b : s.a);

export function nearestCorner(m: Mesh, x: number, y: number): number {
  let best = -1, least = Infinity;
  m.corners.forEach((c, i) => {
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < least && c.sides.some(k => glassBeside(m, m.sides[k]!) > 0)) { least = d; best = i; }
  });
  return best;
}

/** Groups of cells that nothing parts any more. */
export function connected(m: Mesh): number[][] {
  const seen = new Uint8Array(m.cells.length), out: number[][] = [];
  m.cells.forEach((cell, first) => {
    if (!cell.inside || seen[first]) return;
    const group = [first];
    seen[first] = 1;
    for (const i of group) for (const k of m.cells[i]!.sides) {
      const s = m.sides[k]!, next = s.cells[0] === i ? s.cells[1] : s.cells[0];
      if (s.cut || seen[next] || !m.cells[next]?.inside) continue;
      seen[next] = 1;
      group.push(next);
    }
    out.push(group);
  });
  return out;
}

/** Parts the whole mesh into bits of about `size` cells, each grown from a cell picked at random. */
export function crumble(m: Mesh, dice: Dice, size: number): void {
  const inside = m.cells.flatMap((c, i) => (c.inside ? [i] : [])), owner = new Map<number, number>();
  for (const i of inside) if (roll(dice) < 1 / size) owner.set(i, i);
  if (!owner.size && inside.length) owner.set(inside[0]!, inside[0]!);
  for (const [i, whose] of owner) for (const k of m.cells[i]!.sides) {
    const s = m.sides[k]!, next = s.cells[0] === i ? s.cells[1] : s.cells[0];
    if (m.cells[next]?.inside && !owner.has(next)) owner.set(next, whose);
  }
  for (const s of m.sides) if (glassBeside(m, s) === 2 && owner.get(s.cells[0]) !== owner.get(s.cells[1])) s.cut = true;
}

/** The outside of a group of cells, corner by corner. */
export function outlineOf(m: Mesh, group: number[]): Point[] {
  const mine = new Set(group), next = new Map<number, number>();
  for (const i of group) {
    const { corners, sides } = m.cells[i]!;
    sides.forEach((k, j) => {
      const s = m.sides[k]!;
      if (!mine.has(s.cells[0] === i ? s.cells[1] : s.cells[0])) next.set(corners[j]!, corners[(j + 1) % corners.length]!);
    });
  }
  let best: Point[] = [];
  for (const start of [...next.keys()]) {
    const loop: Point[] = [];
    for (let c: number | undefined = start; c !== undefined && next.has(c);) {
      loop.push([m.corners[c]!.x, m.corners[c]!.y]);
      const to = next.get(c);
      next.delete(c);
      c = to;
    }
    if (loop.length > best.length) best = loop;
  }
  return best;
}
