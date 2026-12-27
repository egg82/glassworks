import { GLASS } from '../data/glass.ts';
import { FURNACE, WINDOW } from '../data/light.ts';
import { BEAM, HAMMER_LINE, PLAY } from '../data/room.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass, World } from '../rules/world.ts';
import { placeOn, poseOf, ropePath, type Pose } from './pose.ts';
import { COLOUR, type Props } from './props.ts';
import type { Broken } from './broken.ts';
import type { Stage } from './stage.ts';

/** What is built into the room: the window's sky, the furnace's fire, and the brackets at the hammer's reach. */
export function fittings(props: Props, furnace: number): void {
  props.sky(WINDOW.x, (WINDOW.top + WINDOW.bottom) / 2, WINDOW.halfWidth, (WINDOW.bottom - WINDOW.top) / 2);
  props.fire(FURNACE.x, FURNACE.foot - FURNACE.height / 2, FURNACE.halfWidth, FURNACE.height / 2, furnace);
  for (const [wall, out] of [[0, -1], [PLAY.width, 1]] as const) {
    props.bar(wall + out * 4, HAMMER_LINE, wall + out * 74, HAMMER_LINE, 6, COLOUR.iron);
    props.bar(wall + out * 70, HAMMER_LINE, wall + out * 70, HAMMER_LINE + 56, 5, COLOUR.iron);
    props.bar(wall + out * 14, HAMMER_LINE + 4, wall + out * 68, HAMMER_LINE + 48, 3.5, COLOUR.iron);
  }
}

const weightOf = (g: Glass) => (GLASS[g.kind].class === 'thick' ? 1 : 0);

function ropes(props: Props, world: World, part: number): void {
  for (const r of world.ropes) {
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
  for (const k of world.knots) {
    const at = poseOf(k, part);
    props.disc(at.x, at.y, k.im ? 7 : 15, k.im ? COLOUR.rope : COLOUR.iron, k.im ? 0 : 1);
  }
}

/** The loop a piece hangs by, from its tie down to both sides of its neck. */
function yoke(props: Props, g: Glass, at: Pose): void {
  const s = SHAPES[g.kind], p = PROFILES[g.kind], k = GLASS[g.kind].scale, ball = !!GLASS[g.kind].ball;
  const w = ball ? 6 : p.radius(p.top + 12) * k + 1, y = s.top + (ball ? 2 : 13), tie = placeOn(at, 0, s.tie), r = weightOf(g) ? 2.2 : 1.3;
  props.rope([placeOn(at, -w, y), tie, placeOn(at, w, y)], r);
  props.disc(...tie, weightOf(g) ? 6 : 3.8, COLOUR.rope);
}

/** Two turns of cord round its neck, drawn over the glass. */
function collar(props: Props, g: Glass, at: Pose): void {
  if (GLASS[g.kind].ball) return;
  const p = PROFILES[g.kind], k = GLASS[g.kind].scale, r = weightOf(g) ? 2.6 : 1.6, y = (p.top + (weightOf(g) ? 19 : 12.5)) * k;
  const w = p.radius(y / k) * k + 1;
  for (const e of [0, r * 1.7]) props.rope([placeOn(at, -w, y + e), placeOn(at, w, y + e)], r);
  if (g.kind === 'brick') props.rope([placeOn(at, 0, p.top * k), placeOn(at, 0, p.foot * k)], r);
}

/** Everything that hangs or lies in the room, `part` of the way to the next step. */
export function drawWorld(stage: Stage, world: World, part: number, broken: Broken): void {
  const { props, vessels } = stage;
  ropes(props, world, part);
  const poses = world.glass.map(g => [g, poseOf(g, part)] as const);
  for (const [g, at] of poses) yoke(props, g, at);
  for (const [g, at] of poses) {
    vessels.whole(g, at);
    if (g.cracked) vessels.cracked(g, at, broken.sheets.of(g), world.step + part);
  }
  stage.layer();
  for (const [g, at] of poses) collar(props, g, at);
  for (const s of broken.shards.all) vessels.shard(s);
  stage.layer();
}

/** The sledge, with its head at the given place. */
export function sledge(props: Props, x: number, y: number, turn = -0.62, size = 1): void {
  const c = Math.cos(turn), s = Math.sin(turn), w = 34, h = 19, long = 265;
  const at = (u: number, v: number) => [x + ((u + w) * c - v * s) * size, y + ((u + w) * s + v * c) * size] as const;
  props.bar(...at(0, -h - 7), ...at(4, long), 7.4 * size, COLOUR.wood, 'wood');
  props.bar(...at(3, long * 0.66), ...at(4, long), 8.6 * size, [0.13, 0.07, 0.05], 'rope');
  props.head(...at(0, 0), w, h, turn, size);
}
