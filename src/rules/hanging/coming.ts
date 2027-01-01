import { COMES } from '../../data/coming.ts';
import { GLASS } from '../../data/glass.ts';
import { DRAG, DT, GRAVITY, STEPS_PER_SECOND } from '../../data/motion.ts';
import { BEAM } from '../../data/room.ts';
import { place } from '../moving/outline.ts';
import { SHAPES } from '../moving/shape.ts';
import type { Glass, Mass, Rack, World } from '../world.ts';
import { mayPayOut } from './ropes.ts';

/** What falls at one time, and how far it reaches from side to side. */
interface Load { all: Mass[]; from: number; to: number; giant: boolean }

/** How far a mass reaches from side to side. */
function sides(m: Mass): [number, number] {
  const { kind, placed = [] } = m as Glass, half = (m as Rack).half ?? 0;
  // glass that was hung last has never been moved to its place
  if (kind) place(SHAPES[kind].outline, placed, m);
  const xs = placed.flatMap(o => (o.round ? [o.x - o.r, o.x + o.r] : o.v.map(p => p[0])));
  return [Math.min(m.x - half, ...xs), Math.max(m.x + half, ...xs)];
}

function loadOf(all: Mass[]): Load {
  const ends = all.map(sides);
  return { all, from: Math.min(...ends.map(e => e[0])), to: Math.max(...ends.map(e => e[1])), giant: all.some(m => GLASS[(m as Glass).kind]?.big) };
}

/** What hangs together, or one above the other, from left to right, with anything giant at the end. What is fixed in place ties nothing together. */
function loadsOf({ glass, racks, knots, ropes, joints }: World): Load[] {
  const tied = new Map<Mass, Set<Mass>>([...glass, ...racks, ...knots].filter(m => m.im).map(m => [m, new Set([m])]));
  for (const { a, b } of [...ropes, ...joints]) {
    const one = a.on && tied.get(a.on), other = b.on && tied.get(b.on);
    if (one && other && one !== other) for (const m of other) tied.set(m, one.add(m));
  }
  const loads: Load[] = [];
  for (const next of [...new Set(tied.values())].map(l => loadOf([...l])).sort((p, q) => p.from - q.from)) {
    const last = loads.at(-1);
    if (last && next.from < last.to + COMES.beside) loads.splice(-1, 1, loadOf([...last.all, ...next.all]));
    else loads.push(next);
  }
  return loads.sort((p, q) => Number(p.giant) - Number(q.giant));
}

/** Takes a load back to where it has to start from to hang in its place, still swinging, after so many steps. */
function windBack({ all, giant }: Load, steps: number): void {
  const weight = all.reduce((t, m) => t + 1 / m.im, 0), deep = all.reduce((t, m) => t + (m.y - BEAM) / m.im, 0) / weight, keeps = 1 - DRAG.hung.move * DT;
  let vx = -(giant ? COMES.giantSwings : COMES.swings) * Math.sqrt(GRAVITY * deep), vy: number = COMES.ends, x = 0, y = 0;
  for (let i = 0; i < steps; i++) {
    x -= vx * DT;
    y -= vy * DT;
    vx /= 1 - COMES.calms.swing * DT;
    vy = -y < COMES.slows ? mayPayOut(-y) : vy / keeps - GRAVITY * DT;
  }
  for (const m of all) Object.assign(m, { x: m.x + x, y: m.y + y, ox: m.x + x, oy: m.y + y, oa: m.a, vx, vy, w: 0 });
}

/** Takes a room that hangs at rest up out of sight, from where it falls into its place, one load after another. */
export function comeIn(world: World): void {
  const loads = loadsOf(world), { first, last, giant } = COMES, others = loads.filter(l => !l.giant).length;
  world.coming = { left: Math.round(COMES.spares * STEPS_PER_SECOND), rest: loads.flatMap(l => l.all).map(on => { const { x, y, a, vx, vy, w } = on; return { on, x, y, a, vx, vy, w }; }) };
  loads.forEach((load, i) => windBack(load, Math.round((load.giant ? giant : first + ((last - first) * i) / Math.max(1, others - 1)) * STEPS_PER_SECOND)));
}

/** How far the pegs are out of the wall, from 0 to 1. */
export const pegsOut = ({ left }: NonNullable<World['coming']>): number => Math.max(0, 1 - left / (COMES.pegs * STEPS_PER_SECOND));

/** Puts a room that is coming in to rest at once, as it was hung. */
export function comeToRest(world: World): void {
  for (const { on, ...at } of world.coming?.rest ?? []) Object.assign(on, at, { ox: at.x, oy: at.y, oa: at.a });
  delete world.coming;
}
