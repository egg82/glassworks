import { BALL } from '../data/balls.ts';
import { GLASS } from '../data/glass.ts';
import { STEPS_PER_SECOND } from '../data/motion.ts';
import type { Rgb } from '../data/light.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { World } from '../rules/world.ts';
import { placeOn, poseOf, type Pose } from './pose.ts';
import type { Props } from './props.ts';

const STEEL: Rgb = [0.34, 0.36, 0.39];
/** Where they lie in a jar: how far off its axis and above its foot, in balls. */
const HEAP = [[-2.1, 1.5], [0, 1.3], [2.1, 1.5], [-1.1, 3.2], [1.1, 3.2]] as const;
/** How much bigger one looks as it leaves the hand, and the seconds in which it shrinks away. */
const NEARER = 1.2, GOES = 0.12;

/** The balls in a jar, drawn over its glass, which hides what is behind it. */
export function drawHeap(props: Props, at: Pose): void {
  const { foot } = SHAPES.jar, r = BALL.r * GLASS.jar.scale;
  for (const [x, y] of HEAP) props.disc(...placeOn(at, x * r, foot - y * r), r, STEEL, 0);
}

/** One ball, such as the next to be thrown, at the pointer. */
export const drawBall = (props: Props, x: number, y: number, size = 1): void => props.disc(x, y, BALL.r * size, STEEL);

/** The balls that have been thrown, `part` of the way to the next step. */
export function drawBalls(props: Props, { balls }: World, part: number): void {
  for (const b of balls) {
    const { x, y } = poseOf(b, part), comes = b.coming / (BALL.comes * STEPS_PER_SECOND);
    drawBall(props, x, y, (1 + NEARER * comes) * Math.min(1, b.left / (GOES * STEPS_PER_SECOND)));
  }
}
