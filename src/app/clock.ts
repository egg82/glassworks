import { STEPS_PER_SECOND } from '../data/motion.ts';

/** Turns frames of any length into whole steps, and says how far the frame lies past the last one. */
export class Clock {
  /** Seconds the last frame covered, for the player and for the room. */
  real = 0;
  passed = 0;
  private owed = 0;
  private last = 0;

  /**
   * Runs the steps due since the frame before. A long gap, such as a hidden tab, counts as one slow frame. The first
   * `frozen` seconds of it pass for the player and not for the room.
   */
  tick(now: number, step: () => void, frozen = 0): number {
    this.real = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.passed = Math.max(0, this.real - frozen);
    this.owed += this.passed * STEPS_PER_SECOND;
    this.last = now;
    while (this.owed >= 1) {
      this.owed--;
      step();
    }
    return this.owed;
  }
}
