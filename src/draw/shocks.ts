import { SHOCK } from '../data/hammer.ts';
import type { Rgb } from '../data/light.ts';
import { DT } from '../data/motion.ts';
import { FLOOR } from '../data/room.ts';
import type { World } from '../rules/world.ts';
import type { Props } from './props.ts';

const LINE: Rgb = [1, 0.78, 0.5], DUST: Rgb = [0.42, 0.36, 0.3];
const SIDES = 48;
/** How flat the ring lies, and how big a puff of dust runs with it at each side. */
const FLAT = 0.07, PUFF = 46;
/** The hoops it is drawn with, from its front to the end of its wake: how far behind the front, how thick, and how bright. */
const HOOPS = [[0, 14, 1], [16, 16, 0.45], [36, 18, 0.22], [60, 20, 0.1]] as const;

/** Rings that run along the floor, drawn from where the rules have them: a flat hoop, and low dust at each side. With reduced motion the hoop stands where it will get to, faint from the start, and fades. */
export function drawShocks(props: Props, world: World, part: number, calm: boolean): void {
  for (const { x, far, reach } of world.shocks ?? []) {
    const now = Math.min(reach, far + part * DT * SHOCK.runs), left = 1 - now / reach, r = calm ? reach : now, strength = calm ? 0.3 : 0.35 + 0.55 * left;
    const at = (i: number, r: number): [number, number] => [x + Math.cos((i / SIDES) * Math.PI * 2) * r, FLOOR + 4 + Math.sin((i / SIDES) * Math.PI * 2) * r * FLAT];
    for (const [back, thick, share] of calm ? HOOPS.slice(0, 1) : HOOPS) {
      if (r <= back) continue;
      for (let i = 0; i < SIDES; i++) props.streak(...at(i, r - back), ...at(i + 1, r - back), thick, LINE, strength * share * (calm ? left : 1));
    }
    if (calm) continue;
    for (const side of [-1, 1]) {
      const size = PUFF * (0.5 + 0.5 * left);
      for (const [back, share] of [[0, 1], [40, 0.8], [84, 0.55]] as const) if (r > back) props.smoke(x + side * (r - back), FLOOR - size * share * 0.6, size * share, DUST, strength * 1.3 * share);
    }
  }
}
