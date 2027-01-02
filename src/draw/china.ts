import type { Rgb } from '../data/light.ts';
import type { Point } from '../rules/world.ts';
import { placeOn, type Pose } from './pose.ts';
import type { Props } from './props.ts';

const WHITE: Rgb = [0.72, 0.74, 0.78];
/** Where a cup's handle runs, from under its lip round to its side. */
const HANDLE: readonly Point[] = [[28, -15], [36, -17], [41, -11], [39, -2], [31, 4], [23, 4]];

/** A cup's handle. The cup itself is drawn as glassware is. */
export function drawHandle(props: Props, at: Pose): void {
  HANDLE.slice(1).forEach((to, i) => props.bar(...placeOn(at, HANDLE[i]![0], HANDLE[i]![1]), ...placeOn(at, to[0], to[1]), 3, WHITE));
}
