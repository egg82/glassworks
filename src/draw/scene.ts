import { KIT } from '../data/kit.ts';
import { GLASS, KIND_NAMES } from '../data/glass.ts';
import { PILE } from '../data/pile.ts';
import { BEAM, BURNERS, FLOOR, HAMMER_LINE, PLAY } from '../data/room.ts';
import { keepsLip, PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import { endAt, isOut } from '../rules/hanging/ropes.ts';
import type { Glass, Mass, World } from '../rules/world.ts';
import { drawBalls, drawHeaps, IN_ROW } from './balls.ts';
import { drawHandle } from './china.ts';
import { drawCrateBack, drawCrateFront, packedIn } from './crate.ts';
import { drawCrossbow } from './crossbow.ts';
import { drawBubbles } from './fizz.ts';
import { drawFlake } from './flakes.ts';
import { drawGold } from './gilded.ts';
import { drawOil } from './lamps.ts';
import { placeOn, poseOf, ropePath, type Pose } from './pose.ts';
import { drawPegs } from './pegs.ts';
import { drawBundles, drawShade } from './rockets.ts';
import { shelfRack } from './shelves.ts';
import { drawSpikes } from './spikes.ts';
import { COLOUR, type Props } from './props.ts';
import type { Broken } from './broken.ts';
import type { Fires } from './fires.ts';
import type { Flash } from './flash.ts';
import type { Spills } from './spills.ts';
import type { Stage } from './stage.ts';
import { endsOf } from './vessels.ts';

/** What is built into the room: the window's sky, the furnace's fire, and the brackets at the hammer's reach. `row` is what is left of each steel ball that stands in for a burner. */
export function fittings(props: Props, furnace: number, lit = KIT.burners, burners = KIT.burners, row: readonly number[] | null = null, door = 1, hot = 1): void {
  drawBurners(props, row ? 0 : lit, burners, row, hot);
  props.sky();
  props.fire(furnace, door);
  for (const [wall, out] of [[0, -1], [PLAY.width, 1]] as const) {
    props.bar(wall + out * 4, HAMMER_LINE, wall + out * 74, HAMMER_LINE, 6, COLOUR.iron);
    props.bar(wall + out * 70, HAMMER_LINE, wall + out * 70, HAMMER_LINE + 56, 5, COLOUR.iron);
    props.bar(wall + out * 14, HAMMER_LINE + 4, wall + out * 68, HAMMER_LINE + 48, 3.5, COLOUR.iron);
  }
}

/** Small burners up the right wall, on a pipe from the furnace. They light from the bottom, and the next one glows as it comes back. The sooner that is, the `hot`ter and higher they burn. */
function drawBurners(props: Props, lit: number, burners: number, row: readonly number[] | null, hot: number): void {
  const { x, lowest, apart } = BURNERS, at = (i: number) => lowest - i * apart;
  props.bar(x + 26, lowest + 90, x + 26, at(burners - 1) + 14, 5, COLOUR.iron);
  for (let i = 0; i < burners; i++) {
    const y = at(i), share = Math.max(0, Math.min(1, lit - i + 1e-6));
    const steel = row?.[i];
    if (steel) props.ball(x, y + 11 - 28 * steel, 11 + 11 * steel, IN_ROW);
    props.bar(x + 26, y + 14, x, y + 14, 4, COLOUR.iron);
    props.disc(x, y + 11, 12, COLOUR.brass, 1);
    if (share >= 1) {
      props.glow(x, y - 8, 75, COLOUR.flame, 0.5);
      props.flame(x, y + 8, 27 * (0.45 + 0.55 * hot), i * 2.3);
    } else if (share > 0) props.glow(x, y + 6, 24 + 16 * share, [1, 0.26, 0.05], 0.4 + 1.1 * share);
  }
}

const RING = 30;
/** How far up its posts a rack's rail is, as a share. */
const RAIL = 0.6;
const weightOf = (g: Glass) => (GLASS[g.kind].class === 'thick' ? 1 : 0);

function ropes(props: Props, world: World, part: number): void {
  for (const r of world.ropes) {
    if (world.coming && isOut(r)) continue;
    if (r.iron) {
      const links = ropePath(r, part);
      props.chain(links);
      // a ring at its foot, to take hold of what it carries
      props.disc(...links.at(-1)!, 11, COLOUR.iron, 1);
      continue;
    }
    if (r.wire) {
      const path = ropePath(r, part);
      props.wire(...path[0]!, ...path.at(-1)!);
      continue;
    }
    const thick = [r.a.on, r.b.on].some(m => world.glass.some(g => g === m && weightOf(g)));
    const path = ropePath(r, part);
    props.rope(path, thick ? 3 : 1.8);
    for (const [x, y] of r.over) {
      if (r.wheels) {
        props.bar(x, BEAM - 16, x, y, 4, COLOUR.iron);
        props.disc(x, y, 15, COLOUR.brass, 1);
      } else props.disc(x, y, 6, COLOUR.iron);
    }
  }
  for (const k of world.knots) ring(props, k, part, true);
  for (const r of world.racks) if (r.shelves) shelfRack(props, r.half, r.shelves, poseOf(r, part));
  else if (!r.tall) rack(props, r.half, poseOf(r, part), 1, r.thick, r.posts);
}

/** A rough wooden bar. With `posts` it is a rack: a rail behind what stands in it, and a post at each end, which the board is let into. `left` is how much of it hasn't faded or burnt away. */
export function rack(props: Props, half: number, at: Pose, left = 1, thick = 7, posts = 0): void {
  const bar = (x: number, y: number, tx: number, ty: number, wide: number) => props.bar(...placeOn(at, x, y), ...placeOn(at, tx, ty), wide, COLOUR.wood, 'wood', left);
  if (posts) bar(-half, -posts * RAIL, half, -posts * RAIL, thick * 0.6);
  bar(-half, 0, half, 0, thick);
  if (posts) for (const x of [-half, half]) bar(x, thick, x, -posts, thick * 0.8);
}

/** A knot is a lump of rope, or an iron ring when it is fixed in place. `bound` winds cord round the foot of the ring. */
function ring(props: Props, k: Mass, part: number, bound: boolean): void {
  const { x, y } = poseOf(k, part);
  if (k.im) return props.disc(x, y, 7, COLOUR.rope);
  props.disc(x, y, RING, COLOUR.iron, 1);
  for (let i = -3; bound && i <= 3; i++) {
    const turn = Math.PI / 2 + i * 0.24, c = Math.cos(turn) * RING, s = Math.sin(turn) * RING;
    props.bar(x + c * 0.36, y + s * 0.36, x + c * 1.12, y + s * 1.12, 3.4, COLOUR.rope, 'rope');
  }
}

/** The loop a piece hangs by, from its tie down to both sides of its neck. */
function yoke(props: Props, g: Glass, at: Pose): void {
  const s = SHAPES[g.kind], p = PROFILES[g.kind], k = GLASS[g.kind].scale, ball = !!GLASS[g.kind].ball;
  const w = ball ? 6 : GLASS[g.kind].smashes ? SLING.out * s.halfWidth : p.radius(p.top + 12) * k + 1, y = s.top + (ball ? 2 : GLASS[g.kind].smashes ? 0 : 13), tie = placeOn(at, 0, s.tie), r = weightOf(g) ? 2.2 : 1.3;
  props.rope([placeOn(at, -w, y), tie, placeOn(at, w, y)], r);
  props.disc(...tie, weightOf(g) ? 6 : 3.8, COLOUR.rope);
}

/** Kinds that hang by their own neck, whole or without the part they shed, and those that a rope is tied round: a handle, and glass that snaps, which has no neck. */
const NECKED = new Set(KIND_NAMES.filter(k => !GLASS[k].part && GLASS[k].arm?.tie === undefined).flatMap(k => (keepsLip(k) ? [k, GLASS[k].sheds!.leaves] : [k]))), HANDLES = new Set(KIND_NAMES.flatMap(k => (GLASS[k].snaps || GLASS[k].lies ? [k] : GLASS[k].arm?.tie === undefined ? [] : [GLASS[k].arm!.kind])));

/** Kinds that stood inside another. The pieces of that one fly off behind them, so that they are seen whole from the first. */
const LET_OUT = new Set(KIND_NAMES.flatMap(k => GLASS[k].holds?.kind ?? []));

/** Cord wound round a handle where a rope is tied to it. */
function wound(props: Props, world: World, part: number): void {
  for (const r of world.ropes) for (const e of [r.a, r.b]) {
    if (!e.on || !world.glass.some(g => g === e.on && HANDLES.has(g.kind))) continue;
    // tied to its side, the cord goes straight across there; tied to its top, right down over it
    const at = poseOf(e.on, part), mid = Math.abs(e.x) > 1 ? e.y : 0, up = e.y - mid, out = Math.hypot(e.x, up) || 1, ux = e.x / out, uy = up / out;
    for (const side of [-1.7, 1.7]) props.rope([placeOn(at, e.x - uy * side, mid + up + ux * side), placeOn(at, -e.x - uy * side, mid - up + ux * side)], 1.6);
    props.disc(...placeOn(at, e.x, e.y), 3.8, COLOUR.rope);
  }
}

/** Where the cord goes round an anvil, as a share of its half width, and how far down over its horn and its heel. */
const SLING = { out: 0.68, horn: 15, heel: 19 } as const;

/** Two turns of cord round its horn and two round its heel, where the loop it hangs by is tied. */
function sling(props: Props, g: Glass, at: Pose): void {
  const { top, halfWidth } = SHAPES[g.kind], x = SLING.out * halfWidth;
  for (const [mid, down] of [[-x, SLING.horn], [x, SLING.heel]] as const) for (const side of [-2.2, 2.2]) props.rope([placeOn(at, mid + side, top - 1), placeOn(at, mid + side, top + down)], 2.2);
}

/** Two turns of cord round its neck, drawn over the glass. */
function collar(props: Props, g: Glass, at: Pose): void {
  if (GLASS[g.kind].ball) return;
  const p = PROFILES[g.kind], k = GLASS[g.kind].scale, r = weightOf(g) ? 2.6 : 1.6, y = (p.top + (weightOf(g) ? 19 : 12.5)) * k;
  const w = p.radius(y / k) * k + 1, to = y - SHAPES[g.kind].middle[1] * k;
  for (const e of [0, r * 1.7]) props.rope([placeOn(at, -w, to + e), placeOn(at, w, to + e)], r);
  if (g.kind === 'brick') props.rope([placeOn(at, 0, p.top * k), placeOn(at, 0, p.foot * k)], r);
}

/** A brass collar where glass is joined to glass, save where it was drawn out of the piece itself. */
function joints(props: Props, world: World, part: number): void {
  for (const { a, b } of world.joints) {
    if (GLASS[(a.on as Glass).kind].arm) continue;
    const at = poseOf(a.on!, part), [x, y] = placeOn(at, a.x, a.y), to = poseOf(b.on!, part), dx = to.x - x, dy = to.y - y, long = Math.hypot(dx, dy) || 1;
    props.bar(x - (dx / long) * 8, y - (dy / long) * 8, x + (dx / long) * 8, y + (dy / long) * 8, 8, COLOUR.brass);
  }
}

/** Brass lugs where the still's ropes are tied. */
function lugs(props: Props, world: World): void {
  for (const r of world.ropes) if (world.glass.some(g => g === r.b.on && g.kind === 'belly')) props.disc(...endAt(r.b), 8, COLOUR.brass, 1);
}

/** Glass that the rules no longer know of, and how it is held. */
type Loose = readonly (readonly [Glass, Pose])[];

/** Every piece that is still whole, and where it is. */
const wholeOf = (world: World, part: number, broken: Broken): (readonly [Glass, Pose])[] =>
  [...world.glass.map(g => [g, poseOf(g, part)] as const), ...broken.waiting().map(g => [g, poseOf(g, 1)] as const)];

/** What the glass has in it. What still hangs is drawn `lift` play units up from its place. */
export function drawInside({ props, wet }: Stage, world: World, part: number, broken: Broken, spills: Spills, lift = 0): void {
  const glass = wholeOf(world, part, broken).map(([g, at]) => [g, g.free ? at : { ...at, y: at.y - lift }] as const);
  drawHeaps(props, glass);
  drawOil(props, glass);
  drawShade(props, glass);
  spills.drawIn(wet, glass);
}

/** Everything that hangs or lies in the room, `part` of the way to the next step. What still hangs is drawn `lift` play units up from its place. */
export function drawWorld(stage: Stage, world: World, part: number, broken: Broken, fires?: Fires, flash?: Flash, lift = 0, carried: Loose = [], pegs = 1, door = 1): void {
  broken.flats.prepare(stage.slabs, world);
  if (!lift) return drawThings(stage, world, part, broken, fires, flash, true, carried, true, pegs, door);
  stage.layer();
  stage.raise(lift);
  drawThings(stage, { ...world, glass: world.glass.filter(g => !g.free) }, part, broken, fires, flash, false);
  stage.raise(0);
  // the burnt ends on the beam go with what hung there
  drawThings(stage, { ...world, glass: world.glass.filter(g => g.free), ropes: [], knots: [], racks: [], joints: [] }, part, broken, fires, flash, true, carried, lift < PLAY.height * 0.4, pegs, door);
}

function drawThings(stage: Stage, world: World, part: number, broken: Broken, fires: Fires | undefined, flash: Flash | undefined, loose: boolean, carried: Loose = [], ends = true, pegs = 1, door = 1): void {
  const { props, vessels } = stage;
  broken.flats.draw(stage, world, part, loose);
  ropes(props, world, part);
  if (loose) fires?.planks.draw(props, fires.sparks.calm());
  if (loose && ends) fires?.tails.draw(props);
  if (loose) drawPegs(props, world.pegs, pegs);
  if (loose && world.spikes) drawSpikes(props, world.spikes);
  if (loose && world.crossbow) drawCrossbow(props, world.crossbow, world.kit.crossbow, part, !!fires?.sparks.calm(), door);
  if (loose) for (const r of fires?.rings ?? []) ring(props, r, part, false);
  const crates = world.glass.filter(g => GLASS[g.kind].crate).map(g => [g, poseOf(g, part)] as const);
  for (const [, at] of crates) drawCrateBack(props, at);
  const poses = [...world.glass.filter(g => !GLASS[g.kind].flat && !GLASS[g.kind].crate).map(g => [g, poseOf(g, part)] as const), ...(loose ? broken.waiting() : []).map(g => [g, poseOf(g, 1)] as const), ...carried];
  for (const [g, at] of poses) if (NECKED.has(g.kind) && !g.bare && !(GLASS[g.kind].smashes && g.onFloor)) yoke(props, g, at);
  const glass = ([g, at]: readonly [Glass, Pose]) => {
    const ends = endsOf(g, world.joints), sheet = g.cracked && broken.sheets.of(g);
    vessels.whole(g, at, ends, g.hot ? 2 : fires?.warmthOf(g.id), flash?.litOf(g));
    if (sheet) vessels.cracked(g, at, sheet, world.step + part, ends);
  };
  packedIn(crates).forEach(glass);
  poses.filter(([g]) => !LET_OUT.has(g.kind) && !GLASS[g.kind].sixArms).forEach(glass);
  stage.layer();
  if (loose) stage.wet.drawSnow();
  for (const [, at] of crates) drawCrateFront(props, at);
  if (loose) fires?.crates.draw(props);
  drawBundles(props, poses);
  for (const [g, at] of poses) if (GLASS[g.kind].handle) drawHandle(props, at);
  drawBubbles(props, poses, world.step, fires?.sparks.calm() ?? false);
  for (const [g, at] of poses) if (GLASS[g.kind].sixArms) drawFlake(props, g, at, world.step + part, fires?.sparks.calm());
  for (const [g, at] of poses) if (GLASS[g.kind].smashes) { if (!g.onFloor) sling(props, g, at); } else if (NECKED.has(g.kind) && !g.bare) collar(props, g, at);
  for (const [g, at] of poses) if (g.gilded) drawGold(props, g, at, world.step + part);
  wound(props, world, part);
  joints(props, world, part);
  lugs(props, world);
  stage.layer();
  if (!loose) return;
  const inPile = ([g, at]: readonly [Glass, Pose]) => { if (at.y + SHAPES[g.kind].reach > FLOOR - PILE.ankles) stage.pile.drawFront(at.x, SHAPES[g.kind].reach); };
  stage.settle(broken.shards);
  poses.forEach(inPile);
  if (world.spikes?.up) stage.pile.drawFront(world.spikes.x, world.spikes.half);
  for (const s of broken.shards.all) vessels.shard(s);
  stage.layer();
  const out = poses.filter(([g]) => LET_OUT.has(g.kind));
  if (out.length) {
    out.forEach(glass);
    stage.layer();
    out.forEach(inPile);
  }
  drawBalls(props, world.balls.filter(b => !b.behind), part);
}
