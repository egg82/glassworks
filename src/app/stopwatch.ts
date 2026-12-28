/** Seconds between two frames above which nobody was looking: the page was hidden, or the machine asleep. */
const AWAY = 1;

/** Times the runs, and what passes between them, by the player's clock. Time away from the page isn't counted. */
export class Stopwatch {
  private last: number | null = null;
  /** Seconds since the run began or ended. */
  private since = 0;
  private running = false;
  /** Seconds between the last run and this one, or null for the first of a visit. */
  private waited: number | null = null;
  private ended = false;

  /** Called every frame. Returns the seconds before a run and the seconds it took, once it is over. */
  tick(now: number, running: boolean): readonly [waited: number | null, took: number] | null {
    const gap = this.last === null ? 0 : (now - this.last) / 1000;
    this.last = now;
    if (gap < AWAY) this.since += gap;
    if (running === this.running) return null;
    this.running = running;
    const seconds = Math.round(this.since * 10) / 10;
    this.since = 0;
    if (running) {
      this.waited = this.ended ? seconds : null;
      return null;
    }
    this.ended = true;
    return [this.waited, seconds];
  }
}
