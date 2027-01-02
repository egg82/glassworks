import { JAM, WHEEL } from '../../data/breaking.ts';
import { FLAKES } from '../../data/flakes.ts';
import { GLASS } from '../../data/glass.ts';
import { HOT } from '../../data/hot.ts';
import { DT } from '../../data/motion.ts';
import { spill } from '../acting/balls.ts';
import { launch } from '../acting/rockets.ts';
import { gildOn } from '../hanging/place-gilded.ts';
import { endAt, takeAway } from '../hanging/ropes.ts';
import { SHAPES } from '../moving/shape.ts';
import { chainOf } from '../paying/heat.ts';
import { worthOf } from '../paying/worth.ts';
import type { Glass, World } from '../world.ts';
import { comeApart, letOut, runOn, shed } from './apart.ts';
import { blast } from './blast.ts';
import { foresee, leaveFlat } from './flat.ts';
import { hit } from './hit.ts';
import { unpack } from './unpack.ts';
import { mustWait, ringFrom, ringOn } from './ring.ts';

/** Glass snatched up into a wheel is bitten by it. */
function wheels(world: World): void {
  for (const r of world.ropes) {
    if (!r.wheels) continue;
    for (const [end, wheel] of [[r.a, r.over[0]], [r.b, r.over.at(-1)]] as const) {
      const g = world.glass.find(q => q === end.on);
      if (!g || !wheel || g.vy >= -WHEEL.speed) continue;
      const [x, y] = endAt(end);
      if (Math.hypot(x - wheel[0], y - wheel[1]) < WHEEL.near) {
        hit(world, g, { speed: -g.vy * WHEEL.bite, x: g.x, y: g.y + SHAPES[g.kind].top, by: 'wheel' });
      }
    }
  }
}

/** Everything on the floor, and everything lying on that or joined to it. */
export function grounded(world: World): Set<Glass> {
  const found = new Set(world.glass.filter(g => g.onFloor)), joined = world.joints.map((j): [Glass, Glass] => [j.a.on as Glass, j.b.on as Glass]);
  for (let before = -1; found.size > before;) {
    before = found.size;
    for (const [a, b] of [...world.touching, ...joined]) {
      if (found.has(a)) found.add(b);
      else if (found.has(b)) found.add(a);
    }
  }
  return found;
}

/** Glass caught in the air gives way under its own weight, so nothing is ever stuck out of reach. */
function jams(world: World, g: Glass, down: Set<Glass>): void {
  const stuck = g.free && !down.has(g) && Math.hypot(g.vx, g.vy) < JAM.speed;
  g.jammed = stuck ? g.jammed + DT : 0;
  if (g.jammed > JAM.seconds) hit(world, g, { speed: g.toughness, x: g.x, y: g.y + SHAPES[g.kind].foot * 0.8, by: 'jam' });
}

/** Gold goes dull on the floor, and once it has come to rest on what lies there. What bursts as it falls on that was still in the air. */
function tarnish(g: Glass, down: Set<Glass>): void {
  if (g.gilded && g.free && (g.onFloor || (!g.going && down.has(g)))) g.gilded = 'dull';
}

/** What follows from a step: wheels bite, stuck glass gives way, and finished glass flies apart. */
export function aftermath(world: World): void {
  wheels(world);
  ringOn(world);
  foresee(world);
  const down = grounded(world);
  for (const g of world.glass) {
    g.spared -= DT;
    jams(world, g, down);
    tarnish(g, down);
  }
  for (const g of [...world.glass]) if (g.cracked) shed(world, g);
  for (const g of world.glass) {
    if (!g.going || (g.going.left -= DT) > 0 || mustWait(world, g)) continue;
    if (g.packed) {
      unpack(world, g);
      continue;
    }
    const { blow } = g.going;
    runOn(world, g, blow);
    leaveFlat(world, g);
    takeAway(world, g);
    letOut(world, g);
    const into = comeApart(world, g, blow), counts = g.piece !== null && !world.glass.some(q => q.piece === g.piece);
    if (counts) world.run.smashed++;
    world.run.earned += worthOf(world, g, counts);
    gildOn(world, g);
    spill(world, g);
    launch(world, g);
    world.events.push({ type: 'shattered', glass: g, blow, chain: chainOf(world), into, counts });
    ringFrom(world, g);
    if (GLASS[g.kind].goesOff) blast(world, g.x, g.y, FLAKES.reach, FLAKES.hits, 'flake');
    if (g.hot) blast(world, g.x, g.y, world.kit.hot, HOT.hits, 'hot');
  }
}
