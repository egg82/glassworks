import { GLASS } from '../data/glass.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Blow, Glass, World } from '../rules/world.ts';
import { TwoBeats } from './beats.ts';
import { Flats } from './flat/flats.ts';
import { Sheets } from './sheets.ts';

/** The biggest sliver, as a share of the whole. */
const SLIVER = 0.012;

/** What drawing remembers about cracked and broken glass. It listens to the rules and never answers back. */
export class Broken {
  readonly sheets = new Sheets();
  readonly shards = new TwoBeats();
  /** Flat glass has cracks of its own, which the rules know. */
  readonly flats = new Flats(this.shards);
  /** Broken, but still drawn standing for the frame or two until its pieces are worked out. */
  private standing: { glass: Glass; blow: Blow; into: Glass[] }[] = [];

  hear(events: RuleEvent[]): void {
    this.flats.hear(events);
    for (const e of events) if (e.type === 'shattered' && !GLASS[e.glass.kind].flat) this.standing.push(e);
  }

  advance(seconds: number, { glass, plates }: Pick<World, 'glass' | 'plates'>): void {
    const { sheets } = this, hanging = glass.filter(g => !GLASS[g.kind].flat), going = hanging.filter(g => g.going);
    sheets.work([...this.broken(), ...going, ...hanging.filter(g => g.cracked), ...hanging]);
    this.standing = this.standing.filter(({ glass, blow, into }) => {
      const pieces = sheets.pieces(glass);
      if (!pieces) return true;
      // What comes apart into chunks throws only its slivers. The chunks are glass still.
      const whole = pieces.reduce((t, p) => t + p.area, 0);
      this.shards.burst(glass, blow, into.length ? pieces.filter(p => p.area < whole * SLIVER) : pieces);
      sheets.forget(glass);
      return false;
    });
    this.shards.advance(seconds);
    this.flats.advance(seconds, plates);
  }

  waiting = (): Glass[] => this.standing.filter(s => !s.into.length).map(s => s.glass);
  private broken = (): Glass[] => this.standing.map(s => s.glass);
  /** Forgets a room's glass. What is already flying flies on. */
  clear(): void { this.sheets.clear(); this.flats.clear(); this.standing = []; }
}
