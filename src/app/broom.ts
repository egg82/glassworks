import { SWEEP } from '../data/pile.ts';
import type { Bed } from '../draw/bed.ts';
import type { Heap } from '../draw/heap.ts';
import { beginPush, burnt, dropped, emptySpread, letGo, pushOn, reaches, settle, spreadOver, type Push } from '../rules/paying/sweep.ts';
import { worthOf } from '../rules/paying/worth.ts';
import type { RuleEvent } from '../rules/world.ts';
import type { Game } from './game.ts';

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

  /** `melted` is called at once whenever glass has burnt. */
  constructor(game: Game, bed: Bed, heap: Heap, melted: () => void) {
    this.game = game;
    this.bed = bed;
    this.heap = heap;
    this.melted = melted;
    // Of a floor from an earlier visit only the number was kept.
    spreadOver(this.spread, game.floor, bed.depths.map(() => 1));
  }

  /** There is glass to push, and no run is on. */
  get ready(): boolean { return this.game.between && this.game.floor > 0; }

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'shattered') dropped(this.spread, e.glass.x, worthOf(e.glass));
  }

  begin(x: number): void {
    this.end();
    this.push = beginPush(x);
    this.to = this.push.at;
    this.held = true;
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
    this.heap.letGo(this.push);
    this.push = null;
  }

  advance(seconds: number): void {
    settle(this.spread, seconds);
    if (this.push) {
      this.reach(Math.min(this.to, this.push.at + SWEEP.fastest * seconds));
      if (!this.held && this.push.at >= this.to) this.end();
    }
    this.heap.advance(seconds);
  }

  private reach(to: number): void {
    const push = this.push!;
    pushOn(this.spread, push, to, this.bed.depths);
    this.heap.follow(push);
    const worth = burnt(this.spread, push, this.game.floor);
    if (!worth) return;
    this.game.burn(worth);
    this.melted();
  }
}
