import type { Kit } from '../data/kit.ts';
import { DT } from '../data/motion.ts';
import type { Pane } from '../data/panes.ts';
import { firstRoom } from '../rules/hanging/first-room.ts';
import { puzzleRoom } from '../rules/hanging/puzzle-room.ts';
import { NEW_GAME, type Saved } from '../rules/paying/saved.ts';
import { clockOf, stop } from '../rules/run.ts';
import { step } from '../rules/step.ts';
import { setPane, turnTrap } from '../rules/unlocking/panes.ts';
import type { Point, World } from '../rules/world.ts';

/** A press, and where the pointer was drawn after it. */
interface Act { press: Point | null; drawn: Point[] }

/** One run after another. It holds the room being played and the presses waiting for a step, one to each. */
export class Game {
  world: World;
  private seed: number;
  private fire: World['fire'];
  /** What the next room is hung with. */
  private kit: Kit;
  /** What was kept from the runs before this one. */
  private before: Saved;
  private acts: Act[] = [];
  /** Nothing has been pressed since the page opened. */
  private untouched = true;

  /** Without a seed it goes on from one of its own, and a new game opens on the room made by hand. `kept` is null for a new game. */
  constructor(seed: number | null, fire: World['fire'], kit: Kit, kept: Saved | null) {
    this.before = kept ?? NEW_GAME;
    this.fire = fire;
    this.kit = kit;
    this.seed = seed ?? Math.floor(Math.random() * 2 ** 32);
    this.world = seed === null && !kept ? firstRoom(this.seed, kit) : puzzleRoom(this.seed, kit);
    this.world.fire = fire;
  }

  press(at: Point): void { this.acts.push({ press: at, drawn: [] }); }

  /** The pointer moved here while held down. */
  draw(at: Point): void {
    const last = this.acts.at(-1);
    if (last) last.drawn.push(at);
    else this.acts.push({ press: null, drawn: [at] });
  }

  /** One step of the rules. `still` leaves the very first room hanging still until somebody presses. */
  step(still: boolean): void {
    const act = this.acts.shift();
    if (act?.press) this.untouched = false;
    if (still && this.untouched) return;
    step(this.world, act?.press, act?.drawn);
  }

  /** What the broken glass on the floor is worth, from every run since it was last burnt. */
  get floor(): number { return this.before.floor + this.world.run.earned; }

  /** What to keep now: everything up to the last run that is over. Its glass can still be falling, and still counts. */
  get kept(): Saved { return this.world.run.over ? { ...this.before, floor: this.floor } : this.before; }

  /** A new game in which nothing has happened worth keeping, so the next visit opens on the first room again. */
  get isNew(): boolean { return this.kept === NEW_GAME; }

  setPane(pane: Pane): void { this.before = setPane(this.before, pane); }
  turnTrap(pane: Pane): void { this.before = turnTrap(this.before, pane); }

  get begun(): boolean { return this.world.run.begun !== null; }

  /** The one button: stops the run, or hangs the next room once it is over. Returns whether there is a new room. */
  stopOrNext(): boolean {
    if (!this.world.run.over) {
      stop(this.world);
      return false;
    }
    this.seed = (this.seed + 1) >>> 0;
    this.acts = [];
    this.before = this.kept;
    this.world = puzzleRoom(this.seed, this.kit, true);
    this.world.fire = this.fire;
    return true;
  }

  /** Seconds on the run's clock, as far as the frame has got. */
  clock(part: number): number {
    const { run } = this.world, seconds = clockOf(this.world);
    return seconds > 0 && !run.over ? seconds + part * DT : seconds;
  }
}
