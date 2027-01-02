import { FLASKS } from '../data/flasks.ts';
import type { Rack } from '../rules/world.ts';
import { placeOn, type Pose } from './pose.ts';
import { COLOUR, type Props } from './props.ts';

/** How far out its two uprights are, as a share, so that the open ends stay clear. */
const UPRIGHTS = 0.56;

/** A rack with shelves: a rail that its ropes are tied to, two uprights behind the glass, and a stout board with brass on top at the closed end of each shelf. `left` is how much of it hasn't burnt away. */
export function shelfRack(props: Props, half: number, shelves: NonNullable<Rack['shelves']>, at: Pose, left = 1): void {
  const { thick, rail, end } = FLASKS, r = thick / 2, out = half - end.thick / 2;
  const bar = (x: number, y: number, tx: number, ty: number, wide: number) => props.bar(...placeOn(at, x, y), ...placeOn(at, tx, ty), wide, COLOUR.wood, 'wood', left);
  for (const x of [-UPRIGHTS * half, UPRIGHTS * half]) bar(x, -rail, x, 0, r);
  bar(-half, -rail, half, -rail, r);
  for (const { y, open } of shelves) {
    bar(-half, y, half, y, r);
    bar(-open * out, y + r, -open * out, y - end.tall, end.thick / 2);
    props.bar(...placeOn(at, -open * out - end.thick / 2, y - end.tall), ...placeOn(at, -open * out + end.thick / 2, y - end.tall), 5, COLOUR.brass, 'bar', left);
  }
}
