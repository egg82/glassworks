import type { Kit } from '../data/kit.ts';
import { DT } from '../data/motion.ts';
import type { Pane } from '../data/panes.ts';
import { firstRoom } from '../rules/hanging/first-room.ts';
import { hangsIn, newcomersOf } from '../rules/hanging/newcomers.ts';
import { puzzleRoom } from '../rules/hanging/puzzle-room.ts';
import { melt, NEW_GAME, timed, type Saved } from '../rules/paying/saved.ts';
import { clockOf, stop } from '../rules/run.ts';
import { step } from '../rules/step.ts';
import { kitFrom, setPane, turnPane } from '../rules/unlocking/panes.ts';
import type { Hold, Point, World } from '../rules/world.ts';

/** A press, and where the pointer was drawn after it. */
interface Act { press: Point | null; drawn: Point[] }

/** One run after another. It holds the room being played and the presses waiting for a step, one to each. */
export class Game {
  world: World;
  private seed: number;
  private fire: World['fire'];
  /** What every room is hung with, whatever panes are set, or null to go by the panes. */
  private fixed: Kit | null;
  /** What was kept from the runs before this one. */
  private before: Saved;
  private acts: Act[] = [];
  /** What panes brought that has hung in a room that was played. The next rooms owe the rest. */
  private seen: Set<string>;
  /** The set pieces that the last room was hung from. */
  private last: readonly string[] = [];
  /** How much of what this run has earned is in `before` already. */
  private counted = 0;
  /** Nothing has been pressed since the page opened. */
  private untouched = true;

  /** Without a seed it goes on from one of its own, and a new game opens on the room made by hand. `kept` is null for a new game. */
  constructor(seed: number | null, fire: World['fire'], fixed: Kit | null, kept: Saved | null) {
    this.before = kept ?? NEW_GAME;
    this.fire = fire;
    this.fixed = fixed;
    this.seed = seed ?? Math.floor(Math.random() * 2 ** 32);
    // a visit's first room shows what the newest pane brought, in case the page was closed before it was seen
    this.seen = new Set(newcomersOf(fixed ?? kitFrom({ ...this.before, panes: this.before.panes.slice(0, -1) })));
    this.world = seed === null && !kept ? firstRoom(this.seed, this.kit) : this.hung(false);
    this.world.fire = fire;
  }

  /** What the next room is hung with. */
  private get kit(): Kit { return this.fixed ?? kitFrom(this.before); }

  private hung(clockRuns: boolean): World { return puzzleRoom(this.seed, this.kit, clockRuns, { owes: newcomersOf(this.kit).filter(n => !this.seen.has(n)), sets: this.last }); }

  press(at: Point): void { this.acts.push({ press: at, drawn: [] }); }

  /** The pointer moved here while held down. */
  draw(at: Point): void {
    const last = this.acts.at(-1);
    if (last) last.drawn.push(at);
    else this.acts.push({ press: null, drawn: [at] });
  }

  /** The run that is over was timed. */
  timed(run: Saved['runs'][number]): void { this.before = timed(this.before, run); }

  /** One step of the rules. `still` leaves the very first room hanging still until somebody presses. `held` is where the hammer swings on, if it does. */
  step(still: boolean, held: Hold | null): void {
    const act = this.acts.shift();
    if (act?.press) this.untouched = false;
    if (still && this.untouched) return;
    step(this.world, act?.press, act?.drawn, held);
  }

  /** What the broken glass on the floor is worth, from every run since it was last burnt. */
  get floor(): number { return this.before.floor + this.world.run.earned - this.counted; }

  /** Between two runs, or before the first. */
  get between(): boolean { return !this.coming && (!this.begun || this.world.run.over !== null); }

  /** The next room is on its way down, and its clock hasn't started. */
  coming = false;

  /** The glass has arrived: the clock starts. */
  begin(): void {
    this.coming = false;
    this.untouched = false;
    this.world.run.begun ??= this.world.step;
  }

  stop(): void { stop(this.world); }

  /** Glass of this worth has gone from the floor into the furnace. */
  burn(worth: number): void {
    this.before = melt({ ...this.before, floor: this.floor }, worth);
    this.counted = this.world.run.earned;
  }

  /** What to keep now: everything up to the last run that is over. Its glass can still be falling, and still counts. */
  get kept(): Saved { return this.world.run.over ? { ...this.before, floor: this.floor } : this.before; }

  /** A new game in which nothing has happened worth keeping, so the next visit opens on the first room again. */
  get isNew(): boolean { return this.kept === NEW_GAME; }

  setPane(pane: Pane): void { this.change(setPane(this.before, pane)); }
  turnPane(pane: Pane): void { this.change(turnPane(this.before, pane)); }

  /** The player has done what the words were about. */
  told(word: string): void { if (!this.before.told.includes(word)) this.before = { ...this.before, told: [...this.before.told, word] }; }

  /** Turns whether the hammer keeps swinging without being held. */
  turnSwings(): void { this.before = { ...this.before, swings: !this.before.swings }; }

  /** A room that waits for its first press is hung again, so that the change is in it. */
  private change(to: Saved): void {
    if (to === this.before) return;
    this.before = to;
    if (this.begun) return;
    this.world = this.hung(false);
    this.world.fire = this.fire;
  }

  get begun(): boolean { return this.world.run.begun !== null; }

  /** Hangs the next room, whose clock waits. */
  next(): void {
    this.seed = (this.seed + 1) >>> 0;
    this.acts = [];
    this.before = this.kept;
    this.counted = 0;
    for (const name of hangsIn(this.world)) this.seen.add(name);
    this.last = this.world.sets;
    this.world = this.hung(false);
    this.world.fire = this.fire;
  }

  /** Seconds on the run's clock, as far as the frame has got. */
  clock(part: number): number {
    const { run } = this.world, seconds = clockOf(this.world);
    return seconds > 0 && !run.over ? seconds + part * DT : seconds;
  }
}
