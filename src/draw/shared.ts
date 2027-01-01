import { AIR, DAYLIGHT, FIRELIGHT, FLAMELIGHT, MOST_FLAMES, THROWN_REACH, type Light } from '../data/light.ts';
import type { GL } from './gl.ts';
import type { View } from './view.ts';

/** A small moving flame: where it is and how bright, with 1 for a full one. */
export interface Flame { x: number; y: number; strength: number }

/** What the room's light is doing this moment. The window never changes, so it isn't here. */
export interface Glow {
  seconds: number;
  furnace: number;
  /** 1 when the furnace's light reaches right across the room. */
  thrown?: number;
  flames: Flame[];
}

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
    const n = this.numbers;
    const light = (row: number, l: Light, share: number) => {
      n.set([...l.at, l.strength * share], row * 4);
      n.set([...l.tint, l.reach], row * 4 + 4);
    };
    n.fill(0);
    n.set([2 * view.scale / view.width, -2 * view.scale / view.height, 2 * view.x / view.width - 1, 1 - 2 * view.y / view.height]);
    n.set([view.width, view.height, view.scale, glow.seconds % 1000], 4);
    light(2, DAYLIGHT, 1);
    light(4, { ...FIRELIGHT, reach: FIRELIGHT.reach + (THROWN_REACH - FIRELIGHT.reach) * (glow.thrown ?? 0) }, glow.furnace);
    n.set([...FLAMELIGHT.tint, FLAMELIGHT.reach], 24);
    n.set(AIR, 28);
    glow.flames.filter(f => f.strength > 0).slice(0, MOST_FLAMES).forEach((f, i) => n.set([f.x, f.y, FLAMELIGHT.z, f.strength * FLAMELIGHT.strength], 32 + i * 4));
    this.gl.bindBuffer(this.gl.UNIFORM_BUFFER, this.buffer);
    this.gl.bufferSubData(this.gl.UNIFORM_BUFFER, 0, n);
  }
}
