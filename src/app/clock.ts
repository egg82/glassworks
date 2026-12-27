import { STEPS_PER_SECOND } from '../data/motion.ts';

/** Turns frames of any length into whole steps, and says how far the frame lies past the last one. */
export class Clock {
  /** Seconds the last frame covered. */
  passed = 0;
  private owed = 0;
  private last = 0;

  /** Runs the steps due since the frame before. A long gap, such as a hidden tab, counts as one slow frame. */
  tick(now: number, step: () => void): number {
    this.passed = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.owed += this.passed * STEPS_PER_SECOND;
    this.last = now;
    while (this.owed >= 1) {
      this.owed--;
      step();
    }
    return this.owed;
  }
}
