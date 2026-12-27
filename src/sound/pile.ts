/** Shards coming to rest: single ticks, and past a few at once a pouring layer that follows how fast they land. */

import { jitter } from './place.ts';
import type { Voices } from './voices.ts';

export class Pile {
  /** Shards landed lately: each adds one, and the count dies away. */
  private lately = 0;
  private ticked = 0;

  private voices: Voices;

  constructor(voices: Voices) { this.voices = voices; }

  land(pan: number): void {
    this.lately++;
    const now = this.voices.now;
    if (now - this.ticked < .035) return;
    this.ticked = now;
    this.voices.play('tick', .10 + Math.random() * .16, jitter(.4), pan);
  }

  frame(dt: number): void {
    if (!this.voices.ready) return;
    this.lately *= Math.exp(-dt * 7);
    this.voices.pourAt(Math.min(.55, Math.max(0, this.lately - 5) * .010));
  }
}
