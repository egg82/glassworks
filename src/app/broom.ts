import { SWEEP } from '../data/pile.ts';
import type { Bed } from '../draw/bed.ts';
import type { Heap } from '../draw/heap.ts';
import { beginPush, burnt, dropped, emptySpread, letGo, pushOn, reaches, settle, spreadOver, type Push } from '../rules/paying/sweep.ts';
import { worthOf } from '../rules/paying/worth.ts';
import type { RuleEvent, World } from '../rules/world.ts';
import type { Game } from './game.ts';

/** How fast the number of what has melted climbs to where it belongs, and the seconds it stays once it is there. */
const CLIMBS = 7, STAYS = 1.3;

/** The player pushing the pile along the floor, between two runs. */
export class Broom {
  readonly heap: Heap;
  private push: Push | null = null;
  private to = 0;
  private held = false;
  private spread = emptySpread();
  private game: Game;
  private bed: Bed;
  private melted: () => void;
  /** The room whose glass was last pushed. */
  private swept: World | null = null;
  /** What the last push has burnt, how much of that is shown, and for how much longer. */
  private burnt = { worth: 0, shown: 0, left: 0 };

  /** `melted` is called at once whenever glass has burnt. */
  constructor(game: Game, bed: Bed, heap: Heap, melted: () => void) {
    this.game = game;
    this.bed = bed;
    this.heap = heap;
    this.melted = melted;
    // Of a floor from an earlier visit only the number was kept.
    spreadOver(this.spread, game.floor, bed.depths.map(() => 1));
  }

  /** No run is on. */
  get idle(): boolean { return this.game.between; }

  /** There is glass to push as well. */
  get ready(): boolean { return this.idle && this.game.floor > 0; }

  /** The floor has been swept since this room's run was over. */
  get done(): boolean { return this.swept === this.game.world; }

  /** What to show as melted now, or 0 for nothing. */
  get amount(): number { return this.burnt.left > 0 ? Math.round(this.burnt.shown) : 0; }

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'shattered') dropped(this.spread, e.glass.x, worthOf(e.glass));
  }

  begin(x: number): void {
    this.end();
    this.push = beginPush(x);
    this.to = this.push.at;
    this.held = true;
    this.swept = this.game.world;
    this.burnt = { worth: 0, shown: 0, left: 0 };
    this.heap.begin(this.push);
  }

  move(x: number): void { this.to = Math.max(this.to, reaches(x)); }

  /** The hand lets go. The heap still gets as far as the hand did. */
  release(): void { this.held = false; }

  /** Finishes a push at once, for a run that is about to begin. */
  end(): void {
    if (!this.push) return;
    this.reach(this.to);
    letGo(this.spread, this.push);
    this.heap.letGo();
    this.push = null;
  }

  advance(seconds: number): void {
    settle(this.spread, seconds);
    if (this.push) {
      this.reach(Math.min(this.to, this.push.at + SWEEP.fastest * seconds));
      if (!this.held && this.push.at >= this.to) this.end();
    }
    this.heap.advance(seconds, this.game.world);
    this.count(seconds);
  }

  /** The number waits for the first glass to reach the fire. */
  private count(seconds: number): void {
    const { burnt: b } = this;
    if (b.shown === b.worth) b.left -= seconds;
    else if (b.shown || this.heap.flare > 0) {
      b.shown = Math.min(b.worth, b.shown + (b.worth - b.shown) * (1 - Math.exp(-seconds * CLIMBS)) + 0.2);
      b.left = STAYS;
    }
  }

  private reach(to: number): void {
    const push = this.push!;
    pushOn(this.spread, push, to, this.bed.depths);
    const worth = burnt(this.spread, push, this.game.floor);
    if (!worth) return;
    this.game.burn(worth);
    this.burnt.worth += worth;
    this.melted();
  }
}
