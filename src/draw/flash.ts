import { COLOURS } from '../data/colours.ts';
import { GLASS } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Glass } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

/** Seconds the glass stays lit, and its star, which is gone before the glass flies apart. */
const LASTS = 0.16, STAR_LASTS = 0.09;
/** The same for a gilded piece that pays more, whose gold light fades slowly, and how far that reaches, in play units. */
const GOLD_LASTS = 0.6, GOLD_REACH = 210;
const GOLD: Rgb = [1, 0.66, 0.16];
/** No thick glass may have gone, and no peg or fireball have flashed, for this many seconds before a flash, so there are never more than three in a second. */
export const APART = 0.34;
const RAYS = 7;

/** `glass` is null for the bang of a peg and for a fireball. */
interface Burst { glass: Glass | null; x: number; y: number; size: number; age: number; turn: number; gold?: boolean }

/** Thick glass lights up in its own colour as it goes, with a white star where it was hit. A peg going off is a small orange flash, and so is a fireball. Only for looks: it lights nothing else. */
export class Flash {
  private all: Burst[] = [];
  /** Seconds since thick glass last went, flash or none. */
  private since = Infinity;
  private calm: () => boolean;
  constructor(calm: () => boolean) { this.calm = calm; }

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type !== 'going' || (GLASS[e.glass.kind].class !== 'thick' && e.glass.gilded !== 'bright') || GLASS[e.glass.kind].flat) continue;
      const { top, foot, halfWidth } = SHAPES[e.glass.kind];
      if (this.since >= APART && !this.calm()) this.all.push({ glass: e.glass, x: e.blow.x, y: e.blow.y, size: Math.max(halfWidth, (foot - top) / 2), age: 0, turn: Math.random() * 6, gold: e.glass.gilded === 'bright' });
      this.since = 0;
    }
    // after the glass, which matters more when both come at once
    for (const e of events) {
      if ((e.type !== 'bang' && e.type !== 'burst') || (e.type === 'bang' && e.small) || this.since < APART || this.calm()) continue;
      this.all.push({ glass: null, x: e.x, y: e.y, size: e.type === 'burst' ? e.reach * 1.3 : 95, age: 0, turn: 0 });
      this.since = 0;
    }
  }

  /** `seconds` is real time, so slow motion never brings two flashes closer together. */
  advance(seconds: number): void {
    this.since += seconds;
    for (const b of this.all) b.age += seconds;
    this.all = this.all.filter(b => b.age < (b.gold ? GOLD_LASTS : LASTS));
  }

  /** How brightly a piece is lit up, from 0 to 1. */
  litOf = (g: Glass): number => this.all.reduce((most, b) => (b.glass === g ? Math.max(most, 1 - b.age / LASTS, 0) : most), 0);

  draw(props: Props): void {
    for (const { glass: g, x, y, size, age, turn, gold } of this.all) {
      const left = 1 - age / LASTS;
      if (!g) {
        props.glow(x, y, size * 1.7, COLOUR.flame, 1.3 * left);
        props.glow(x, y, size * 0.5, [1, 0.85, 0.6], 2 * left);
        continue;
      }
      if (gold) props.glow(x, y, GOLD_REACH, GOLD, 1.3 * (1 - age / GOLD_LASTS) ** 2);
      else props.glow(g.x, g.y, size * 1.7, COLOURS[g.hue]!.fleck, 0.4 * left);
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
