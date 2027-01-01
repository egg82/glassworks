import type { GLASS } from '../../data/glass.ts';
import type { Point } from '../../rules/world.ts';
import { COLOUR, type Props } from '../props.ts';
import { seenAt, type Lie } from './lie.ts';

/** How wide and high the glass in a frame is, and how wide the iron round it. */
type Size = Pick<NonNullable<(typeof GLASS)['sheet']['flat']>, 'width' | 'height' | 'frame'>;
/** How far out its lugs are, as a share of half its width. */
const LUGS = 0.72;

/** The iron frame of a sheet. It has `lugs` where its ropes are tied, while it hangs. */
export function drawFrame(props: Props, lie: Lie, { width, height, frame: f }: Size, lugs: boolean): void {
  const W = width / 2, H = height / 2, at = (x: number, y: number) => seenAt(lie, x, y).slice(0, 2) as Point, w = W + f * 0.6, h = H + f * 0.6;
  const corners = [[-w, -h], [w, -h], [w, h], [-w, h]] as const;
  corners.forEach(([x, y], i) => { const [u, v] = corners[(i + 1) % 4]!; props.bar(...at(x, y), ...at(u, v), f, COLOUR.iron); });
  for (const [x, y] of corners) props.disc(...at(x, y), f * 1.5, COLOUR.iron);
  if (lugs) for (const side of [-1, 1]) props.disc(...at(side * W * LUGS, -H - f), 9, COLOUR.brass, 1);
}
