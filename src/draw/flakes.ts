import { STEPS_PER_SECOND } from '../data/motion.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass } from '../rules/world.ts';
import type { Pose } from './pose.ts';
import type { Props } from './props.ts';

/** How far one turns to either side of facing the player, and how quickly the slowest and the quickest swing there and back, in radians of the wave a second. */
const FURTHEST = (55 * Math.PI) / 180, SLOWEST = 0.6, QUICKEST = 1.2;
/** How many shapes of flake the shader draws. */
const SHAPES_OF = 3;

/** A snowflake that turns to and fro on its thread. It glints as it swings past the player, and it is bright while it waits to go off, save with reduced motion. */
export function drawFlake(props: Props, g: Glass, at: Pose, step: number, calm = false): void {
  const own = g.seed % 1000, pace = SLOWEST + ((g.seed % 97) / 97) * (QUICKEST - SLOWEST), turned = FURTHEST * Math.sin((step / STEPS_PER_SECOND) * pace + own);
  const glint = Math.max(0, Math.cos(turned - 0.35)) ** 40, lit = g.going && !calm ? 0.8 : 0;
  props.flake(at.x, at.y, SHAPES[g.kind].foot, at.a, Math.cos(turned), g.seed % SHAPES_OF, glint, lit);
}
