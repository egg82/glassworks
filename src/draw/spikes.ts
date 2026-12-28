import { FLOOR } from '../data/room.ts';
import type { Rgb } from '../data/light.ts';
import { SPIKES } from '../data/spikes.ts';
import type { Spikes } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

/** The pegs' iron, a little lighter, so that the points show in front of dark stone and in a pile. */
const IRON: Rgb = [0.23, 0.22, 0.22];
/** Half the width of a spike at its foot, and half the height of the bar they all stand on. */
const FOOT = 13, BAR = 10;

/** A row of slim iron spikes on one iron bar. Their points are where glass lands. */
export function drawSpikes(props: Props, { x, half, up }: Spikes): void {
  if (!up) return;
  const long = 2 * (half - SPIKES.inset), many = Math.round(long / SPIKES.apart), tall = SPIKES.tall * up;
  for (let i = 0; i <= many; i++) props.spike(x - long / 2 + (i * long) / many, FLOOR, tall, FOOT, IRON);
  props.bar(x - half, FLOOR - BAR * up, x + half, FLOOR - BAR * up, BAR * up, COLOUR.iron);
}
