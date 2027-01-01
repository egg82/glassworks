import { AIR, DAYLIGHT, FIRELIGHT, FLAMELIGHT, MOST_FLAMES, THROWN_REACH, type Light, type Rgb } from '../data/light.ts';
import { DAY_AIR, SUNLIGHT } from '../data/story.ts';
import type { GL } from './gl.ts';
import type { View } from './view.ts';

/** A small moving flame: where it is and how bright, with 1 for a full one. */
export interface Flame { x: number; y: number; strength: number }

/** What the room's light is doing this moment. */
export interface Glow {
  seconds: number;
  furnace: number;
  /** 1 when the furnace's light reaches right across the room. */
  thrown?: number;
  flames: Flame[];
  /** 1 by full daylight. It is evening in the game, and 0. */
  day?: number;
  /** The share of their light that all lamps give, down to 0 where nothing of the room can be seen. */
  lamps?: number;
}

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const VEC4S = 8 + MOST_FLAMES;

/** Holds the one block of numbers that every program lights itself by. */
export class Shared {
  private numbers = new Float32Array(VEC4S * 4);
  private buffer: WebGLBuffer;
  private gl: GL;

  constructor(gl: GL) {
    this.gl = gl;
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer);
    gl.bufferData(gl.UNIFORM_BUFFER, this.numbers.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.buffer);
  }

  send(view: View, glow: Glow): void {
    const n = this.numbers, { day = 0, lamps = 1 } = glow;
    const light = (row: number, l: Light, share: number) => {
      n.set([...l.at, l.strength * share * lamps], row * 4);
      n.set([...l.tint, l.reach], row * 4 + 4);
    };
    n.fill(0);
    n.set([2 * view.scale / view.width, -2 * view.scale / view.height, 2 * view.x / view.width - 1, 1 - 2 * view.y / view.height]);
    n.set([view.width, view.height, view.scale, glow.seconds % 1000], 4);
    light(2, { ...DAYLIGHT, tint: mix(DAYLIGHT.tint, SUNLIGHT.tint, day), strength: DAYLIGHT.strength + (SUNLIGHT.strength - DAYLIGHT.strength) * day }, 1);
    light(4, { ...FIRELIGHT, reach: FIRELIGHT.reach + (THROWN_REACH - FIRELIGHT.reach) * (glow.thrown ?? 0) }, glow.furnace);
    n.set([...FLAMELIGHT.tint, FLAMELIGHT.reach], 24);
    n.set(mix(AIR, DAY_AIR, day).map(c => c * lamps), 28);
    glow.flames.filter(f => f.strength > 0).slice(0, MOST_FLAMES).forEach((f, i) => n.set([f.x, f.y, FLAMELIGHT.z, f.strength * FLAMELIGHT.strength * lamps], 32 + i * 4));
    this.gl.bindBuffer(this.gl.UNIFORM_BUFFER, this.buffer);
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, n);
  }
}
