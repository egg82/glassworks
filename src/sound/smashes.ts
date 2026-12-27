/** A vessel shattering. The struck note climbs a pentatonic scale along a chain. */

import { jitter } from './place.ts';
import type { Voices } from './voices.ts';

const SCALE = [0, 2, 4, 7, 9];

function note(step: number): number {
  const semitones = SCALE[((step % 5) + 5) % 5]! + 12 * Math.floor(step / 5);
  return 392 * 2 ** (semitones / 12);
}

export class Smashes {
  private last = 0;
  private together = 0;

  private voices: Voices;

  constructor(voices: Voices) { this.voices = voices; }

  /** Heavier glass sits lower and rings longer. `chain` counts this break; `speed` is the blow that did it. */
  play(weight: number, chain: number, pan: number, speed: number): void {
    if (!this.voices.ready) return;
    const now = this.voices.now;
    if (now - this.last < .03) this.together++;
    else this.together = 0;
    this.last = now;
    // breaks in one frame share the room
    const share = 1 / (1 + this.together * .7);
    const climb = Math.min(14, chain - 1);
    const up = 2 ** (climb / 30);
    const hard = Math.min(1, .55 + speed / 1600);
    if (weight > 3) this.heavy(share, climb, up, hard, pan);
    else this.light(weight, share, climb, up, hard, pan);
  }

  /** The room is clear: five notes of the scale, close together. */
  chord(): void {
    [0, 2, 4, 5, 7].forEach((step, i) => this.voices.chime(note(step), i * .06, 1.8, .07));
  }

  private heavy(share: number, climb: number, up: number, hard: number, pan: number): void {
    this.voices.play('big', share * hard, jitter(.08) * up, pan);
    this.voices.play('thud', .85 * share, .52, pan * .5);
    this.voices.play('small', .4 * share, .8 * up, pan, .035);
    [0, 2].forEach((step, i) => this.voices.chime(note(climb + step - 5), .006 + i * .05, 1.5, .09 * share));
  }

  private light(weight: number, share: number, climb: number, up: number, hard: number, pan: number): void {
    const low = 1.12 - weight * .16;
    this.voices.play('small', .82 * share * hard, jitter(.10) * low * up * 1.04, pan);
    this.voices.play('thud', .26 * share * hard, 1.05 * low, pan);
    this.voices.chime(note(climb + (weight > 1.05 ? 0 : 1)), .004, .5 + weight * .25, .062 * share);
  }
}
