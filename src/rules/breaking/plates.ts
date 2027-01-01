import { PLATES } from '../../data/flat.ts';
import { GLASS } from '../../data/glass.ts';
import { DT, GRAVITY } from '../../data/motion.ts';
import { SHAPES } from '../moving/shape.ts';
import { groundAt } from '../moving/spikes.ts';
import { between, roll } from '../random.ts';
import type { Glass, Mass, Plate, Point, World } from '../world.ts';
import { within } from './held.ts';
import { hit } from './hit.ts';
import { outlineOf, type Mesh } from './mesh.ts';
import { areaOf, middleOf } from './sheet.ts';

/** A place in the room as a place on a mass, and the other way round. */
export function placeOn({ x: mx, y: my, a }: Mass, x: number, y: number): Point {
  const c = Math.cos(a), s = Math.sin(a), dx = x - mx, dy = y - my;
  return [dx * c + dy * s, dy * c - dx * s];
}
export function placeIn({ x, y, a }: Mass, [px, py]: Point): Point {
  const c = Math.cos(a), s = Math.sin(a);
  return [x + px * c - py * s, y + px * s + py * c];
}

/** Cells of a flat piece's mesh as a plate, just where they are on a mass and moving as that does. `middle` is where on the piece that mass has its own middle, and a whole unit of area weighs `heavy`. */
function cut(world: World, from: Mass, middle: Point, heavy: number, hue: number, mesh: Mesh, cells: number[]): Plate | null {
  const line = outlineOf(mesh, cells), area = areaOf(line);
  if (line.length < 3 || area < 1) return null;
  const own = middleOf(line), [x, y] = placeIn(from, [own[0] - middle[0], own[1] - middle[1]]);
  return {
    id: world.nextId++, hue, mesh, cells, middle: own, area, outline: line.map(([u, v]): Point => [u - own[0], v - own[1]]),
    x, y, a: from.a, ox: x, oy: y, oa: from.a, vx: from.vx - from.w * (y - from.y), vy: from.vy + from.w * (x - from.x), w: from.w,
    im: 1 / (heavy * area), ii: 0, free: true, waits: 0, met: [],
  };
}

/** Lets go a piece of flat glass after so many seconds. It drifts and turns a little of its own. */
export function plateOf(world: World, g: Glass, mesh: Mesh, cells: number[], waits: number): Plate[] {
  const { width, height } = GLASS[g.kind].flat!, p = cut(world, g, [0, 0], GLASS[g.kind].weight / (width * height), g.hue, mesh, cells), { dice } = world;
  if (!p) return [];
  p.waits = waits;
  p.vx += between(dice, -PLATES.drifts, PLATES.drifts);
  p.w += between(dice, -PLATES.turns, PLATES.turns);
  return [p];
}

/** The corner of a plate that is lowest in the room. */
const lowest = (p: Plate): Point => p.outline.map(q => placeIn(p, q)).reduce((a, b) => (b[1] > a[1] ? b : a));

/** Whether a plate is this near the ground. */
export function isDown(world: World, p: Plate, near: number): boolean {
  const [x, y] = lowest(p);
  return y > groundAt(world, x) - near;
}

/** Parts a plate's cells into a number of pieces, each grown from a cell picked at random. */
function pieces(world: World, { mesh, cells }: Plate, many: number): number[][] {
  const mine = new Set(cells), owner = new Map<number, number>(), out: number[][] = [];
  while (out.length < Math.min(many, cells.length)) {
    const i = cells[Math.floor(roll(world.dice) * cells.length)]!;
    if (!owner.has(i)) { owner.set(i, out.length); out.push([]); }
  }
  // it grows while it is walked
  for (const [i, whose] of owner) {
    out[whose]!.push(i);
    for (const k of mesh.cells[i]!.sides) {
      const s = mesh.sides[k]!, next = s.cells[0] === i ? s.cells[1] : s.cells[0];
      if (!s.cut && mine.has(next) && !owner.has(next)) owner.set(next, whose);
    }
  }
  return out;
}

/** A plate has landed. A great one is crushed at its foot, and the rest of it parts and lands in turn. */
function burst(world: World, p: Plate): void {
  const [x, y] = lowest(p), heavy = 1 / (p.im * p.area), parts = p.area < PLATES.great ? [] : pieces(world, p, Math.max(2, Math.round(p.area / PLATES.great)));
  const far = (i: number) => { const c = p.mesh.cells[i]!, [u, v] = placeIn(p, [c.x - p.middle[0], c.y - p.middle[1]]); return Math.hypot(u - x, v - y); };
  const foot = p.cells.reduce((a, b) => (far(b) < far(a) ? b : a)), crushed = parts.find(cells => cells.includes(foot)) ?? p.cells;
  const into = parts.filter(cells => cells !== crushed).flatMap(cells => cut(world, p, p.middle, heavy, p.hue, p.mesh, cells) ?? []);
  for (const part of into) {
    part.vy = p.vy * PLATES.keeps;
    part.met = [...p.met];
  }
  world.plates.push(...into);
  world.events.push({ type: 'plateBurst', plate: p, x, y, crushed, into });
}

/** Glass in a plate's way is hit by it, once, by the one breaking rule, and the plate goes on. */
function strike(world: World, p: Plate): void {
  for (const g of world.glass) {
    if (g.going || GLASS[g.kind].flat || p.met.includes(g.id) || !within(p.outline, ...placeOn(p, g.x, g.y))) continue;
    p.met.push(g.id);
    const dx = p.vx - g.vx, dy = p.vy - g.vy, speed = Math.hypot(dx, dy), share = g.im / (g.im + p.im);
    hit(world, g, { speed: (speed * (1 / p.im)) / (1 / p.im + 1 / g.gim), x: g.x, y: g.y + SHAPES[g.kind].top * 0.6, by: 'glass' });
    g.vx += dx * share * PLATES.shoves;
    g.vy += dy * share * PLATES.shoves;
  }
}

/** Moves every plate on by one step, and bursts those that have landed. */
export function movePlates(world: World): void {
  const down: Plate[] = [];
  for (const p of world.plates) {
    p.ox = p.x; p.oy = p.y; p.oa = p.a;
    if (p.waits > 0) { p.waits -= DT; continue; }
    p.vy += GRAVITY * DT;
    p.x += p.vx * DT; p.y += p.vy * DT; p.a += p.w * DT;
    strike(world, p);
    if (isDown(world, p, PLATES.touches)) down.push(p);
  }
  if (!down.length) return;
  world.plates = world.plates.filter(p => !down.includes(p));
  for (const p of down) burst(world, p);
}
