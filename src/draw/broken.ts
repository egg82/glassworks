import type { RuleEvent } from '../rules/world.ts';
import { Shards } from './shards.ts';
import { Sheets } from './sheets.ts';

/** What drawing remembers about cracked and broken glass. It listens to the rules and never answers back. */
export class Broken {
  readonly sheets = new Sheets();
  readonly shards = new Shards();

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type !== 'shattered') continue;
      this.shards.burst(e.glass, e.blow, this.sheets);
      this.sheets.forget(e.glass);
    }
  }
}
