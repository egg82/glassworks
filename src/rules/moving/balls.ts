import { BALL } from '../../data/balls.ts';
import { GLASS } from '../../data/glass.ts';
import { STEPS_PER_SECOND } from '../../data/motion.ts';
import { BEAM, FLOOR, PLAY } from '../../data/room.ts';
import { isComing } from '../hanging/coming.ts';
import type { Ball, Point, World } from '../world.ts';
import { meet, press as pressOn, room, type Contact } from './contacts.ts';
import { meetFlat } from './flat.ts';
import { place } from './outline.ts';
import { SHAPES } from './shape.ts';
import { groundAt } from './spikes.ts';
import { touch } from './touch.ts';

/** A ball that meets the room slower than this makes no event of it. */
const HEARD = 60;

/** The floor, the spikes, both walls and the beam send a ball back. */
function meetRoom(world: World, list: Contact[], b: Ball): void {
  const { x, y } = b, { r } = BALL;
  const press = (n: Point, at: [number, number, number], on: 'floor' | 'wall') => {
    const speed = b.vx * n[0] + b.vy * n[1];
    if (speed > HEARD) world.events.push({ type: 'bounced', ball: b, speed, x: at[0], y: at[1], on });
    pressOn(list, b, room(), { n, at: [at] }, on);
  };
  if (y + r > FLOOR) press([0, 1], [x, FLOOR, y + r - FLOOR], 'floor');
  for (const s of world.spikes?.placed ?? []) {
    const t = touch(b.placed[0]!, s);
    if (t) press(t.n, t.at[0]!, 'floor');
  }
  if (y - r < BEAM) press([0, -1], [x, BEAM, BEAM - y + r], 'wall');
  if (x - r < 0) press([-1, 0], [0, y, r - x], 'wall');
  if (x + r > PLAY.width) press([1, 0], [PLAY.width, y, x + r - PLAY.width], 'wall');
}

/** Balls meet glass and the room. They pass ropes, racks, pegs, each other, and glass that is coming in. */
export function meetBalls(world: World, list: Contact[]): void {
  for (const b of world.balls) {
    place([{ round: true, x: 0, y: 0, r: BALL.r }], b.placed, b);
    if (!b.coming) meetRoom(world, list, b);
    for (const g of b.landed ? [] : world.glass) {
      if (isComing(world, g)) continue;
      if ((b.coming && !b.at.includes(g.id)) || Math.hypot(g.x - b.x, g.y - b.y) > SHAPES[g.kind].reach + BALL.r) continue;
      for (const o of g.placed) {
        const t = !g.going && touch(o, b.placed[0]!);
        if (t && GLASS[g.kind].flat) meetFlat(world, g, b);
        else if (t) meet(world, list, g, b, t, 'ball');
      }
    }
  }
}

/** Counts down what is left of each ball, which is little once it has met the floor. */
export function restBalls(world: World): void {
  for (const b of world.balls) {
    b.left--;
    if (b.coming) b.coming--;
    else if (!b.landed && b.y + BALL.r >= groundAt(world, b.x)) {
      b.landed = true;
      b.left = Math.min(b.left, Math.round(BALL.lies * STEPS_PER_SECOND));
    }
  }
  world.balls = world.balls.filter(b => b.left > 0);
}
