import { BALL } from '../data/balls.ts';
import { GLASS } from '../data/glass.ts';
import { STEPS_PER_SECOND } from '../data/motion.ts';
import type { Rgb } from '../data/light.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Ball, Glass, World } from '../rules/world.ts';
import { placeOn, poseOf, type Pose } from './pose.ts';
import type { Props } from './props.ts';

const STEEL: Rgb = [0.5, 0.53, 0.58];
/** In the row on the wall, which is far from the window. */
export const IN_ROW: Rgb = [1, 1.05, 1.12];
/** Seen through a jar, whose glass keeps back most of the light. */
const THROUGH: Rgb = [0.85, 0.9, 0.97], SHADE: Rgb = [0.01, 0.01, 0.012];
/** Where they lie in a jar: how far off its axis and above its foot, in balls. */
const HEAP = [[-2.15, 1.9], [0, 1.75], [2.15, 1.9], [-1.08, 3.65], [1.08, 3.65]] as const;
/** How big they look in a jar, whose round wall makes them bigger. */
const IN_JAR = BALL.r * GLASS.jar.scale * 1.25;
/** How much bigger one looks as it leaves the hand, and the seconds in which it shrinks away. */
const NEARER = 1.2, GOES = 0.12;
/** The seconds of its flight that one is smeared over, and how much each part of the smear covers. */
const SMEAR = 0.034, SMEARS = [[1, 0.12], [0.8, 0.12], [0.6, 0.14], [0.4, 0.18], [0.2, 0.25]] as const;
/** The size of the one at the pointer, and what is left of that just after a throw. */
const AIMED = 0.7, RESTING = 0.55;

/** Where the balls in a jar are in the room. */
export function heapOf(at: Pose): [number, number][] {
  const { foot } = SHAPES.jar, r = IN_JAR;
  return HEAP.map(([x, y]) => placeOn(at, x * r, foot - y * r));
}

/** The balls in every jar that holds some. They are only seen through its glass. */
export function drawHeaps(props: Props, glass: readonly (readonly [Glass, Pose])[]): void {
  const r = IN_JAR;
  for (const [g, at] of glass) {
    if (!g.balls) continue;
    const heap = heapOf(at);
    for (const [x, y] of heap) props.disc(x, y, r * 1.35, SHADE);
    for (const [x, y] of heap) props.ball(x, y, r, THROUGH);
  }
}

/** One ball that moves at `vx`, `vy`, smeared along the way it has come. */
export function drawMoving(props: Props, x: number, y: number, vx: number, vy: number, size: number): void {
  const r = BALL.r * size;
  if (Math.hypot(vx, vy) * SMEAR > r) for (const [back, cover] of SMEARS) props.bar(x - vx * SMEAR * back, y - vy * SMEAR * back, x, y, r * (1 - back * 0.8), STEEL, 'bar', cover);
  props.ball(x, y, r, STEEL);
}

/** The next ball to be thrown, at the pointer. It is small just after a throw and has grown again when it is ready. */
export function drawAimed(props: Props, { steel }: World, x: number, y: number): void {
  const ready = 1 - Math.min(1, steel.rest / (BALL.between * STEPS_PER_SECOND));
  props.ball(x, y, BALL.r * AIMED * (RESTING + (1 - RESTING) * ready), STEEL);
}

/** The balls that have been thrown, `part` of the way to the next step. */
export function drawBalls(props: Props, balls: readonly Ball[], part: number): void {
  for (const b of balls) {
    const { x, y } = poseOf(b, part), comes = b.coming / (BALL.comes * STEPS_PER_SECOND);
    drawMoving(props, x, y, b.vx, b.vy, (1 + NEARER * comes) * Math.min(1, b.left / (GOES * STEPS_PER_SECOND)));
  }
}
