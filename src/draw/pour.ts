import { FURNACE } from '../data/light.ts';
import { FLOOR, PLAY } from '../data/room.ts';
import type { Bed } from './bed.ts';
import { between } from './drift.ts';
import type { Pile } from './pile.ts';
import { onSide } from './shaders/sides.ts';
import type { Shard } from './shards.ts';
import type { Sparks } from './sparks.ts';
import type { Vessels } from './vessels.ts';

/** The heap ends here, before the sill. */
export const STOPS = PLAY.width + 140;
/** A full heap is seen to go in as this many shards, and the least a heap is seen as. */
const POURED = 170, FULL = 32000, FEWEST = 24;
/** The furnace flares by how many shards go in a second, up to `most`, evened out over about twice `over` seconds. One counts `from` this far on its way, to make up for that. */
const FLARES = { most: 400, over: 0.09, from: 0.55 } as const;
/** With reduced motion it is evened out over this instead, so that the fire swells slowly. */
const SWELLS = 0.45;
/** How many shards unbroken glass counts as when it goes in. */
const WHOLE = 14;

interface Faller { shard: Shard; from: readonly [number, number]; to: readonly [number, number]; high: number; gone: number; lasts: number; fed: boolean }

/** A shard of its own like one in the pile, to be moved about. */
export function loose(pile: Pile): Shard | null {
  const like = pile.some();
  return like && { ...like, turn: between(0, 6.3), tilt: between(0, 6.3), spin: between(-1, 1), tumble: between(0.5, 1), flown: 9, resting: 0, near: 1, laid: false };
}

/** What falls from the heap into the furnace, and how the fire answers. */
export class Pour {
  /** How much brighter the furnace burns for the glass that has just gone in, from 0 to 1. */
  flare = 0;
  private pile: Pile;
  private sparks: Sparks;
  /** Shards that have left the heap for the fire in this pull, and how many will in all. */
  private poured = 0;
  private all = FEWEST;
  private fallers: Faller[] = [];
  /** Shards that have gone in since the last frame, and how many a second that is, evened out once and then again. */
  private fed = 0;
  private rate: [number, number] = [0, 0];

  constructor(pile: Pile, sparks: Sparks) {
    this.pile = pile;
    this.sparks = sparks;
  }

  begin(): void { this.poured = 0; }

  /** How much of the heap has reached the fire, from 0 to 1. */
  get gone(): number { return (this.poured - this.fallers.length) / Math.floor(this.all); }

  /** Nothing is on its way into the fire. */
  get empty(): boolean { return !this.fallers.length; }

  /** A shard has gone in here by itself. */
  feed(to: readonly [number, number]): void {
    this.fed++;
    this.sparks.embers(...to, 1, 260, -110, -230);
  }

  /** Glass tumbles off a heap of so much `glass` into the furnace, until `part` of it has gone. With reduced motion only the fire shows that it went in. */
  from(glass: number, part: number, bed: Bed, seconds: number): void {
    this.all = Math.max(FEWEST, POURED * Math.min(1, glass / FULL));
    for (; this.poured < Math.floor(this.all * Math.min(1, part)); this.poured++) {
      if (this.sparks.calm()) {
        this.fed++;
        continue;
      }
      const shard = loose(this.pile);
      if (!shard) return;
      const x = between(STOPS - 260, STOPS + 40), from = [x, FLOOR - bed.at(x) * between(0.35, 1) - 10] as const;
      const to = onSide(1, FURNACE.far + between(-60, 60), FURNACE.foot - between(5, 110));
      this.fallers.push({ shard, from, to, high: between(5, 80), gone: -between(0, seconds), lasts: between(0.28, 0.5), fed: false });
    }
  }

  /** `whole` is where each unbroken piece went in since the last call. */
  advance(seconds: number, whole: (readonly [number, number])[]): void {
    for (const to of whole) {
      this.sparks.embers(...to, 12, 260, -110, -230);
      this.fed += WHOLE;
    }
    this.fallers = this.fallers.filter(f => {
      const { shard: s, from, to } = f, u = Math.max(0, Math.min(1, (f.gone += seconds) / f.lasts));
      s.x = from[0] + (to[0] - from[0]) * u;
      s.y = from[1] + (to[1] - from[1]) * u - f.high * 4 * u * (1 - u);
      s.turn += s.spin * seconds * 9;
      s.tilt += s.tumble * seconds * 12;
      s.near = (1 - 0.4 * u) * Math.min(1, (1 - u) * 6);
      if (u >= FLARES.from && !f.fed) this.fed += Number(f.fed = true);
      if (u === 1) this.sparks.embers(...to, 1, 260, -110, -230);
      return u < 1;
    });
    this.burn(seconds);
  }

  /** The fire swells and sinks with what goes in, once and smoothly. */
  private burn(seconds: number): void {
    if (!seconds) return;
    const { rate } = this, share = 1 - Math.exp(-seconds / (this.sparks.calm() ? SWELLS : FLARES.over));
    rate[0] += (this.fed / seconds - rate[0]) * share;
    rate[1] += (rate[0] - rate[1]) * share;
    this.fed = 0;
    this.flare = rate[1] < 1 ? 0 : Math.min(1, Math.sqrt(rate[1] / FLARES.most));
  }

  draw(vessels: Vessels): void {
    for (const { shard, gone } of this.fallers) if (gone > 0) vessels.shard(shard);
  }
}
