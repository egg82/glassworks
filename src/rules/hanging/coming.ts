import { COMES } from '../../data/coming.ts';
import { HELPING } from '../../data/helping.ts';
import { GLASS } from '../../data/glass.ts';
import { DRAG, DT, GRAVITY, STEPS_PER_SECOND } from '../../data/motion.ts';
import { BEAM, PLAY } from '../../data/room.ts';
import { place } from '../moving/outline.ts';
import { SHAPES } from '../moving/shape.ts';
import type { Glass, Mass, Peg, Rack, World } from '../world.ts';

/** What is tied or joined together and falls as one. `aside` is how fast it goes to the side as it is caught. */
interface Hang { all: Mass[]; parts: Part[]; left: number; right: number; giant: boolean; aside: number }
/** How far a mass reaches, and the number that all it is joined to has too. */
interface Part { group: number; left: number; right: number; top: number; foot: number }
/** What falls at one time, and how far it reaches to the right. */
interface Load { hangs: Hang[]; to: number; giant: boolean }

function partOf(m: Mass): Part {
  const { kind, placed = [], group = -m.id } = m as Glass, half = (m as Rack).half ?? 0;
  // glass that was hung last has never been moved to its place
  if (kind) place(SHAPES[kind].outline, placed, m);
  const reach = (from: number, k: 0 | 1) => placed.flatMap(o => (o.round ? [(k ? o.y : o.x) - o.r, (k ? o.y : o.x) + o.r] : o.v.map(p => p[k]))).concat(from);
  const xs = [m.x - half, ...reach(m.x + half, 0)], ys = reach(m.y, 1);
  return { group, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), foot: Math.max(...ys) };
}

/** A peg doesn't swing with the rest, so what does stays further off it. */
function pegPart({ x, y, r }: Peg): Part {
  const far = r + COMES.offPegs;
  return { group: NaN, left: x - far, right: x + far, top: y - far, foot: y + far };
}

function hangOf(all: Mass[]): Hang {
  const parts = all.map(partOf);
  return { all, parts, left: Math.min(...parts.map(p => p.left)), right: Math.max(...parts.map(p => p.right)), giant: all.some(m => GLASS[(m as Glass).kind]?.big || (m as Rack).giant), aside: 0 };
}

/** What hangs together, from left to right. What is fixed in place ties nothing together. */
function hangsOf({ glass, racks, knots, ropes, joints }: World): Hang[] {
  const tied = new Map<Mass, Set<Mass>>([...glass, ...racks, ...knots].filter(m => m.im && !m.free).map(m => [m, new Set([m])]));
  for (const { a, b } of [...ropes, ...joints, ...glass.map(g => ({ a: { on: g }, b: { on: g.standsOn?.board } }))]) {
    const one = a.on && tied.get(a.on), other = b.on && tied.get(b.on);
    if (one && other && one !== other) for (const m of other) tied.set(m, one.add(m));
  }
  return [...new Set(tied.values())].map(l => hangOf([...l])).sort((p, q) => p.left - q.left);
}

/** How much space a part has beside it, up to the nearest wall or to what hangs at its height. */
function spaceBeside(p: Part, others: Part[]): number {
  const near = others.filter(o => o.group !== p.group && p.top < o.foot + COMES.beside && o.top < p.foot + COMES.beside);
  return Math.max(0, Math.min(p.left, PLAY.width - p.right, ...near.map(o => Math.max(o.left - p.right, p.left - o.right))));
}

/** How fast it may go to the side, so that none of its glass swings further than it should. */
function speedAside({ all, parts, giant }: Hang, others: Part[], share: number): number {
  // a long tube that lies goes by how thick it is
  const wide = (group: number) => { const own = parts.filter(p => p.group === group), most = (k: 'right' | 'foot') => Math.max(...own.map(p => p[k])), least = (k: 'left' | 'top') => Math.min(...own.map(p => p[k])); return Math.min(most('right') - least('left'), most('foot') - least('top')); };
  const speeds = parts.filter((_, i) => (all[i] as Glass).kind).map(p => {
    const far = Math.min((giant ? COMES.giantSwings : share) * wide(p.group), COMES.space * spaceBeside(p, others)), turns = Math.sqrt(GRAVITY / ((p.top + p.foot) / 2 - BEAM));
    // what the calming takes from it on the way out is added
    return far * turns * Math.exp((COMES.calms.swing * Math.PI) / (4 * turns));
  });
  return speeds.length ? Math.min(...speeds) : 0;
}

/** What hangs one above the other falls together. Anything giant comes at the end. */
function loadsOf(hangs: Hang[]): Load[] {
  const loads: Load[] = [];
  for (const hang of hangs) {
    const last = loads.at(-1), to = hang.right;
    if (last && hang.left < last.to + COMES.beside) Object.assign(last, { hangs: [...last.hangs, hang], to: Math.max(last.to, to), giant: last.giant || hang.giant });
    else loads.push({ hangs: [hang], to, giant: hang.giant });
  }
  return loads.sort((p, q) => Number(p.giant) - Number(q.giant));
}

/** How fast a thing may fall that is still so far above its place. */
const mayFall = (above: number): number => Math.sqrt(COMES.ends ** 2 + ((COMES.speed ** 2 - COMES.ends ** 2) * Math.max(0, above)) / COMES.slows);

/** How much of the sideways speed it ends with it gets while it is slowed by so much. */
const turnsAside = (slowed: number): number => slowed / (COMES.speed - COMES.ends);

/** Slows what falls in as it nears its place, and sends it aside. A rope alone can't: a short one is nearly level until the glass is down. */
export function slowDown({ rest }: NonNullable<World['coming']>): void {
  for (const { on, y, aside } of rest) {
    const slowed = on.vy - mayFall(y - on.y);
    if (on.free || slowed <= 0 || on.y > y) continue;
    on.vx -= aside * turnsAside(slowed);
    on.vy -= slowed;
  }
}

/** Takes what hangs together back to where it has to start from to hang in its place, still swinging, after so many steps. */
function windBack({ all, aside }: Hang, steps: number): void {
  const keeps = 1 - DRAG.hung.move * DT;
  let vx = -aside, vy: number = COMES.ends, x = 0, y = 0;
  for (let i = 0; i < steps; i++) {
    x -= vx * DT;
    y -= vy * DT;
    vx /= 1 - COMES.calms.swing * DT;
    const was = vy;
    vy = -y < COMES.slows ? mayFall(-y) : vy / keeps - GRAVITY * DT;
    vx = Math.min(0, vx + aside * turnsAside(Math.max(0, vy - was)));
  }
  for (const m of all) Object.assign(m, { x: m.x + x, y: m.y + y, ox: m.x + x, oy: m.y + y, oa: m.a, vx, vy, w: 0 });
}

/** Takes a room that hangs at rest up out of sight, from where it falls into its place, one load after another. */
export function comeIn(world: World): void {
  const hangs = hangsOf(world), loads = loadsOf(hangs), { first, last, giant } = COMES, others = loads.filter(l => !l.giant).length;
  const inTheWay = [...hangs.flatMap(h => h.parts), ...world.pegs.map(pegPart)], share = world.glass.some(g => GLASS[g.kind].goesOff) ? COMES.flakesSwing : COMES.swings;
  for (const h of hangs) h.aside = speedAside(h, inTheWay, share);
  world.settles = Math.round(COMES.calms.lasts * STEPS_PER_SECOND);
  world.coming = { left: Math.round(COMES.spares * STEPS_PER_SECOND), rest: hangs.flatMap(({ all, aside }) => all.map(on => { const { x, y, a, vx, vy, w } = on; return { on, aside, x, y, a, vx, vy, w }; })) };
  loads.forEach((load, i) => {
    const steps = Math.round((load.giant ? giant : first + ((last - first) * i) / Math.max(1, others - 1)) * STEPS_PER_SECOND);
    for (const h of load.hangs) windBack(h, steps);
  });
}

/** Whether this is glass that is coming in, which nothing harms. What lay in the room before it is no safer than ever. */
export const isComing = ({ coming }: World, g: Mass | null): boolean => !!coming?.rest.some(r => r.on === g);

/** How far the pegs are out of the wall, from 0 to 1, or null when no glass comes in or is awaited. */
export function pegsOut({ coming, run: { helping } }: World): number | null {
  const takes = COMES.pegs * STEPS_PER_SECOND;
  if (coming) return Math.max(0, 1 - coming.left / takes);
  return helping?.waits ? Math.max(0, 1 - (HELPING.waits * STEPS_PER_SECOND - helping.waits) / takes) : null;
}

/** Puts a room that is coming in to rest at once, as it was hung. */
export function comeToRest(world: World): void {
  for (const { on, aside: _, ...at } of world.coming?.rest ?? []) Object.assign(on, at, { ox: at.x, oy: at.y, oa: at.a });
  delete world.coming;
  delete world.settles;
}
