/** The building blocks of a synthesised buffer: decaying sines and filtered noise, added in place. */

export const SAMPLE_RATE = 44100;
export const TAU = Math.PI * 2;

export type Samples = Float32Array<ArrayBuffer>;

export const silence = (seconds: number): Samples => new Float32Array(Math.ceil(seconds * SAMPLE_RATE));

/** A sine that dies away with time constant `tau`, starting `at` seconds in. */
export function ping(x: Samples, at: number, frequency: number, tau: number, level: number): void {
  const start = Math.floor(at * SAMPLE_RATE);
  const count = Math.min(x.length - start, Math.floor(tau * 6 * SAMPLE_RATE));
  const turn = TAU * frequency / SAMPLE_RATE;
  const phase = Math.random() * TAU;
  for (let i = 0; i < count; i++) {
    x[start + i]! += Math.sin(phase + turn * i) * Math.exp(-i / (tau * SAMPLE_RATE)) * level * Math.min(1, i / 12);
  }
}

/** Noise that dies away, held between `highPass` and `lowPass` in Hz by a pair of one-pole filters. */
export function burst(
  x: Samples, at: number, length: number, tau: number, level: number, highPass: number, lowPass: number,
): void {
  const start = Math.floor(at * SAMPLE_RATE);
  const count = Math.min(x.length - start, Math.floor(length * SAMPLE_RATE));
  const lowStep = 1 - Math.exp(-TAU * lowPass / SAMPLE_RATE);
  const highStep = 1 - Math.exp(-TAU * highPass / SAMPLE_RATE);
  let low = 0;
  let high = 0;
  for (let i = 0; i < count; i++) {
    low += (Math.random() * 2 - 1 - low) * lowStep;
    high += (low - high) * highStep;
    x[start + i]! += (low - high) * Math.exp(-i / (tau * SAMPLE_RATE)) * level;
  }
}

/** Scales the loudest sample to `peak`, and fades the last 900 samples out. */
export function normalise(x: Samples, peak: number): Samples {
  let most = 0;
  for (const v of x) most = Math.max(most, Math.abs(v));
  for (let i = 0; i < x.length; i++) x[i]! *= peak / most;
  const fade = Math.min(x.length, 900);
  for (let i = 0; i < fade; i++) x[x.length - 1 - i]! *= i / fade;
  return x;
}
