import type { Rgb } from '../data/light.ts';
import { STEPS_PER_SECOND } from '../data/motion.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass } from '../rules/world.ts';
import type { Pose } from './pose.ts';
import type { Props } from './props.ts';

type Point = readonly [x: number, y: number];
/** What its body keeps of the light, and what its edges catch: cold from the window up on the left, and a little warm from the furnace on the right. */
const BODY: Rgb = [0.16, 0.5, 0.85], COLD: Rgb = [0.55, 0.85, 1], WARM: Rgb = [1, 0.55, 0.28], GLINT: Rgb = [1, 1, 1];
/** How far one turns to either side of facing the player, and how quickly the slowest and the quickest swing there and back, in radians of the wave a second. */
const FURTHEST = (55 * Math.PI) / 180, SLOWEST = 0.6, QUICKEST = 1.2;
/** Half as wide as an arm is, as a share of its length. */
const HALF = 0.15;

/** Each shape's side branches, as [how far out, how long], in shares of an arm. */
const SHAPES_OF = [[[0.48, 0.36]], [[0.6, 0.42]], [[0.4, 0.26], [0.7, 0.24]]] as const;

/** One bar of glass, from its foot to its end: its outline, which is all that shows of it but a faint body. */
interface Bar { from: Point; to: Point; outline: Point[] }
function bar(from: Point, turn: number, long: number, half: number): Bar {
  const c = Math.cos(turn), s = Math.sin(turn), at = (u: number, v: number): Point => [from[0] + u * c - v * s, from[1] + u * s + v * c];
  return { from, to: at(long, 0), outline: [at(0, half), at(long - half, half), at(long, 0), at(long - half, -half), at(0, -half)] };
}

const BARS: readonly Bar[][] = SHAPES_OF.map(branches => Array.from({ length: 6 }, (_, i) => {
  const turn = (i * Math.PI) / 3 - Math.PI / 2, c = Math.cos(turn), s = Math.sin(turn);
  return [bar([c * HALF * 1.7, s * HALF * 1.7], turn, 1 - HALF * 1.7, HALF), ...branches.flatMap(([far, long]) => [-1, 1].map(side => bar([c * far, s * far], turn + (side * Math.PI) / 3, long, HALF * 0.8)))];
}).flat());

/** A snowflake of clear glass that turns to and fro on its thread. The room shows through it. Its edges catch the light, it glints as it swings past the player, and it is bright while it waits to go off, save with reduced motion. */
export function drawFlake(props: Props, g: Glass, at: Pose, step: number, calm = false): void {
  const own = g.seed % 1000, pace = SLOWEST + ((g.seed % 97) / 97) * (QUICKEST - SLOWEST), turned = FURTHEST * Math.sin((step / STEPS_PER_SECOND) * pace + own), wide = Math.cos(turned);
  const r = SHAPES[g.kind].foot, c = Math.cos(at.a), s = Math.sin(at.a), glint = Math.max(0, Math.cos(turned - 0.35)) ** 40, lit = g.going && !calm ? 0.8 : 0, thin = 0.3 + 0.7 * wide;
  const put = ([x, y]: Point) => [at.x + (x * wide * c - y * s) * r, at.y + (x * wide * s + y * c) * r] as const;
  for (const { from, to, outline } of BARS[g.seed % BARS.length]!) {
    props.streak(...put(from), ...put(to), 5.5, BODY, (0.34 + 0.2 * glint) * thin + lit);
    for (let i = 1; i < outline.length; i++) {
      const a = put(outline[i - 1]!), b = put(outline[i]!);
      // how far this edge faces the window, from -1 to 1. The one that faces away shows only what the furnace gives it
      const faces = (0.8 * (b[1] - a[1]) - 0.6 * (b[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
      props.streak(...a, ...b, 1.2, faces > 0 ? COLD : WARM, (faces > 0 ? 0.12 + 0.6 * faces : 0.12 - 0.12 * faces) * thin + lit);
      if (glint > 0.02 && faces > 0) props.streak(...a, ...b, 1.6, GLINT, 1.1 * glint * faces);
    }
  }
}
