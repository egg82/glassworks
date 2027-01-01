import { FLAT } from '../../data/flat.ts';
import { COLOURS } from '../../data/colours.ts';
import { GLASS, KNOT_WEIGHT, type KindName } from '../../data/glass.ts';
import { BEAM } from '../../data/room.ts';
import { SETS } from '../../data/rooms.ts';
import { copyOutline } from '../moving/outline.ts';
import { SHAPES } from '../moving/shape.ts';
import { roll } from '../random.ts';
import type { End, Glass, Mass, Rack, World } from '../world.ts';
import { endOn, join } from './joints.ts';
import { joinedTo, tie, weightOf } from './ropes.ts';

export function addGlass(world: World, kind: KindName, x: number, y: number, a = 0): Glass {
  const s = SHAPES[kind], id = world.nextId++;
  const body: Glass = {
    id, piece: id, group: id, gim: 1 / GLASS[kind].weight, kind, hue: Math.floor(roll(world.dice) * COLOURS.length),
    x, y, a, vx: 0, vy: 0, w: 0, ox: x, oy: y, oa: a,
    im: 1 / GLASS[kind].weight, ii: 1 / s.inertia, placed: s.outline.map(copyOutline),
    free: false, onFloor: false, hops: 0,
    toughness: GLASS[kind].toughness, cracked: false, spared: 0, struck: 0, jammed: 0, going: null, seed: Math.floor(roll(world.dice) * 2 ** 31), marks: [],
  };
  // the arm comes first, so it is drawn behind the piece and its end doesn't show
  if (GLASS[kind].arm) addArm(world, body, GLASS[kind].arm);
  world.glass.push(body);
  return body;
}

/** Debris that hasn't broken off yet: glass joined to a piece's side. */
function addArm(world: World, body: Glass, { kind, at, turn, joint, tie: hung }: NonNullable<(typeof GLASS)[KindName]['arm']>): void {
  const arm = addGlass(world, kind, body.x + at[0], body.y + at[1], turn);
  arm.piece = null;
  join(world, body, arm, body.x + joint[0], body.y + joint[1]);
  if (hung !== undefined) body.hungBy = arm.hungBy ?? arm;
  // one piece from the start, so they never meet each other. An arm can have an arm of its own
  const all = joinedTo(world, body), gim = 1 / weightOf(all);
  for (const m of all) Object.assign(m, { hue: body.hue, group: body.group, gim, ...(GLASS[kind].alike && { piece: body.piece }) });
}

/** Where a piece's rope is tied. */
export const neckOf = (g: Glass): End => (g.hungBy ? endOn(g.hungBy, g.x, g.y + SHAPES[g.kind].tie) : { on: g, x: 0, y: SHAPES[g.kind].tie });

/** One rope from the beam to a piece's neck; `dx` sets the rope's top aside. */
export const toBeam = (world: World, g: Glass, dx = 0) =>
  tie(world, { on: null, x: g.x + dx, y: BEAM }, neckOf(g));

function addKnot(world: World, x: number, y: number, im: number): Mass {
  const k: Mass = { id: world.nextId++, x, y, a: 0, vx: 0, vy: 0, w: 0, ox: x, oy: y, oa: 0, im, ii: 0, free: false };
  world.knots.push(k);
  return k;
}

export function addRack(world: World, x: number, y: number, half: number, weight: number = SETS.rack.weight): Rack {
  const rack: Rack = { id: world.nextId++, x, y, a: 0, vx: 0, vy: 0, w: 0, ox: x, oy: y, oa: 0, im: 1 / weight, ii: 3 / (weight * half * half), free: false, half };
  world.racks.push(rack);
  return rack;
}

/** Puts an empty iron frame, this far to each side and up and down, in the place of the glass it held, on the same ropes. */
export function addFrame(world: World, g: Glass, half: number, tall: number): void {
  const { x, y, a, vx, vy, w, ox, oy, oa } = g, rack = Object.assign(addRack(world, x, y, half, FLAT.frame), { a, vx, vy, w, ox, oy, oa, tall });
  for (const e of world.ropes.flatMap(r => [r.a, r.b])) if (e.on === g) e.on = rack;
}

/** A ring fixed to the wall just under the beam, for ropes that fan out from it. */
export const ring = (world: World, x: number, y: number): Mass => addKnot(world, x, y, 0);

/** A row of like parts joined end to end, hung level from the beam by a rope near each end. `x` is its left end. */
export function level(world: World, kind: KindName, x: number, y: number, tiedIn: number): Glass {
  const first = addGlass(world, kind, x + SHAPES[kind].foot, y, Math.PI / 2), row = world.glass.filter(g => g.group === first.group), last = row.reduce((a, b) => (b.x > a.x ? b : a));
  for (const [g, at] of [[first, x + tiedIn], [last, last.x + SHAPES[last.kind].foot - tiedIn]] as const) tie(world, { on: null, x: at, y: BEAM }, endOn(g, at, y - SHAPES[g.kind].halfWidth));
  return first;
}

/** Ties a piece to a ring by a rope that runs over a hook on the beam, straight above the piece. */
export const fromRing = (world: World, from: Mass, g: Glass) =>
  tie(world, { on: from, x: 0, y: 0 }, neckOf(g), [[g.x, BEAM]]);

/** A knot on one rope from the beam. */
export function knot(world: World, x: number, y: number): Mass {
  const k = addKnot(world, x, y, 1 / KNOT_WEIGHT);
  tie(world, { on: null, x, y: BEAM }, { on: k, x: 0, y: 0 });
  return k;
}

/** A piece on one rope from the beam. */
export function drop(world: World, kind: KindName, x: number, y: number): Glass {
  const body = addGlass(world, kind, x, y);
  toBeam(world, body);
  return body;
}

/** A piece tied under another. */
export function under(world: World, above: Glass, kind: KindName, gap: number): Glass {
  const up = SHAPES[above.kind], s = SHAPES[kind];
  const body = addGlass(world, kind, above.x, above.y + up.foot + gap - s.tie);
  tie(world, { on: above, x: 0, y: up.foot - 2 }, neckOf(body));
  return body;
}
