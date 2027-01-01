import { jitter } from './place.ts';
import type { Voices } from './voices.ts';

/** The fire catching all at once behind its door. */
export function fireBangs(voices: Voices): void {
  voices.play('thud', 0.9, 0.5, 0.6);
  voices.hiss(0, 0.5, 0.26, 240, 0.6, 'bandpass', 0.01);
  voices.hiss(0.02, 0.9, 0.12, 700, 0.6, 'bandpass', 0.05);
}

/** The round window going, from the furnace's side to the other in this many seconds, and its pieces coming down. */
export function windowBreaks(voices: Voices, across: number): void {
  voices.play('big', 0.85, 0.95, 0.3);
  for (let i = 0; i < 4; i++) voices.play('small', 0.42 * jitter(0.3), 0.85 + 0.08 * i, 0.4 - 0.27 * i, ((i + 1) * across) / 4);
  for (let i = 0; i < 9; i++) voices.play('tick', 0.16 * jitter(0.8), jitter(0.5), Math.random() - 0.5, 0.55 + Math.random() * 0.6);
}

/** Another window out of sight. The further off, the quieter and lower. */
export function breaksAway(voices: Voices, { pan, level, rate }: { pan: number; level: number; rate: number }): void {
  voices.play('big', level, rate, pan);
  voices.play('small', level * 0.4, rate * 0.9, pan, 0.07);
}

/** One stroke of a pen in a hurry. */
export function penScratches(voices: Voices): void { voices.hiss(0, 0.07, 0.035, 2600 * jitter(0.4), 1.4, 'bandpass', 0.015); }

/** The hole drawing everything in, louder and higher until it stops. */
export function pulls(voices: Voices, seconds: number): void {
  voices.hiss(0, seconds + 0.15, 0.22, 380, 0.7, 'bandpass', seconds * 0.9);
  voices.tone(55, 0, seconds + 0.1, 0.12, 0, 'triangle', 165, seconds * 0.85);
  for (let i = 0; i < 12; i++) voices.play('tick', 0.05 + 0.008 * i, 0.9 + 0.05 * i, 0.5 - i * 0.045, 0.1 + (seconds - 0.3) * (i / 12) ** 0.7);
}
