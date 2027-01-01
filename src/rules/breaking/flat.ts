import { FLAT, FLAT_BURSTS, FLAT_GLASS_WAYS, FLAT_WAYS, PLATES } from '../../data/flat.ts';
import { GLASS } from '../../data/glass.ts';
import { isComing } from '../hanging/coming.ts';
import { addFrame } from '../hanging/hang.ts';
import { letGo } from '../hanging/ropes.ts';
import { between, roll } from '../random.ts';
import type { Blow, Glass, Plate, World } from '../world.ts';
import { HeldSheet } from './held.ts';
import { isDown, placeIn, placeOn, plateOf } from './plates.ts';

/** The glass in a flat piece's frame. It is made the first time that somebody asks, and is always the same from the same seed. */
export function sheetOf(g: Glass): HeldSheet {
  const { width, height, spacing } = GLASS[g.kind].flat!;
  return g.sheet = g.sheet ? HeldSheet.revive(g.sheet) : new HeldSheet(g.seed, width, height, spacing);
}

/** Where the glass nearest to a place in the room still stands in a flat piece, and how far off: 0 where the place is over some. Null if none is left. */
export function glassNear(g: Glass, x: number, y: number): { x: number; y: number; off: number } | null {
  const near = sheetOf(g).nearest(placeOn(g, x, y));
  if (!near) return null;
  const [px, py] = placeIn(g, near.at);
  return { x: px, y: py, off: near.off };
}

function loose(world: World, glass: Glass, plates: Plate[]): void {
  if (!plates.length) return;
  world.plates.push(...plates);
  world.events.push({ type: 'loosed', glass, plates });
}

/** Ends a flat piece: this step still takes it out of the room, and it counts and pays as any other. */
function finish(world: World, g: Glass, blow: Blow): void {
  g.going = { blow, left: 0 };
  world.events.push({ type: 'going', glass: g, blow });
}

/** What a blow does to flat glass: it breaks where it was hit, and what the frame no longer holds comes down in plates. Returns whether any of it broke. */
export function breakFlat(world: World, g: Glass, blow: Blow): boolean {
  if (g.going || isComing(world, g)) return false;
  if (FLAT_BURSTS.includes(blow.by)) {
    finish(world, g, blow);
    return true;
  }
  const way = blow.by === 'glass' ? blow.of && FLAT_GLASS_WAYS[blow.of] : FLAT_WAYS[blow.by];
  if (!way || blow.speed < way.from) return false;
  const sheet = sheetOf(g), near = sheet.nearest(placeOn(g, blow.x, blow.y));
  if (!near || near.off > way.wide) return false;
  const { at } = near, side = at[0] / (GLASS[g.kind].flat!.width / 2), plates: Plate[] = [];
  world.events.push({ type: 'struck', glass: g, blow, at, out: sheet.hit(at, way) });
  g.vx -= Math.sign(side || -1) * way.kick * 0.5;
  g.vy -= way.kick * 0.4;
  g.w += side * way.kick * 0.006;
  const drop = (groups: number[][]) => {
    for (const cells of groups) {
      plates.push(...plateOf(world, g, sheet.mesh, cells, between(world.dice, ...PLATES.loosens)));
      sheet.takeOut(cells);
    }
  };
  drop(sheet.fallen());
  if (sheet.left < FLAT.least) {
    drop(sheet.all());
    finish(world, g, blow);
  }
  loose(world, g, plates);
  return true;
}

/** Works out what flat glass parts into when it lands while it is still falling, a little each step, so that the landing itself is quick. */
export function foresee(world: World): void {
  for (const g of world.glass) if (g.free && !g.going && GLASS[g.kind].flat) sheetOf(g).foresee();
}

/**
 * What a flat piece that is done leaves. Where it has landed, its glass parts along long cracks: the plates that stand on the ground
 * burst first, and the others were nearly stopped, and come down on them. Where it was emptied, its frame takes its place on the ropes.
 */
export function leaveFlat(world: World, g: Glass): void {
  const { flat } = GLASS[g.kind];
  if (!flat) return;
  const sheet = sheetOf(g);
  if (!sheet.left) {
    addFrame(world, g, flat.width / 2 + flat.frame, flat.height / 2 + flat.frame);
    return letGo(world);
  }
  const { mesh, groups } = sheet.parted(), plates = groups.flatMap(cells => plateOf(world, g, mesh, cells, 0));
  for (const p of plates) {
    if (isDown(world, p, PLATES.stands)) p.waits = roll(world.dice) * PLATES.stagger;
    else p.vy *= PLATES.stillFalls;
  }
  loose(world, g, plates);
}
