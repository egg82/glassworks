/** The audio context and the ways of making a noise in it. Everything is silent until `wake`. */

import { crack, pour, smash, thud, tick } from './buffers.ts';
import { buildChain, VOLUME, type Chain } from './chain.ts';
import { SAMPLE_RATE, type Samples } from './samples.ts';

type BankName = 'small' | 'big' | 'crack' | 'tick' | 'thud' | 'pour';
type Bank<T> = Record<BankName, T[]>;

interface Live { source: AudioBufferSourceNode; gain: GainNode }
interface Awake extends Chain { context: AudioContext; bank: Bank<AudioBuffer>; pour: GainNode; fire: Fire; stroke: Fire }
interface Fire { gain: GainNode; filter: BiquadFilterNode }

const many = (count: number, make: () => Samples): Samples[] => Array.from({ length: count }, make);

const synthesise = (): Bank<Samples> => ({
  small: many(7, () => smash(0)),
  big: many(3, () => smash(1)),
  crack: many(5, crack),
  tick: many(12, tick),
  thud: many(4, thud),
  pour: many(1, pour),
});

function load(context: AudioContext, samples: Bank<Samples>): Bank<AudioBuffer> {
  const wrap = (x: Samples) => {
    const buffer = context.createBuffer(1, x.length, SAMPLE_RATE);
    buffer.copyToChannel(x, 0);
    return buffer;
  };
  const entries = Object.entries(samples).map(([name, set]) => [name, set.map(wrap)]);
  return Object.fromEntries(entries) as Bank<AudioBuffer>;
}

/** The pouring layer runs all the time, silent until its level is raised. */
function startPour(context: AudioContext, buffer: AudioBuffer, into: AudioNode): GainNode {
  const loop = context.createBufferSource();
  const gain = context.createGain();
  loop.buffer = buffer;
  loop.loop = true;
  loop.loopEnd = 2.3;
  gain.gain.value = 0;
  loop.connect(gain);
  gain.connect(into);
  loop.start();
  return gain;
}

/** A breath of fire, for the furnace and for a drawn stroke: filtered noise that runs all the time, silent until its level is raised. */
function startFire(context: AudioContext, noise: AudioBuffer, into: AudioNode): Fire {
  const loop = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  loop.buffer = noise;
  loop.loop = true;
  filter.type = 'bandpass';
  filter.Q.value = .7;
  gain.gain.value = 0;
  loop.connect(filter);
  filter.connect(gain);
  gain.connect(into);
  loop.start();
  return { gain, filter };
}

export class Voices {
  muted = false;
  /** What the player has set, from 0 to 1. */
  private levels = { all: 1, glass: 1, room: 1 };
  private awake: Awake | null = null;
  // made ahead of the first press, which is all the context has to wait for
  private samples = synthesise();
  private live: Live[] = [];
  private tones = 0;
  private last: Partial<Record<BankName, number>> = {};

  wake(): void {
    if (this.awake) {
      if (this.awake.context.state === 'suspended') void this.awake.context.resume();
      return;
    }
    const context = new AudioContext({ latencyHint: 'interactive' });
    const chain = buildChain(context, this.muted);
    const bank = load(context, this.samples);
    this.awake = { ...chain, context, bank, pour: startPour(context, bank.pour[0]!, chain.glass), fire: startFire(context, chain.noise, chain.room), stroke: startFire(context, chain.noise, chain.glass) };
    this.level(this.levels);
  }

  mute(on: boolean): void {
    this.muted = on;
    this.awake?.input.gain.cancelScheduledValues(0);
    this.awake?.input.gain.setTargetAtTime(on ? 0 : this.full, this.awake.context.currentTime, .02);
  }

  private get full(): number { return VOLUME * this.levels.all; }

  level(levels: { all: number; glass: number; room: number }): void {
    this.levels = levels;
    if (!this.awake) return;
    const { context, glass, room } = this.awake;
    glass.gain.setTargetAtTime(levels.glass, context.currentTime, .02);
    room.gain.setTargetAtTime(levels.room, context.currentTime, .02);
    this.mute(this.muted);
  }

  /** Everything drops to a share of its level, and comes back after `seconds`. */
  hush(share: number, seconds: number): void {
    if (!this.awake || this.muted) return;
    const { input, context } = this.awake, now = context.currentTime;
    input.gain.setTargetAtTime(this.full * share, now, .02);
    input.gain.setTargetAtTime(this.full, now + seconds, .05);
  }

  get ready(): boolean { return this.awake !== null; }

  /** Seconds on the audio clock, or 0 before there is one. */
  get now(): number { return this.awake?.context.currentTime ?? 0; }

  fireAt(level: number, frequency: number): void {
    if (!this.awake) return;
    const { context, fire } = this.awake;
    fire.gain.gain.setTargetAtTime(level, context.currentTime, .04);
    fire.filter.frequency.setTargetAtTime(frequency, context.currentTime, .04);
  }

  strokeAt(level: number, frequency: number): void {
    if (!this.awake) return;
    const { context, stroke } = this.awake;
    stroke.gain.gain.setTargetAtTime(level, context.currentTime, level ? .03 : .09);
    stroke.filter.frequency.setTargetAtTime(frequency, context.currentTime, .04);
  }

  /** Stops the audio clock while the page is hidden. */
  pause(on: boolean): void {
    if (this.awake) void (on ? this.awake.context.suspend() : this.awake.context.resume());
  }

  pourAt(level: number): void {
    this.awake?.pour.gain.setTargetAtTime(level, this.awake.context.currentTime, .04);
  }

  /** Plays one of a bank's buffers, never the same one twice running. `at` is seconds from now. */
  play(name: BankName, level: number, rate = 1, pan = 0, at = 0): void {
    if (!this.awake) return;
    const { context, bank, glass } = this.awake;
    const set = bank[name];
    let i = Math.floor(Math.random() * set.length);
    if (set.length > 1 && i === this.last[name]) i = (i + 1) % set.length;
    this.last[name] = i;
    if (this.live.length > 26) this.dropOldest(context.currentTime);
    const source = context.createBufferSource();
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    const voice = { source, gain };
    source.buffer = set[i]!;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    panner.pan.value = pan;
    source.connect(gain);
    gain.connect(panner);
    panner.connect(glass);
    source.start(context.currentTime + at);
    this.live.push(voice);
    source.onended = () => {
      const j = this.live.indexOf(voice);
      if (j >= 0) this.live.splice(j, 1);
    };
  }

  private dropOldest(now: number): void {
    const oldest = this.live.shift()!;
    oldest.gain.gain.setTargetAtTime(0, now, .012);
    oldest.source.stop(now + .06);
  }

  /**
   * An oscillator note that starts `after` seconds from now, swells over `rise` seconds and dies away, sliding to `slide`
   * Hz if given. `length` counts the rise, so keep the rise shorter.
   */
  tone(
    frequency: number, after: number, length: number, level: number,
    pan = 0, type: OscillatorType = 'sine', slide = 0, rise = .003,
  ): void {
    if (!this.awake || this.tones > 44) return;
    const { context, glass } = this.awake;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    const start = context.currentTime + after;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(slide, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + rise);
    gain.gain.exponentialRampToValueAtTime(.0001, start + length);
    panner.pan.value = pan;
    oscillator.connect(gain);
    gain.connect(panner);
    panner.connect(glass);
    this.tones++;
    oscillator.onended = () => this.tones--;
    oscillator.start(start);
    oscillator.stop(start + length + .02);
  }

  /** A stretch of filtered noise that swells over `rise` seconds and dies away. */
  hiss(
    after: number, length: number, level: number, frequency: number, q: number,
    type: BiquadFilterType = 'bandpass', rise = .002,
  ): void {
    if (!this.awake) return;
    const { context, glass, noise } = this.awake;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const start = context.currentTime + after;
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + rise);
    gain.gain.exponentialRampToValueAtTime(.0001, start + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(glass);
    source.start(start, Math.random() * .6);
    source.stop(start + length + .02);
  }

  /** A struck-glass note: the tone and two quieter partials above it. */
  chime(frequency: number, after: number, length: number, level: number): void {
    for (const [multiple, share, lasts] of [[1, 1, 1], [2.32, .32, .55], [4.25, .14, .3]] as const) {
      this.tone(frequency * multiple, after, length * lasts, level * share);
    }
  }
}
