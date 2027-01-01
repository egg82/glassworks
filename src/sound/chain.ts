/** What every voice runs into: the level, a short room reverb, and a limiter before the speakers. */

export const VOLUME = .8;

export interface Chain {
  /** All sound goes through here. */
  input: GainNode;
  /** What the glass and the tools go through, and what the sound of the room does. */
  glass: GainNode;
  room: GainNode;
  /** Two seconds of white noise. */
  noise: AudioBuffer;
}

function limiter(context: AudioContext): DynamicsCompressorNode {
  const node = context.createDynamicsCompressor();
  node.threshold.value = -14;
  node.ratio.value = 9;
  node.attack.value = .003;
  node.release.value = .14;
  node.knee.value = 8;
  node.connect(context.destination);
  return node;
}

function roomEcho(context: AudioContext): AudioBuffer {
  const echo = context.createBuffer(2, context.sampleRate * 1.7, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const x = echo.getChannelData(channel);
    let low = 0;
    for (let i = 0; i < x.length; i++) {
      low += ((Math.random() * 2 - 1) - low) * .55;
      x[i] = low * (1 - i / x.length) ** 4;
    }
  }
  return echo;
}

function whiteNoise(context: AudioContext): AudioBuffer {
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const x = noise.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  return noise;
}

export function buildChain(context: AudioContext, muted: boolean): Chain {
  const limit = limiter(context);
  const input = context.createGain();
  input.gain.value = muted ? 0 : VOLUME;
  input.connect(limit);
  const reverb = context.createConvolver();
  const wet = context.createGain();
  reverb.buffer = roomEcho(context);
  wet.gain.value = .20;
  input.connect(reverb);
  reverb.connect(wet);
  wet.connect(limit);
  const glass = context.createGain(), room = context.createGain();
  glass.connect(input);
  room.connect(input);
  return { input, glass, room, noise: whiteNoise(context) };
}
