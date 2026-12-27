import { DT } from '../data/motion.ts';
import { firstRoom } from '../rules/hanging/first-room.ts';
import { toyRoom } from '../rules/hanging/toy-room.ts';
import { clockOf, stop } from '../rules/run.ts';
import { step } from '../rules/step.ts';
import type { Point, World } from '../rules/world.ts';

/** One run after another. It holds the room being played and the presses waiting for a step, one to each. */
export class Game {
  world: World;
  private seed: number;
  private presses: Point[] = [];
  /** Nothing has been pressed since the page opened. */
  private untouched = true;

  /** Without a seed it opens on the room made by hand, and goes on from a seed of its own. */
  constructor(seed: number | null) {
    this.seed = seed ?? Math.floor(Math.random() * 2 ** 32);
    this.world = seed === null ? firstRoom(this.seed) : toyRoom(seed);
  }

  press(at: Point): void { this.presses.push(at); }

  /** One step of the rules. `still` leaves the very first room hanging still until somebody presses. */
  step(still: boolean): void {
    const at = this.presses.shift();
    if (at) this.untouched = false;
    if (still && this.untouched) return;
    step(this.world, at);
  }

  get begun(): boolean { return this.world.run.begun !== null; }

  /** The one button: stops the run, or hangs the next room once it is over. Returns whether there is a new room. */
  stopOrNext(): boolean {
    if (!this.world.run.over) {
      stop(this.world);
      return false;
    }
    this.seed = (this.seed + 1) >>> 0;
    this.presses = [];
    this.world = toyRoom(this.seed, true);
    return true;
  }

  /** Seconds on the run's clock, as far as the frame has got. */
  clock(part: number): number {
    const { run } = this.world, seconds = clockOf(this.world);
    return seconds > 0 && !run.over ? seconds + part * DT : seconds;
  }
}
