import type { Rgb } from '../data/light.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Props } from './props.ts';
import type { Sparks } from './sparks.ts';

/** Seconds a ring is seen, and longer when it can't be seen to move. */
const LASTS = 0.3, LASTS_STILL = 0.6;
const SIDES = 40;
const HOT: Rgb = [1, 0.36, 0.07];
/** The ring of a small bang, which is cold glass going: pale, thinner and dimmer. */
const PALE: Rgb = [0.55, 0.8, 1], PALE_STRENGTH = 0.22, PALE_WIDE = 0.5;

interface Ring { x: number; y: number; reach: number; age: number; small: boolean }

/** A circle of light, `wide` to each side of its line. */
export function circle(props: Props, x: number, y: number, r: number, wide: number, strength: number, colour = HOT): void {
  const at = (i: number): [number, number] => [x + Math.cos((i / SIDES) * Math.PI * 2) * r, y + Math.sin((i / SIDES) * Math.PI * 2) * r];
  for (let i = 0; i < SIDES; i++) props.streak(...at(i), ...at(i + 1), wide, colour, strength);
}

/** What a bang or a fireball leaves for a moment besides its flash: a ring that runs out as far as it reaches, a puff and some embers. */
export class Rings {
  private all: Ring[] = [];

  hear(events: RuleEvent[], sparks: Sparks): void {
    for (const e of events) {
      if (e.type !== 'bang' && e.type !== 'burst') continue;
      this.all.push({ x: e.x, y: e.y, reach: e.reach, age: 0, small: e.type === 'bang' && !!e.small });
      sparks.embers(e.x, e.y, e.type === 'burst' ? 26 : 12, 620);
      sparks.smoke(e.x, e.y, 5, 26);
    }
  }

  advance(dt: number): void {
    for (const r of this.all) r.age += dt;
    this.all = this.all.filter(r => r.age < LASTS_STILL);
  }

  clear(): void { this.all = []; }

  /** With reduced motion the ring stands still where it would have got to, and fades. */
  draw(props: Props, calm: boolean): void {
    for (const { x, y, reach, age, small } of this.all) {
      const share = age / (calm ? LASTS_STILL : LASTS), left = 1 - share, r = calm ? reach : reach * (0.15 + 0.85 * (1 - left ** 2));
      const wide = calm ? 4 : 3 + 7 * left;
      if (left > 0) circle(props, x, y, r, small ? wide * PALE_WIDE : wide, (small ? PALE_STRENGTH : 0.6) * left, small ? PALE : HOT);
    }
  }
}
