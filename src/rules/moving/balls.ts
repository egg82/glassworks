import { BALL } from '../../data/balls.ts';
import { STEPS_PER_SECOND } from '../../data/motion.ts';
import { BEAM, FLOOR, PLAY } from '../../data/room.ts';
import type { Ball, World } from '../world.ts';
import { meet, press, room, type Contact } from './contacts.ts';
import { place } from './outline.ts';
import { SHAPES } from './shape.ts';
import { touch } from './touch.ts';

/** The floor, both walls and the beam send a ball back. */
function meetRoom(list: Contact[], b: Ball): void {
  const { x, y } = b, { r } = BALL;
  if (y + r > FLOOR) press(list, b, room(), { n: [0, 1], at: [[x, FLOOR, y + r - FLOOR]] }, 'floor');
  if (y - r < BEAM) press(list, b, room(), { n: [0, -1], at: [[x, BEAM, BEAM - y + r]] }, 'wall');
  if (x - r < 0) press(list, b, room(), { n: [-1, 0], at: [[0, y, r - x]] }, 'wall');
  if (x + r > PLAY.width) press(list, b, room(), { n: [1, 0], at: [[PLAY.width, y, x + r - PLAY.width]] }, 'wall');
}

/** Balls meet glass and the room. They pass ropes, racks, pegs and each other. */
export function meetBalls(world: World, list: Contact[]): void {
  for (const b of world.balls) {
    place([{ round: true, x: 0, y: 0, r: BALL.r }], b.placed, b);
    if (!b.coming) meetRoom(list, b);
    for (const g of b.landed ? [] : world.glass) {
      if ((b.coming && !b.at.includes(g.id)) || Math.hypot(g.x - b.x, g.y - b.y) > SHAPES[g.kind].reach + BALL.r) continue;
      for (const o of g.placed) {
        const t = !g.going && touch(o, b.placed[0]!);
        if (t) meet(world, list, g, b, t, 'ball');
      }
    }
  }
}

/** Counts down what is left of each ball, which is little once it has met the floor. */
export function restBalls(world: World): void {
  for (const b of world.balls) {
    b.left--;
    if (b.coming) b.coming--;
    else if (!b.landed && b.y + BALL.r >= FLOOR) {
      b.landed = true;
      b.left = Math.min(b.left, Math.round(BALL.lies * STEPS_PER_SECOND));
    }
  }
  world.balls = world.balls.filter(b => b.left > 0);
}
