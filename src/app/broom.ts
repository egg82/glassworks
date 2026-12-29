import { SIDE } from '../data/light.ts';
import { SWEEP } from '../data/pile.ts';
import { placeOf, type Bed } from '../draw/bed.ts';
import { backFor, type Heap } from '../draw/heap.ts';
import { Rake, type Stand } from '../draw/rake.ts';
import { beginPush, burnt, dropped, emptySpread, letGo, pushOn, reaches, settle, spreadOver, type Push } from '../rules/paying/sweep.ts';
import { worthOf } from '../rules/paying/worth.ts';
import type { Point, RuleEvent, World } from '../rules/world.ts';
import type { Game } from './game.ts';
import type { Hand } from './hand.ts';

/** How fast the number of what has melted climbs to where it belongs, and the seconds it stays once it is there. */
const CLIMBS = 7, STAYS = 1.3;
/** The pile begins, on the left, where it is this deep. */
const BEGINS = 12;

/** The player pushing the pile along the floor, between two runs. */
export class Broom {
  readonly heap: Heap;
  readonly rake = new Rake();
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
    // Of a floor from an earlier visit only the number was kept. The bed has been filled to match.
    spreadOver(this.spread, game.floor, bed.depths);
  }

  /** No run is on. */
  get idle(): boolean { return this.game.between; }

  /** There is glass to push as well. */
  get ready(): boolean { return this.idle && (this.pays || this.game.world.run.over !== null); }

  /** What lies on the floor is worth something. The bits that are left after that can still be pushed. */
  get pays(): boolean { return this.idle && this.game.floor > 0; }

  /** The floor has been swept since this room's run was over. */
  get done(): boolean { return this.swept === this.game.world; }

  /** Moves the rake to where it is wanted. `hand` is null while the player is at the window. */
  carry(seconds: number, hand: Hand | null, calm: boolean): void { this.rake.advance(seconds, hand && this.stand(hand.at, hand.touches), calm); }

  /** Whether the hand holds the rake, and not the hammer. */
  holds(at: Point | null): boolean { return this.idle && at !== null && (this.heap.back !== null || (this.ready && at[1] >= SIDE.foot)); }

  private stand(at: Point | null, touches: boolean): Stand | null {
    const { back } = this.heap;
    if (back !== null) return { x: back, lies: false, pushes: true };
    if (at && this.holds(at)) return { x: beginPush(at[0]).from ? at[0] : backFor(at[0]), lies: false, pushes: false };
    if (at || !touches || !this.ready) return null;
    return { x: placeOf(Math.max(0, this.bed.all.findIndex(d => d > BEGINS))), lies: true, pushes: false };
  }

  /** What to show as melted now, or 0 for nothing. */
  get amount(): number { return this.burnt.left > 0 ? Math.round(this.burnt.shown) : 0; }

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'shattered') dropped(this.spread, e.glass.x, worthOf(e.glass, e.counts));
  }

  /** It pushes by itself, to show how, and not for the player. */
  shows = false;

  begin(x: number, shows = false): void {
    this.end();
    this.shows = shows;
    this.push = beginPush(x);
    this.to = this.push.at;
    this.held = true;
    if (!shows) this.swept = this.game.world;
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
