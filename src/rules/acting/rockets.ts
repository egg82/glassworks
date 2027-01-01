import { GLASS } from '../../data/glass.ts';
import { DT, STEPS_PER_SECOND } from '../../data/motion.ts';
import { ROCKETS } from '../../data/rockets.ts';
import { BEAM, PLAY } from '../../data/room.ts';
import { glassNear } from '../breaking/flat.ts';
import { hit } from '../breaking/hit.ts';
import { SHAPES } from '../moving/shape.ts';
import { touch } from '../moving/touch.ts';
import { between, pick, roll } from '../random.ts';
import type { Glass, Point, World } from '../world.ts';

/** A rocket out of a broken bottle: where it is and was, which way it goes and where that weaves to, the steps until it leaves and those flown. */
export interface Rocket { id: number; hue: number; x: number; y: number; ox: number; oy: number; way: number; heads: number; waits: number; flown: number;
  /** The id of what it goes for, how far from the middle of that if it is flat, and where its weaving starts. */
  at: number | null; off: Point; weaves: number }

/** It leaves, or it has gone off, on the glass that it `met`, if any. */
export type RocketEvent = { type: 'rocketUp'; rocket: Rocket } | { type: 'rocketBurst'; rocket: Rocket; met: Glass | null };

const UP = -Math.PI / 2;
/** It came down after the rocket had left, which leaves it alone. */
const isLater = ({ run: { helping } }: World, r: Rocket, g: Glass) => !!helping && r.id < helping.from && g.id >= helping.from;
const hangs = (g: Glass) => !g.free && !g.going && !GLASS[g.kind].notGlass;

/** A bottle that held rockets has broken, however that came. They leave it one by one, in a fan. */
export function launch(world: World, bottle: Glass): void {
  const { dice, run } = world, many = bottle.rockets ?? 0;
  if (run.over) return;
  for (let i = 0, waits = 0; i < many; i++) {
    waits += between(dice, ...ROCKETS.apart);
    const { x, y } = bottle, way = UP + (i - (many - 1) / 2) * ROCKETS.fan + between(dice, -ROCKETS.strays, ROCKETS.strays);
    (world.rockets ??= []).push({
      id: world.nextId++, hue: ROCKETS.hues[i % ROCKETS.hues.length]!, x, y, ox: x, oy: y, way, heads: way, waits: Math.ceil(waits * STEPS_PER_SECOND), flown: 0,
      at: null, off: [between(dice, -0.35, 0.35), between(dice, -0.3, 0.3)], weaves: roll(dice) * Math.PI * 2,
    });
  }
}

/** What a rocket goes for: one of the nearest pieces that count, and one that no other goes for while there is any. */
function choose(world: World, r: Rocket): Glass | null {
  const all = world.glass.filter(g => hangs(g) && !isLater(world, r, g) && g.piece !== null), taken = new Set(world.rockets!.filter(o => o !== r).map(o => all.find(g => g.id === o.at)?.piece));
  const free = all.filter(g => !taken.has(g.piece)), near = (free.length ? free : all).sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y));
  return near.length ? pick(world.dice, near.slice(0, ROCKETS.among)) : null;
}

/** Where a rocket is going now. What it went for may have come down since, and then it goes for something else. */
function goalOf(world: World, r: Rocket): Point {
  let to = world.glass.find(g => g.id === r.at && hangs(g)) ?? null;
  if (!to) {
    to = choose(world, r);
    r.at = to?.id ?? null;
  }
  if (!to) return [r.x + r.off[0] * (r.y - BEAM), BEAM];
  const { flat } = GLASS[to.kind], at = flat && glassNear(to, to.x + r.off[0] * flat.width, to.y + r.off[1] * flat.height);
  return at ? [at.x, at.y] : [to.x, to.y];
}

/** The hanging glass that it touches. Flat glass is so wide that it only meets what went for it, where that was going. */
const metBy = (world: World, r: Rocket, goal: Point): Glass | undefined => world.glass.find(g => {
  if (!hangs(g) || isLater(world, r, g)) return false;
  if (GLASS[g.kind].flat) return g.id === r.at && Math.hypot(goal[0] - r.x, goal[1] - r.y) < ROCKETS.r * 2;
  return Math.hypot(g.x - r.x, g.y - r.y) < SHAPES[g.kind].reach + ROCKETS.r && g.placed.some(o => touch(o, { round: true, x: r.x, y: r.y, r: ROCKETS.r }));
});

/** Moves one on by a step. Returns whether it still flies. */
function flyOne(world: World, r: Rocket): boolean {
  const goal = goalOf(world, r), dx = goal[0] - r.x, dy = goal[1] - r.y, age = r.flown++ * DT, far = Math.hypot(dx, dy);
  const off = Math.atan2(Math.sin(Math.atan2(dy, dx) - r.way), Math.cos(Math.atan2(dy, dx) - r.way)), turn = (ROCKETS.turns + ROCKETS.tightens * age) * DT;
  r.way += Math.max(-turn, Math.min(turn, off));
  r.heads = r.way + Math.sin(age * ROCKETS.often * Math.PI * 2 + r.weaves) * ROCKETS.weaves * Math.min(1, far / ROCKETS.steady);
  const speed = Math.min(ROCKETS.most, ROCKETS.leaves + ROCKETS.gains * age) * DT;
  r.ox = r.x; r.oy = r.y;
  r.x = Math.max(ROCKETS.r, Math.min(PLAY.width - ROCKETS.r, r.x + Math.cos(r.heads) * speed));
  r.y += Math.sin(r.heads) * speed;
  const met = metBy(world, r, goal);
  if (!met && r.y > BEAM + (r.at === null ? ROCKETS.under : 0) && age < ROCKETS.lasts) return true;
  world.events.push({ type: 'rocketBurst', rocket: r, met: met ?? null });
  if (!met) return false;
  if (!hit(world, met, { speed: ROCKETS.hits, x: r.x, y: r.y, by: 'rocket' }) && !GLASS[met.kind].flat) {
    met.vx += Math.cos(r.heads) * ROCKETS.shoves;
    met.vy += Math.sin(r.heads) * ROCKETS.shoves;
  }
  return false;
}

/** Runs every rocket on by one step, and lets the next ones go. */
export function runRockets(world: World): void {
  if (!world.rockets?.length) return;
  world.rockets = world.rockets.filter(r => {
    if (r.waits > 0) {
      if (--r.waits === 0) world.events.push({ type: 'rocketUp', rocket: r });
      return true;
    }
    return flyOne(world, r);
  });
}
