import { COMES } from '../../data/coming.ts';
import { GLASS } from '../../data/glass.ts';
import { DRAG, DT, GRAVITY, SWAY } from '../../data/motion.ts';
import { slowDown } from '../hanging/coming.ts';
import { heldJoints, holdOn, snapJoints } from '../hanging/joints.ts';
import { pullIn, takeUp, tautRopes } from '../hanging/ropes.ts';
import type { Glass, Mass, World } from '../world.ts';
import { meetBalls, restBalls } from './balls.ts';
import { easeApart, meet, pushApart, type Contact } from './contacts.ts';
import { frameHits, meetFlat } from './flat.ts';
import { meetFloor, meetWalls } from './floor.ts';
import { meetPegs, restPegs } from './pegs.ts';
import { place } from './outline.ts';
import { meetSpikes, moveSpikes } from './spikes.ts';
import { SHAPES } from './shape.ts';
import { isSmashing, tearPlanks } from './smash.ts';
import { carry, standTogether } from './stand.ts';
import { meetTrays } from './tray.ts';
import { touch } from './touch.ts';

const PASSES = 14;

/** A slow push sideways that differs from place to place, so the room never moves as one. */
function air(world: World, x: number): number {
  const t = world.step * DT, [p, q] = SWAY.waves;
  return SWAY.push * (0.6 * Math.sin(t * p + x * SWAY.across) + 0.4 * Math.sin(t * q - x * SWAY.across * 1.7));
}

function fall(world: World, b: Mass): void {
  const coming = !b.free && !!world.coming, drag = b.free ? DRAG.loose : DRAG.hung;
  b.ox = b.x; b.oy = b.y; b.oa = b.a;
  b.vy += GRAVITY * DT;
  // what falls in would be caught aslant, and thrown to the side
  if (!b.free && !coming) b.vx += air(world, b.x) * DT;
  const slows = (!b.free && !coming && b.drag) || drag.move;
  b.vx *= 1 - (!b.free && world.settles ? Math.max(slows, COMES.calms.swing) : slows) * DT;
  b.vy *= 1 - slows * DT;
  b.w *= 1 - (coming ? COMES.calms.turn : drag.turn) * DT;
}

function meetEachOther(world: World, list: Contact[], a: Glass, b: Glass): void {
  if (a.going || b.going) return;
  if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > (SHAPES[a.kind].reach + SHAPES[b.kind].reach) ** 2) return;
  const flat = GLASS[a.kind].flat ? a : GLASS[b.kind].flat ? b : null;
  for (const p of a.placed) for (const q of b.placed) {
    const t = !a.going && !b.going && touch(p, q);
    const other = flat === a ? b : a;
    if (t && flat && !frameHits(flat, other, [t.at[0]![0], t.at[0]![1]])) {
      world.touching.push([a, b]);
      return meetFlat(world, flat, other);
    }
    if (t) meet(world, list, a, b, t, 'glass');
  }
}

/** Moves everything on by one step, breaking whatever is hit too hard on the way. */
export function move(world: World): void {
  const { glass } = world, masses: Mass[] = [...glass, ...world.knots.filter(k => k.im), ...world.racks, ...world.balls], contacts: Contact[] = [];
  world.touching = [];
  restPegs(world);
  moveSpikes(world);
  for (const m of masses) fall(world, m);
  if (world.coming) slowDown(world.coming);
  for (const g of glass) {
    g.onFloor = false;
    place(SHAPES[g.kind].outline, g.placed, g);
  }
  glass.forEach((a, i) => {
    for (let j = i + 1; j < glass.length; j++) if (a.group !== glass[j]!.group && !standTogether(a, glass[j]!)) meetEachOther(world, contacts, a, glass[j]!);
    if (!a.going && a.free) meetTrays(world, contacts, a);
    if (!a.going) meetFloor(world, contacts, a);
    if (!a.going) meetSpikes(world, contacts, a);
    if (!a.going) meetWalls(world, contacts, a);
    if (!a.going) meetPegs(world, contacts, a);
  });
  meetBalls(world, contacts);
  const taut = tautRopes(world), held = heldJoints(world);
  for (let i = 0; i < PASSES; i++) {
    for (const t of taut) pullIn(t);
    for (const h of held) holdOn(h);
    for (const c of contacts) pushApart(c);
  }
  for (const g of glass) {
    if (!g.onFloor) continue;
    g.w *= 1 - DRAG.onFloor.turn * DT;
    g.vx *= 1 - DRAG.onFloor.move * DT;
  }
  for (const m of masses) {
    m.x += m.vx * DT; m.y += m.vy * DT; m.a += m.w * DT;
  }
  contacts.forEach(easeApart);
  taut.forEach(takeUp);
  for (const g of glass) if (isSmashing(g)) tearPlanks(world, g);
  carry(world);
  snapJoints(world, held);
  restBalls(world);
  world.step++;
}
