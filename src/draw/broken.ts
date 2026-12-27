import type { Blow, Glass, RuleEvent } from '../rules/world.ts';
import { Shards } from './shards.ts';
import { Sheets } from './sheets.ts';

/** What drawing remembers about cracked and broken glass. It listens to the rules and never answers back. */
export class Broken {
  readonly sheets = new Sheets();
  readonly shards = new Shards();
  /** Broken, but still drawn standing for the frame or two until its pieces are worked out. */
  private standing: { glass: Glass; blow: Blow }[] = [];

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'shattered') this.standing.push(e);
  }

  /** `hanging` is all the glass still in the room. */
  advance(seconds: number, hanging: Glass[]): void {
    const { sheets } = this, going = hanging.filter(g => g.going);
    sheets.work([...this.waiting(), ...going, ...hanging.filter(g => g.cracked), ...hanging]);
    this.standing = this.standing.filter(({ glass, blow }) => {
      const pieces = sheets.pieces(glass);
      if (!pieces) return true;
      this.shards.burst(glass, blow, pieces);
      sheets.forget(glass);
      return false;
    });
    this.shards.advance(seconds);
  }

  waiting = (): Glass[] => this.standing.map(s => s.glass);
  /** Forgets a room's glass. What is already flying flies on. */
  clear(): void { this.sheets.clear(); this.standing = []; }
}
