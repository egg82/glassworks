import type { RuleEvent } from '../rules/events.ts';
import type { Point } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';
import type { Sparks } from './sparks.ts';

/** One drawn stretch, and the seconds since. */
interface Stretch { from: Point; to: Point; age: number }

/** Seconds a stretch burns for, how thick it starts, how fast it rises, and how far apart it sheds embers. */
const BURNS = 0.34, THICK = 13, RISES = 40, EMBER_EVERY = 26;

/** The fire a drawn stroke leaves in the air. It thins and rises as it dies. Only for looks. */
export class Trail {
  private all: Stretch[] = [];

  /** Where the fire was drawn last, while it still burns. */
  get head(): Point | null { return this.all.at(-1)?.to ?? null; }

  hear(events: RuleEvent[], sparks: Sparks): void {
    for (const e of events) {
      if (e.type !== 'drawn') continue;
      this.all.push({ from: e.from, to: e.to, age: 0 });
      if (Math.random() < Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]) / EMBER_EVERY) sparks.embers(...e.to, 1, 90, 0, -45);
    }
  }

  advance(dt: number): void {
    for (const s of this.all) s.age += dt;
    this.all = this.all.filter(s => s.age < BURNS);
  }

  clear(): void { this.all = []; }

  draw(props: Props): void {
    for (const { from, to, age } of this.all) {
      const gone = age / BURNS, up = age * RISES, r = THICK * (1 - gone * 0.55), left = 1 - gone;
      props.streak(from[0], from[1] - up, to[0], to[1] - up, r * 1.6, COLOUR.flame, 0.9 * left);
      props.streak(from[0], from[1] - up, to[0], to[1] - up, r * 0.7, [1, 0.85, 0.6], 1.6 * left * left);
      props.glow(to[0], to[1] - up, 60, COLOUR.flame, 0.12 * left);
    }
  }
}
