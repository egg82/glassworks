import type { Kit } from '../data/kit.ts';
import { DT } from '../data/motion.ts';
import { firstRoom } from '../rules/hanging/first-room.ts';
import { puzzleRoom } from '../rules/hanging/puzzle-room.ts';
import { clockOf, stop } from '../rules/run.ts';
import { step } from '../rules/step.ts';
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
  /** What the glass from the runs before this one is worth. */
  private before = 0;
  private acts: Act[] = [];
  /** Nothing has been pressed since the page opened. */
  private untouched = true;

  /** Without a seed it opens on the room made by hand, and goes on from a seed of its own. */
  constructor(seed: number | null, fire: World['fire'], kit: Kit) {
    this.fire = fire;
    this.kit = kit;
    this.seed = seed ?? Math.floor(Math.random() * 2 ** 32);
    this.world = seed === null ? firstRoom(this.seed, kit) : puzzleRoom(seed, kit);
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
  get floor(): number { return this.before + this.world.run.earned; }

  get begun(): boolean { return this.world.run.begun !== null; }

  /** The one button: stops the run, or hangs the next room once it is over. Returns whether there is a new room. */
  stopOrNext(): boolean {
    if (!this.world.run.over) {
      stop(this.world);
      return false;
    }
    this.seed = (this.seed + 1) >>> 0;
    this.acts = [];
    this.before = this.floor;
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
