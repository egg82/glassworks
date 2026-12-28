import { STEPS_PER_SECOND } from '../data/motion.ts';

/** How fast the room goes in slow motion. */
const SLOW_RATE = 0.3;

/** Turns frames of any length into whole steps, and says how far the frame lies past the last one. */
export class Clock {
  /** Seconds the last frame covered, for the player and for the room. */
  real = 0;
  passed = 0;
  private owed = 0;
  private last = 0;

  /**
   * Runs the steps due since the frame before. A long gap, such as a hidden tab, counts as one slow frame. The first
   * `frozen` seconds of it pass for the player and not for the room, and the `slow` seconds after those pass slowly.
   */
  tick(now: number, step: () => void, frozen = 0, slow = 0): number {
    this.real = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    const free = Math.max(0, this.real - frozen);
    this.passed = free - Math.min(free, slow) * (1 - SLOW_RATE);
    this.owed += this.passed * STEPS_PER_SECOND;
    this.last = now;
    while (this.owed >= 1) {
      this.owed--;
      step();
    }
    return this.owed;
  }
}
