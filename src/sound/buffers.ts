/** The sounds synthesised ahead of time, so that playing one is a single voice. */

import { burst, normalise, ping, SAMPLE_RATE, silence, TAU, type Samples } from './samples.ts';

/** The struck vessel's own short ring. */
function ring(x: Samples, size: number): void {
  const root = 1500 / (1 + size * .9) * (.94 + Math.random() * .12);
  [1, 2.32, 4.25, 6.63].forEach((multiple, i) => {
    const frequency = root * multiple * (.99 + Math.random() * .02);
    ping(x, .001, frequency, (.085 + size * .06) / (1 + i * .7), .42 / (1 + i * .6));
  });
}

/** The tail of tinkles that thins out. */
function tinkles(x: Samples, size: number, length: number): void {
  const count = 34 + size * 60;
  for (let i = 0; i < count; i++) {
    const at = .02 - Math.log(1 - Math.random() * .97) * (.10 + size * .15);
    const frequency = 2300 * 2 ** (Math.random() * 2.1 - size * .25);
    if (at < length - .05) {
      const level = .34 * Math.random() * Math.exp(-at / (.22 + size * .2));
      ping(x, at, frequency, .012 + Math.random() ** 2 * .07, level);
      ping(x, at, frequency * (1.5 + Math.random()), .010 + Math.random() * .02, level * .6);
    }
  }
}

/** The low knock under a big break. */
function boom(x: Samples, size: number): void {
  let phase = 0;
  for (let i = 0; i < SAMPLE_RATE * .32; i++) {
    phase += TAU * (52 + 110 * Math.exp(-i / 1500)) / SAMPLE_RATE;
    x[i]! += Math.sin(phase) * Math.exp(-i / 4200) * .75 * size;
  }
}

/** A whole break. Size 0 is a small vessel, 1 a carboy. Bigger is lower, longer, and has more bits. */
export function smash(size: number): Samples {
  const length = .75 + size * .75;
  const x = silence(length);
  burst(x, 0, .012, .0022, 2.6, 1800, 16000);
  burst(x, .001, .16, .020 + size * .022, 1.15, 2600, 12000);
  burst(x, .006, .4, .07 + size * .05, .34, 4200, 15000);
  // the crunch: many tiny fractures
  for (let i = 0; i < 26 + size * 34; i++) {
    const at = .003 + Math.random() ** 1.8 * (.07 + size * .13);
    burst(x, at, .006, .0011, .9 * Math.random(), 2200, 14000);
  }
  ring(x, size);
  tinkles(x, size, length);
  if (size > .5) boom(x, size);
  return normalise(x, .9);
}

export function crack(): Samples {
  const x = silence(.22);
  burst(x, 0, .008, .0014, 2, 2600, 16000);
  for (let i = 0; i < 7; i++) {
    const at = .002 + Math.random() * .035;
    burst(x, at, .004, .0008, 1.2 * Math.random(), 3000, 15000);
  }
  const root = 2100 + Math.random() * 900;
  [1, 2.4, 4.1].forEach((multiple, i) => ping(x, 0, root * multiple, .035 / (1 + i * .6), .4 / (1 + i)));
  return normalise(x, .7);
}

/** One shard touching down. */
export function tick(): Samples {
  const x = silence(.14);
  const root = 2600 * 2 ** (Math.random() * 1.5);
  burst(x, 0, .003, .0006, .7, 3000, 15000);
  [1, 1.83, 2.9].forEach((multiple, i) => ping(x, 0, root * multiple, .022 / (1 + i * .5), .6 / (1 + i)));
  return normalise(x, .5);
}

export function thud(): Samples {
  const x = silence(.2);
  let phase = 0;
  for (let i = 0; i < x.length; i++) {
    phase += TAU * (74 + 130 * Math.exp(-i / 520)) / SAMPLE_RATE;
    x[i] = Math.sin(phase) * Math.exp(-i / 1500);
  }
  burst(x, 0, .03, .005, .8, 300, 2600);
  ping(x, 0, 640, .02, .25);
  return normalise(x, .8);
}

/** Many shards landing at once, to be looped. */
export function pour(): Samples {
  const length = 2.4;
  const x = silence(length);
  for (let i = 0; i < 1500; i++) {
    const at = Math.random() * (length - .1);
    const frequency = 2200 * 2 ** (Math.random() * 1.9);
    ping(x, at, frequency, .006 + Math.random() ** 2 * .03, .2 * Math.random());
    if (i % 3 === 0) burst(x, at, .004, .0009, .5 * Math.random(), 2500, 14000);
  }
  return normalise(x, .6);
}
