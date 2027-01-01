import { BALL } from '../../data/balls.ts';
import { GLASS } from '../../data/glass.ts';
import { DT, GRAVITY, STEPS_PER_SECOND } from '../../data/motion.ts';
import { PLAY } from '../../data/room.ts';
import { touch } from '../moving/touch.ts';
import { fireLit } from '../run.ts';
import type { Ball, Glass, Point, World } from '../world.ts';

const COMES = Math.round(BALL.comes * STEPS_PER_SECOND);

/** A jar that held balls has broken. While the fire burns, a press up among the ropes throws them from now on, for the whole time again if some was left. */
export function spill(world: World, jar: Glass): void {
  if (jar.balls && fireLit(world)) world.steel.left = Math.round(world.kit.balls * STEPS_PER_SECOND);
}

/** Throws one so that it passes a place at full speed, or passes the glass there, where that will have swung to by then. */
function toss(world: World, x: number, y: number): void {
  const pointer = { round: true, x, y, r: BALL.r } as const, at = world.glass.filter(g => !g.going && !GLASS[g.kind].notGlass && g.placed.some(o => touch(o, pointer)));
  const [first] = at.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)), t = COMES * DT;
  const to: Point = [x + (first?.vx ?? 0) * t, y + (first?.vy ?? 0) * t], dx = to[0] - BALL.from[0], dy = to[1] - BALL.from[1], far = Math.hypot(dx, dy) || 1;
  const vx = (dx / far) * BALL.speed, vy = (dy / far) * BALL.speed, sx = to[0] - vx * t, sy = to[1] - vy * t + (GRAVITY * t * t) / 2;
  const ball: Ball = {
    steel: true, id: world.nextId++, x: sx, y: sy, a: 0, vx, vy: vy - GRAVITY * t, w: 0, ox: sx, oy: sy, oa: 0,
    im: 1 / BALL.weight, gim: 1 / BALL.weight, ii: 2.5 / (BALL.weight * BALL.r ** 2), free: true, placed: [{ ...pointer }],
    coming: COMES, at: at.map(g => g.id), left: Math.round(BALL.lasts * STEPS_PER_SECOND), landed: false,
  };
  world.balls.push(ball);
  world.steel.rest = Math.ceil(BALL.between * STEPS_PER_SECOND);
  world.steel.kept = null;
  world.events.push({ type: 'thrown', ball });
}

/** A press while there are balls to throw. One that comes too soon after the last throw waits, and a later one takes its place. */
export function throwAt(world: World, x: number, y: number): void {
  if (world.steel.rest > 0) world.steel.kept = [Math.max(0, Math.min(PLAY.width, x)), y];
  else toss(world, x, y);
}

/** Counts the time down, and throws at the press that waits. The fire going out ends it, as does the end of the run. */
export function throwOn(world: World): void {
  const { steel } = world;
  if (steel.left > 0) steel.left--;
  if (steel.rest > 0) steel.rest--;
  if (world.run.over || !fireLit(world)) steel.left = 0;
  if (!steel.left) steel.kept = null;
  else if (steel.kept && !steel.rest) toss(world, ...steel.kept);
}
