import { PEGS } from '../../data/pegs.ts';
import { HAMMER_LINE, PLAY } from '../../data/room.ts';
import { SHAPES } from '../moving/shape.ts';
import type { Glass, World } from '../world.ts';
import { pathOf } from './ropes.ts';

/** From 1 for glass right at a place down to 0 for glass out of a bang's reach. */
const nearness = (g: Glass, x: number, y: number, reach: number): number => Math.max(0, 1 - Math.hypot(g.x - x, g.y - y) / reach);

/** How near a place is to the line between two others. */
function fromLine(x: number, y: number, [ax, ay]: readonly number[], [bx, by]: readonly number[]): number {
  const dx = bx! - ax!, dy = by! - ay!, t = Math.max(0, Math.min(1, ((x - ax!) * dx + (y - ay!) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax! - dx * t, y - ay! - dy * t);
}

/** Nothing that hangs is in the way there: no glass, and no rope, or the peg would seem to hold it. */
function isFree(world: World, x: number, y: number): boolean {
  if (x < PEGS.fromWall || x > PLAY.width - PEGS.fromWall || y > HAMMER_LINE - PEGS.aboveLine) return false;
  if (world.glass.some(g => { const s = SHAPES[g.kind]; return Math.abs(x - g.x) < s.halfWidth + PEGS.r + PEGS.clear && y > g.y + s.top - PEGS.r - PEGS.clear && y < g.y + s.foot + PEGS.r + PEGS.clear; })) return false;
  return !world.ropes.some(rope => { const path = pathOf(rope); return path.some((p, i) => i > 0 && fromLine(x, y, path[i - 1]!, p) < PEGS.r * 1.5); });
}

/** The best place under a piece: the one with the most glass hanging near enough to be hit when it falls there. */
function under(world: World, from: Glass, others: Glass[]): { x: number; y: number; worth: number } | null {
  const { blast } = world.kit, s = SHAPES[from.kind], beside = others.filter(g => g.group !== from.group), lean = Math.sign(beside.reduce((t, g) => t + (g.x - from.x) * nearness(g, from.x, from.y, blast), 0));
  const x = from.x - lean * s.halfWidth * PEGS.aside;
  let best = null;
  for (let y = from.y + s.foot + PEGS.below; y < HAMMER_LINE - PEGS.aboveLine; y += 20) {
    const worth = beside.reduce((t, g) => t + nearness(g, x, y, blast), 0);
    if (worth > (best?.worth ?? 0) && isFree(world, x, y)) best = { x, y, worth };
  }
  return best;
}

/** Puts up as many pegs as the kit says, or as many as find a place, none within a stretch of `noPegs`. Returns whether that is enough. */
export function placePegs(world: World, noPegs: readonly (readonly [number, number])[] = [], least: number = PEGS.least): boolean {
  const { pegs } = world.kit;
  if (!pegs) return true;
  const whole = world.glass.filter(g => g.piece !== null), found = whole.flatMap(g => under(world, g, whole) ?? []).sort((a, b) => b.worth - a.worth);
  const places = found.filter(({ x }) => !noPegs.some(([from, to]) => x > from && x < to));
  for (const { x, y } of places) {
    if (world.pegs.length >= pegs) break;
    if (world.pegs.every(p => Math.hypot(p.x - x, p.y - y) >= PEGS.apart)) world.pegs.push({ round: true, x, y, r: PEGS.r, rests: 0 });
  }
  return world.pegs.length >= Math.min(least, pegs);
}
