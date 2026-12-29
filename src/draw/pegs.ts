import { BANG } from '../data/pegs.ts';
import type { Rgb } from '../data/light.ts';
import type { Peg } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

const HOT: Rgb = [1, 0.36, 0.07], CAP: Rgb = [0.7, 0.17, 0.03], RIM: Rgb = [0.085, 0.08, 0.078];

/** Iron studs in the wall, with a charge in the cap. One that has gone off is dark until it can go off again. `out` is how far they stand out of the wall, from 0 to 1. */
export function drawPegs(props: Props, pegs: readonly Peg[], out = 1): void {
  if (out <= 0) return;
  for (const { x, y, r: whole, rests } of pegs) {
    const r = whole * out;
    const ready = 1 - Math.min(1, Math.max(0, rests / BANG.rests));
    props.disc(x, y, r, RIM);
    props.disc(x, y, r * 0.5, COLOUR.iron);
    props.disc(x, y, r * 0.38, ready > 0 ? CAP : COLOUR.char);
    props.glow(x, y, r * 0.8, HOT, 1.1 * ready ** 3);
  }
}
