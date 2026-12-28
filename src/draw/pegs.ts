import { BANG } from '../data/pegs.ts';
import type { Rgb } from '../data/light.ts';
import type { Peg, RuleEvent } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';
import type { Sparks } from './sparks.ts';

/** Seconds the ring of a bang is seen, and longer when it can't be seen to move. */
const LASTS = 0.3, LASTS_STILL = 0.6;
const SIDES = 40;
const HOT: Rgb = [1, 0.36, 0.07], CAP: Rgb = [0.7, 0.17, 0.03], STEEL: Rgb = [0.24, 0.23, 0.23];

interface Ring { x: number; y: number; age: number }

/** Iron studs in the wall, with a charge in the cap. One that has gone off is dark until it can go off again. */
export function drawPegs(props: Props, pegs: readonly Peg[]): void {
  for (const { x, y, r, rests } of pegs) {
    const ready = 1 - Math.min(1, Math.max(0, rests / BANG.rests));
    props.disc(x, y, r, STEEL);
    props.disc(x, y, r * 0.5, COLOUR.iron);
    props.disc(x, y, r * 0.38, ready > 0 ? CAP : COLOUR.char);
    props.glow(x, y, r * 0.8, HOT, 1.1 * ready ** 3);
  }
}

/** What a bang leaves for a moment besides its flash: a ring that runs out as far as it reaches, a puff and some embers. */
export class Pegs {
  private rings: Ring[] = [];

  hear(events: RuleEvent[], sparks: Sparks): void {
    for (const e of events) {
      if (e.type !== 'bang') continue;
      this.rings.push({ x: e.x, y: e.y, age: 0 });
      sparks.embers(e.x, e.y, 12, 620);
      sparks.smoke(e.x, e.y, 5, 26);
    }
  }

  advance(dt: number): void {
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter(r => r.age < LASTS_STILL);
  }

  clear(): void { this.rings = []; }

  /** With reduced motion the ring stands still where it would have got to, and fades. */
  drawRings(props: Props, reach: number, calm: boolean): void {
    for (const { x, y, age } of this.rings) {
      const share = age / (calm ? LASTS_STILL : LASTS), left = 1 - share, r = calm ? reach : reach * (0.15 + 0.85 * (1 - left ** 2));
      if (left <= 0) continue;
      const at = (i: number): [number, number] => [x + Math.cos((i / SIDES) * Math.PI * 2) * r, y + Math.sin((i / SIDES) * Math.PI * 2) * r];
      for (let i = 0; i < SIDES; i++) props.streak(...at(i), ...at(i + 1), calm ? 4 : 3 + 7 * left, HOT, 0.6 * left);
    }
  }
}
