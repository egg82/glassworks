import { APART, CRACKED_KEEPS, SPARED } from '../../data/breaking.ts';
import { COLOUR_INSIDE } from '../../data/colours.ts';
import { GLASS, type KindName } from '../../data/glass.ts';
import { addGlass } from '../hanging/hang.ts';
import { snap } from '../hanging/joints.ts';
import { letGo, untie } from '../hanging/ropes.ts';
import { copyOutline } from '../moving/outline.ts';
import { keepsLip } from '../moving/profile.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, roll } from '../random.ts';
import type { Blow, Glass, Point, World } from '../world.ts';
import { hit } from './hit.ts';

/** How far a part's middle is from the middle of what it was cut from. */
const offMiddle = (whole: KindName, part: KindName): Point => [SHAPES[part].middle[0] - SHAPES[whole].middle[0], SHAPES[part].middle[1] - SHAPES[whole].middle[1]];

/** A part of a piece as glass of its own, where it was on the piece, and pushed away from the piece's middle. */
function takeOff(world: World, g: Glass, kind: KindName, push: readonly [number, number], [mx, my] = offMiddle(g.kind, kind)): Glass {
  const c = Math.cos(g.a), s = Math.sin(g.a), { scale } = GLASS[g.kind];
  const dx = (mx * c - my * s) * scale, dy = (mx * s + my * c) * scale, far = Math.hypot(dx, dy) || 1;
  const part = addGlass(world, kind, g.x + dx, g.y + dy), out = between(world.dice, ...push);
  part.a = part.oa = g.a;
  part.vx = g.vx - g.w * dy + (dx / far) * out;
  part.vy = g.vy + g.w * dx + (dy / far) * out;
  part.w = g.w + between(world.dice, -APART.spin, APART.spin);
  part.free = true;
  part.hue = g.hue;
  part.seed = g.seed; // so drawing can work out its cracks while the whole piece still hangs
  part.spared = SPARED;
  return part;
}

/** What a broken piece leaves as glass of its own: parts cut in advance, already cracked. Most kinds leave nothing. */
export function comeApart(world: World, g: Glass, blow: Blow): Glass[] {
  const c = Math.cos(g.a), s = Math.sin(g.a), { scale } = GLASS[g.kind];
  return (GLASS[g.kind].into ?? []).map(kind => {
    const part = takeOff(world, g, kind, APART.push);
    part.piece = g.piece;
    part.cracked = true;
    part.toughness *= CRACKED_KEEPS;
    part.struck = blow.speed;
    const bx = (blow.x - part.x) / scale, by = (blow.y - part.y) / scale;
    part.marks.push({ step: world.step, x: bx * c + by * s, y: by * c - bx * s, force: APART.force, shatters: false });
    return part;
  });
}

/** Lets out what stood inside a broken piece, whole and moving as the piece did. For a moment nothing but a swing hurts it, so what broke the piece never takes it too. */
export function letOut(world: World, g: Glass): void {
  const { holds } = GLASS[g.kind];
  if (!holds) return;
  const one = takeOff(world, g, holds.kind, [0, 0], [0, holds.at]);
  one.w = g.w;
  one.hue = COLOUR_INSIDE[g.hue]!;
  one.piece = GLASS[one.kind].alike ? g.piece : null;
  one.struck = Infinity;
}

/** Makes a piece into the kind that is left of it. Nothing of it moves, but its middle is somewhere else now. */
export function become(world: World, g: Glass, kind: KindName): void {
  const { scale } = GLASS[g.kind], to = SHAPES[kind], shift = to.middle[1] - SHAPES[g.kind].middle[1], down = shift * scale, c = Math.cos(g.a), s = Math.sin(g.a);
  g.x -= s * down; g.y += c * down;
  g.ox -= Math.sin(g.oa) * down; g.oy += Math.cos(g.oa) * down;
  g.vx -= g.w * c * down; g.vy -= g.w * s * down;
  g.kind = kind;
  g.im = 1 / GLASS[kind].weight; g.ii = 1 / to.inertia;
  g.placed = to.outline.map(copyOutline);
  for (const m of g.marks) m.y -= shift;
  for (const e of [...world.ropes, ...world.joints].flatMap(r => [r.a, r.b])) if (e.on === g) e.y -= down;
}

/** The first crack takes an arm or another part off some kinds, but never an arm of glass that runs on or that snaps. The part is debris, unless the two are alike. The rest carries on, and what the part was tied by lets go. */
export function shed(world: World, g: Glass): void {
  const { sheds, arm, runsOn, snaps } = GLASS[g.kind], joint = arm && !runsOn && !snaps && world.joints.find(j => j.a.on === g);
  if (joint) {
    snap(world, joint);
    letGo(world);
  }
  if (!sheds) return;
  const off = takeOff(world, g, sheds.off, sheds.push);
  if (sheds.aside) off.vx += between(world.dice, ...sheds.aside) * (roll(world.dice) < 0.5 ? -1 : 1);
  off.piece = GLASS[off.kind].alike ? g.piece : null;
  const hangs = keepsLip(g.kind);
  become(world, g, sheds.leaves);
  untie(world, g, hangs ? -Infinity : SHAPES[g.kind].top, SHAPES[g.kind].foot);
  letGo(world);
  world.events.push({ type: 'shed', glass: g, off });
}

/** Glass drawn out in one run goes ring by ring: whatever is joined to a broken piece and runs on as well goes next. */
export function runOn(world: World, g: Glass, blow: Blow): void {
  if (!GLASS[g.kind].runsOn) return;
  for (const { a, b } of world.joints) {
    const other = a.on === g ? b.on : b.on === g ? a.on : null, next = world.glass.find(q => q === other);
    if (!next || !GLASS[next.kind].runsOn) continue;
    next.spared = 0;
    hit(world, next, { speed: Math.max(next.toughness, blow.speed), x: next.x, y: next.y, by: blow.by });
  }
}
