import { APART, CRACKED_KEEPS, SPARED } from '../../data/breaking.ts';
import { GLASS } from '../../data/glass.ts';
import { addGlass } from '../hanging/hang.ts';
import { SHAPES } from '../moving/shape.ts';
import { between } from '../random.ts';
import type { Blow, Glass, World } from '../world.ts';
import { hit } from './hit.ts';

/** What a broken piece leaves as glass of its own: parts cut in advance, already cracked. Most kinds leave nothing. */
export function comeApart(world: World, g: Glass, blow: Blow): Glass[] {
  const c = Math.cos(g.a), s = Math.sin(g.a), { scale } = GLASS[g.kind];
  return (GLASS[g.kind].into ?? []).map(kind => {
    const [mx, my] = SHAPES[kind].middle, dx = (mx * c - my * s) * scale, dy = (mx * s + my * c) * scale, far = Math.hypot(dx, dy) || 1;
    const part = addGlass(world, kind, g.x + dx, g.y + dy), push = between(world.dice, ...APART.push);
    part.a = part.oa = g.a;
    part.vx = g.vx - g.w * dy + (dx / far) * push;
    part.vy = g.vy + g.w * dx + (dy / far) * push;
    part.w = g.w + between(world.dice, -APART.spin, APART.spin);
    part.free = true;
    part.hue = g.hue;
    part.piece = g.piece;
    part.cracked = true;
    part.toughness *= CRACKED_KEEPS;
    part.spared = SPARED;
    part.struck = blow.speed;
    const bx = (blow.x - part.x) / scale, by = (blow.y - part.y) / scale;
    part.marks.push({ step: world.step, x: bx * c + by * s, y: by * c - bx * s, force: APART.force, shatters: false });
    return part;
  });
}

/** Glass drawn out in one run goes ring by ring: whatever of its own kind is joined to a broken piece goes next. */
export function runOn(world: World, g: Glass, blow: Blow): void {
  if (!GLASS[g.kind].runsOn) return;
  for (const { a, b } of world.joints) {
    const other = a.on === g ? b.on : b.on === g ? a.on : null, next = world.glass.find(q => q === other);
    if (next?.kind !== g.kind) continue;
    next.spared = 0;
    hit(world, next, { speed: Math.max(next.toughness, blow.speed), x: next.x, y: next.y, by: blow.by });
  }
}
