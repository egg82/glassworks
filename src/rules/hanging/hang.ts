import { GLASS, type KindName } from '../../data/glass.ts';
import { BEAM } from '../../data/room.ts';
import { copyOutline } from '../moving/outline.ts';
import { SHAPES } from '../moving/shape.ts';
import { roll } from '../random.ts';
import type { Body, World } from '../world.ts';
import { tie } from './ropes.ts';

export const COLOURS = 4;

export function addGlass(world: World, kind: KindName, x: number, y: number): Body {
  const s = SHAPES[kind];
  const body: Body = {
    id: world.nextId++, kind, hue: Math.floor(roll(world.dice) * COLOURS),
    x, y, a: 0, vx: 0, vy: 0, w: 0, ox: x, oy: y, oa: 0,
    im: 1 / GLASS[kind].weight, ii: 1 / s.inertia, placed: s.outline.map(copyOutline),
    free: false, onFloor: false, hops: 0,
  };
  world.bodies.push(body);
  return body;
}

/** One rope from the beam to a piece's neck; `dx` sets the rope's top aside. */
export const toBeam = (world: World, body: Body, dx = 0) =>
  tie(world, { body: null, x: body.x + dx, y: BEAM }, { body, x: 0, y: SHAPES[body.kind].tie });

/** A piece on one rope from the beam. */
export function drop(world: World, kind: KindName, x: number, y: number): Body {
  const body = addGlass(world, kind, x, y);
  toBeam(world, body);
  return body;
}

/** A piece tied under another. */
export function under(world: World, above: Body, kind: KindName, gap: number): Body {
  const up = SHAPES[above.kind], s = SHAPES[kind];
  const body = addGlass(world, kind, above.x, above.y + up.foot + gap - s.tie);
  tie(world, { body: above, x: 0, y: up.foot - 2 }, { body, x: 0, y: s.tie });
  return body;
}
