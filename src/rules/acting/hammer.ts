import { GLASS } from '../../data/glass.ts';
import { AIM, ALSO_WITHIN, BETWEEN_BLOWS, BLOW, HOLDS_AFTER, LOOKS, SEEN, THROWN } from '../../data/hammer.ts';
import { DT, GRAVITY } from '../../data/motion.ts';
import { BEAM, HAMMER_LINE } from '../../data/room.ts';
import { glassNear } from '../breaking/flat.ts';
import { hit } from '../breaking/hit.ts';
import { holds, place } from '../moving/outline.ts';
import { SHAPES } from '../moving/shape.ts';
import { between } from '../random.ts';
import type { Glass, Hold, Point, World } from '../world.ts';
import { sendShock } from './shock.ts';

const REST_STEPS = Math.ceil(BETWEEN_BLOWS / DT);
const within = (v: number, least: number, most: number) => Math.max(least, Math.min(most, v));

/** How far a place is from a piece, at its nearest within a tenth of a second either way. Less than 0 is over it. */
function distance(g: Glass, x: number, y: number): number {
  if (GLASS[g.kind].flat) return glassNear(g, x, y)?.off ?? Infinity;
  const { top, foot, halfWidth } = SHAPES[g.kind], c = Math.cos(g.a), s = Math.sin(g.a);
  let least = Infinity;
  for (const t of LOOKS) for (const v of [top * 0.6, 0, foot * 0.55]) {
    least = Math.min(least, Math.hypot(g.x + g.vx * t - v * s - x, g.y + g.vy * t + v * c - y));
  }
  return least - halfWidth * 0.9;
}

/** `x` and `y` are the place on the glass that the player aimed at, which has moved along with it. */
interface Aimed { glass: Glass; inside: boolean; off: number; x: number; y: number }

/** What glass a swing at a place would hit, nearest first, or what else. */
function aimed(world: World, x: number, y: number, glass = true): Aimed[] {
  const found: Aimed[] = [];
  for (const g of world.glass) {
    if (g.going || !GLASS[g.kind].notGlass !== glass || g.y + SHAPES[g.kind].foot <= HAMMER_LINE) continue;
    place(SHAPES[g.kind].outline, g.placed, g);
    const still = g.free && Math.hypot(g.vx, g.vy) < AIM.stillBelow, ago = still ? [0] : SEEN;
    const seen = ago.map((t): Point => [x + g.vx * t, y + g.vy * t]).find(p => g.placed.some(o => holds(o, ...p)));
    const flat = !!GLASS[g.kind].flat, over = flat ? distance(g, x, y) === 0 : !!seen, off = over ? -Infinity : distance(g, x, y), [ax, ay] = (!flat && seen) || [x, y];
    if (off < (still ? AIM.still : AIM.moving)) found.push({ glass: g, inside: over, off, x: ax, y: ay });
  }
  return found.sort((a, b) => a.off - b.off).filter((a, i) => i === 0 || a.off <= ALSO_WITHIN);
}

/** Hits one piece, and throws it up and away from the pointer if it survives, unless it is flat, or along the floor if its kind is driven. Returns where the hammer met it. */
function strike(world: World, { glass: g, inside, x, y }: Aimed): Point {
  const { top, foot, halfWidth, reach } = SHAPES[g.kind], kind = GLASS[g.kind], { throws, onThick } = world.kit;
  if (kind.flat) {
    const at = glassNear(g, x, y) ?? { x, y };
    hit(world, g, { speed: inside ? BLOW.full : BLOW.clip, x: at.x, y: at.y, by: 'hammer' });
    return [at.x, at.y];
  }
  const side = within((g.x - x) / halfWidth, -1, 1) * 0.8, long = Math.hypot(side, 1.3), ux = side / long, uy = -1.3 / long;
  const at = {
    x: within(x, g.x - halfWidth * 0.8, g.x + halfWidth * 0.8),
    y: Math.max(HAMMER_LINE, within(y, g.y + top * 0.8, g.y + foot * 0.8)),
  };
  // The pause after a crack is there so one touch isn't counted twice. A swing is never that.
  g.spared = 0;
  const speed = (inside ? BLOW.full : BLOW.clip) * (kind.class === 'thick' ? onThick : 1);
  if (hit(world, g, { speed, ...at, by: 'hammer' }) || kind.smashes) return [at.x, at.y];
  const thrown = THROWN[kind.class], { along, up } = kind.driven ? { along: Math.sign(side || 1) * kind.driven.along, up: -kind.driven.up } : { along: ux * thrown, up: uy * thrown };
  const keeps = Math.min(0, g.vy) * 0.2, highest = -Math.sqrt(2 * GRAVITY * Math.max(0, g.y - reach - BEAM));
  g.vx = g.vx * 0.2 + along * throws;
  // what is thrown harder than usual goes no higher than the beam, which it would pass
  g.vy = Math.max(Math.min(keeps + up, highest), keeps + up * throws);
  g.w = ux * 5 + between(world.dice, -2.5, 2.5);
  g.hops = Math.min(g.hops, 1);
  return [at.x, at.y];
}

function swing(world: World, x: number, y: number, again = HOLDS_AFTER): void {
  const found = aimed(world, x, y), struck = found.length ? found : aimed(world, x, y, false), [met = [x, y]] = struck.map(a => strike(world, a));
  world.hammer = { rest: REST_STEPS, kept: null, holds: Math.ceil(again / DT) };
  if (world.kit.shock) sendShock(world, ...met, world.kit.shock, struck.map(a => a.glass.id));
  world.events.push({ type: 'swung', x: met[0], y: met[1], struck: struck.map(a => a.glass) });
}

/** A press below the hammer's line. It swings at once, or waits if the last blow has only just landed. Only one can wait. */
export function swingAt(world: World, x: number, y: number): void {
  if (world.hammer.rest > 0) world.hammer.kept ??= [x, y];
  else swing(world, x, y);
}

/** The hammer is held here. With a steady arm it goes on swinging. */
export function holdAt(world: World, { at, atAnything }: Hold): void {
  if (world.kit.steady && world.hammer.holds === 0 && (atAnything || aimed(world, ...at).length)) swing(world, ...at, world.kit.steady);
}

/** Readies the hammer again, and swings it if a press is waiting. */
export function swingOn(world: World): void {
  const { hammer } = world;
  if (hammer.rest > 0) hammer.rest--;
  if (hammer.holds > 0) hammer.holds--;
  if (hammer.rest === 0 && hammer.kept) swing(world, ...hammer.kept);
}
