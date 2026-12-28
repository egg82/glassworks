import { COLOURS, GLASS } from '../data/glass.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass, RuleEvent } from '../rules/world.ts';
import type { Props } from './props.ts';

/** Seconds the glass stays lit, and its star, which is gone before the glass flies apart. */
const LASTS = 0.16, STAR_LASTS = 0.09;
/** No thick glass may have gone for this many seconds before a flash, so there are never more than three in a second. */
const APART = 0.34;
const RAYS = 7;

interface Burst { glass: Glass; x: number; y: number; size: number; age: number; turn: number }

/** Thick glass lights up in its own colour as it goes, with a white star where it was hit. Only for looks: it lights nothing else. */
export class Flash {
  private all: Burst[] = [];
  /** Seconds since thick glass last went, flash or none. */
  private since = Infinity;
  private calm: () => boolean;
  constructor(calm: () => boolean) { this.calm = calm; }

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type !== 'going' || GLASS[e.glass.kind].class !== 'thick') continue;
      const { top, foot, halfWidth } = SHAPES[e.glass.kind];
      if (this.since >= APART && !this.calm()) this.all.push({ glass: e.glass, x: e.blow.x, y: e.blow.y, size: Math.max(halfWidth, (foot - top) / 2), age: 0, turn: Math.random() * 6 });
      this.since = 0;
    }
  }

  /** `seconds` is real time, so slow motion never brings two flashes closer together. */
  advance(seconds: number): void {
    this.since += seconds;
    for (const b of this.all) b.age += seconds;
    this.all = this.all.filter(b => b.age < LASTS);
  }

  /** How brightly a piece is lit up, from 0 to 1. */
  litOf = (g: Glass): number => this.all.reduce((most, b) => (b.glass === g ? Math.max(most, 1 - b.age / LASTS) : most), 0);

  draw(props: Props): void {
    for (const { glass: g, x, y, size, age, turn } of this.all) {
      const left = 1 - age / LASTS;
      props.glow(g.x, g.y, size * 1.7, COLOURS[g.hue]!.fleck, 0.4 * left);
      const star = 1 - age / STAR_LASTS;
      if (star <= 0) continue;
      props.glow(x, y, size * 0.45, [1, 1, 1], 1.5 * star);
      for (let i = 0; i < RAYS; i++) {
        const a = turn + (i / RAYS) * Math.PI * 2 + Math.sin(i * 5 + turn) * 0.3, long = size * (0.45 + 0.35 * Math.abs(Math.sin(i * 3.7 + turn))) ;
        for (const [reach, wide] of [[1, 0.009], [0.6, 0.02], [0.3, 0.034]] as const) {
          props.streak(x, y, x + Math.cos(a) * long * reach, y + Math.sin(a) * long * reach, 0.8 + size * wide, [1, 1, 1], 0.9 * star);
        }
      }
    }
  }
}
