import { DRAG, GRAVITY } from '../../data/motion.ts';
import { pullIn, takeUp, tautRopes } from '../hanging/ropes.ts';
import type { Body, World } from '../world.ts';
import { DT, easeApart, meet, pushApart, type Contact } from './contacts.ts';
import { meetFloor, meetWalls } from './floor.ts';
import { place } from './outline.ts';
import { SHAPES } from './shape.ts';
import { touch } from './touch.ts';

const PASSES = 14;

function fall(b: Body): void {
  const drag = b.free ? DRAG.loose : DRAG.hung;
  b.ox = b.x; b.oy = b.y; b.oa = b.a;
  b.vy += GRAVITY * DT;
  b.vx *= 1 - drag.move * DT;
  b.vy *= 1 - drag.move * DT;
  b.w *= 1 - drag.turn * DT;
  b.onFloor = false;
  place(SHAPES[b.kind].outline, b.placed, b);
}

function meetEachOther(world: World, list: Contact[], a: Body, b: Body): void {
  if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > (SHAPES[a.kind].reach + SHAPES[b.kind].reach) ** 2) return;
  for (const p of a.placed) for (const q of b.placed) {
    const t = touch(p, q);
    if (t) meet(world, list, a, b, t, 'glass');
  }
}

/** Moves everything on by one step. */
export function move(world: World): void {
  const { bodies } = world, contacts: Contact[] = [];
  world.touched = false;
  for (const b of bodies) fall(b);
  bodies.forEach((a, i) => {
    for (let j = i + 1; j < bodies.length; j++) meetEachOther(world, contacts, a, bodies[j]!);
    meetFloor(world, contacts, a);
    meetWalls(world, contacts, a);
  });
  const taut = tautRopes(world);
  for (let i = 0; i < PASSES; i++) {
    for (const t of taut) pullIn(t, DT);
    for (const c of contacts) pushApart(c);
  }
  for (const b of bodies) {
    if (b.onFloor) {
      b.w *= 1 - DRAG.onFloor.turn * DT;
      b.vx *= 1 - DRAG.onFloor.move * DT;
    }
    b.x += b.vx * DT; b.y += b.vy * DT; b.a += b.w * DT;
  }
  contacts.forEach(easeApart);
  taut.forEach(takeUp);
  world.step++;
}
