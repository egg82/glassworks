import { CROSSBOW } from '../../data/crossbow.ts';
import { GLASS } from '../../data/glass.ts';
import { DT, GRAVITY, STEPS_PER_SECOND } from '../../data/motion.ts';
import { BEAM, FLOOR, PLAY } from '../../data/room.ts';
import { glassNear } from '../breaking/flat.ts';
import { hit } from '../breaking/hit.ts';
import { convex, hull, type Outline } from '../moving/outline.ts';
import { SHAPES } from '../moving/shape.ts';
import { groundAt } from '../moving/spikes.ts';
import { part } from '../hanging/ropes.ts';
import { touch } from '../moving/touch.ts';
import { between } from './pierce.ts';
import type { Glass, Point, World } from '../world.ts';

/** A bolt in the air: where its point is and was, which way it flies, the id of the glass it was shot at, and the ids of what it has hit. */
export interface Shot { id: number; x: number; y: number; ox: number; oy: number; way: number; at: number; met: number[] }

/** Which way it points and did a step ago, the steps until it is loaded, how many ropes the room was hung with, or its second helping, and its bolts in the air. */
export interface Crossbow { way: number; was: number; rests: number; ropes: number; shots: Shot[] }

/** It has shot, a bolt of it has come to a stop on something, it is loaded again, or a bolt has cut a rope here. */
export type CrossbowEvent = { type: 'shot'; shot: Shot } | { type: 'stopped'; shot: Shot; on: Glass | null } | { type: 'loaded' } | { type: 'cut'; x: number; y: number };

const TURN = CROSSBOW.turns * DT, FLIES = CROSSBOW.flies * DT, { x: X, y: Y } = CROSSBOW;

/** Puts it on the wall of a room that is already made, loaded and level. */
export function placeCrossbow(world: World): void {
  if (world.kit.crossbow) world.crossbow = { way: 0, was: 0, rests: 0, ropes: world.ropes.length, shots: [] };
}

/** Where its bolt would meet falling glass if it turned there and shot now. */
function ahead(bow: Crossbow, g: Glass): Point {
  let x = g.x, y = g.y;
  for (let i = 0; i < 6; i++) {
    const turn = Math.abs(Math.atan2(y - Y, x - X) - bow.way) / CROSSBOW.turns, t = turn + Math.max(0, Math.hypot(x - X, y - Y) - CROSSBOW.point) / CROSSBOW.flies;
    x = g.x + g.vx * t;
    y = g.y + g.vy * t + (GRAVITY * t * t) / 2;
  }
  return [x, y];
}

/** Nothing that hangs is on the way to a place, and no giant on a rack behind it, which the bolt would take all at once. */
function isClear(world: World, [x, y]: Point): boolean {
  const far = Math.hypot(x - X, y - Y), ux = (x - X) / far, uy = (y - Y) / far;
  return !world.glass.some(g => {
    const along = (g.x - X) * ux + (g.y - Y) * uy;
    return !g.free && !GLASS[g.kind].notGlass && along > 0 && (along < far || g.standsOn?.board.giant) && Math.abs((g.x - X) * uy - (g.y - Y) * ux) < SHAPES[g.kind].reach + CROSSBOW.r;
  });
}

/** A peg stands under falling glass, which will throw it off its way before it is down at a place. */
const onPeg = (world: World, g: Glass, y: number): boolean =>
  world.pegs.some(p => p.y > g.y && p.y < y && Math.abs(p.x - g.x - (g.vx * (p.y - g.y)) / Math.max(400, g.vy)) < SHAPES[g.kind].halfWidth + p.r);

/** The nearest falling glass that it can hit, which way that is, and whether it can be shot at yet. */
function aimOf(world: World, bow: Crossbow): { g: Glass; way: number; now: boolean } | null {
  let best: ReturnType<typeof aimOf> = null;
  for (const g of world.glass) {
    if (!g.free || g.going || g.onFloor || g.piece === null || GLASS[g.kind].notGlass) continue;
    const [x, y] = ahead(bow, g), now = y >= CROSSBOW.above, to: Point = [x, Math.max(y, CROSSBOW.above)], way = Math.atan2(to[1] - Y, x - X);
    if (x < 0 || x > PLAY.width || y + SHAPES[g.kind].foot > groundAt(world, x) || Math.abs(way) > CROSSBOW.swings || onPeg(world, g, to[1]) || !isClear(world, to)) continue;
    if (!best || g.x < best.g.x) best = { g, way, now };
  }
  return best;
}

function shoot(world: World, bow: Crossbow, at: Glass): void {
  const x = X + Math.cos(bow.way) * CROSSBOW.point, y = Y + Math.sin(bow.way) * CROSSBOW.point;
  const shot: Shot = { id: world.nextId++, x, y, ox: x, oy: y, way: bow.way, at: at.id, met: [] };
  bow.shots.push(shot);
  bow.rests = Math.round(world.kit.crossbow * STEPS_PER_SECOND);
  world.events.push({ type: 'shot', shot });
}

/** Where a bolt's last step has touched a piece. Flat glass is so wide that only a bolt shot at it meets it, at its middle. */
function touches(s: Shot, path: Outline, g: Glass): Point | null {
  if (g.going || GLASS[g.kind].notGlass || s.met.includes(g.id)) return null;
  if (GLASS[g.kind].flat) return g.id === s.at && s.x >= g.x && glassNear(g, s.x, s.y)?.off === 0 ? [s.x, s.y] : null;
  if (Math.hypot(g.x - s.x, g.y - s.y) > SHAPES[g.kind].reach + FLIES + CROSSBOW.r) return null;
  for (const o of g.placed) {
    const t = touch(o, path);
    if (t) return [t.at[0]![0], t.at[0]![1]];
  }
  return null;
}

/** Parts every rope that a bolt's last step has crossed, which its head cuts. Iron and wire it leaves. */
function cut(world: World, { ox, oy, x, y, way }: Shot): void {
  for (const { target: { rope }, along, segment } of between(world, [ox, oy], [x, y])) {
    if (!rope || !world.ropes.includes(rope)) continue;
    const at = ox + Math.cos(way) * along, high = oy + Math.sin(way) * along;
    part(world, rope, segment, at, high, false);
    world.events.push({ type: 'cut', x: at, y: high });
  }
}

/** Moves a bolt on by a step along its line. It flies on through what it breaks, and through all thick glass once the kit lets it. Returns whether it still flies. */
function flyOne(world: World, s: Shot): boolean {
  const ux = Math.cos(s.way), uy = Math.sin(s.way), { r } = CROSSBOW;
  s.ox = s.x; s.oy = s.y;
  s.x += ux * FLIES; s.y += uy * FLIES;
  const path = convex(hull([[s.ox - uy * r, s.oy + ux * r], [s.ox + uy * r, s.oy - ux * r], [s.x - uy * r, s.y + ux * r], [s.x + uy * r, s.y - ux * r]]));
  const found = world.glass.flatMap(g => { const at = touches(s, path, g); return at ? [{ g, at }] : []; }).sort((a, b) => a.at[0] - b.at[0]);
  for (const { g, at: [x, y] } of found) {
    s.met.push(g.id);
    const through = world.kit.boltThrough && GLASS[g.kind].class === 'thick';
    if (hit(world, g, { speed: through ? CROSSBOW.drives : CROSSBOW.hits, x, y, by: 'crossbow' })) continue;
    if (!GLASS[g.kind].flat) { g.vx += ux * CROSSBOW.shoves; g.vy += uy * CROSSBOW.shoves; }
    if (through) continue;
    s.x = x; s.y = y;
    world.events.push({ type: 'stopped', shot: s, on: g });
    return false;
  }
  if (s.x < PLAY.width && s.y > BEAM && s.y < FLOOR) return true;
  world.events.push({ type: 'stopped', shot: s, on: null });
  return false;
}

/** Runs the crossbow on by a step: it loads, turns to what falls, and shoots once that is where it can hit it. Until a rope has parted it keeps still. */
export function runCrossbow(world: World): void {
  const { crossbow: bow } = world;
  if (!bow) return;
  bow.shots = bow.shots.filter(s => {
    const flies = flyOne(world, s);
    cut(world, s);
    return flies;
  });
  if (bow.rests > 0 && --bow.rests === 0) world.events.push({ type: 'loaded' });
  const aim = world.run.over || world.ropes.length >= bow.ropes ? null : aimOf(world, bow), off = (aim?.way ?? 0) - bow.way;
  bow.was = bow.way;
  bow.way += Math.max(-TURN, Math.min(TURN, aim ? off : off * 0.02));
  if (aim?.now && !bow.rests && Math.abs(off) <= TURN) shoot(world, bow, aim.g);
}
