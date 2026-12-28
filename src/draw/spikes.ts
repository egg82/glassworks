import { FLOOR } from '../data/room.ts';
import type { Rgb } from '../data/light.ts';
import { SPIKES } from '../data/spikes.ts';
import type { Spikes } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

/** Forged iron, a little lighter than the pegs so that the points show against dark stone, and the row behind, which is darker. */
const FRONT: Rgb = [0.34, 0.33, 0.34], BACK: Rgb = [0.15, 0.145, 0.15];
/** Half the width of a spike at its foot, how high the row behind stands against the front one, and the rail they are set in. */
const FOOT = 17, BEHIND = 0.8, RAIL = 9;

/** Two rows of iron spikes in a rail. The points of the front row are where glass lands. */
export function drawSpikes(props: Props, { x, half, up }: Spikes): void {
  if (!up) return;
  const long = 2 * (half - SPIKES.inset), many = Math.round(long / SPIKES.apart), apart = long / many, tall = SPIKES.tall * up, first = x - long / 2;
  for (let i = 0; i < many; i++) props.spike(first + (i + 0.5) * apart, FLOOR, tall * BEHIND, FOOT * 0.9, BACK);
  for (let i = 0; i <= many; i++) props.spike(first + i * apart, FLOOR, tall, FOOT, FRONT);
  props.bar(x - half, FLOOR, x + half, FLOOR, RAIL * up, COLOUR.iron);
}
