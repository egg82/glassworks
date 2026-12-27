import { GLASS, KIND_NAMES } from '../data/glass.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import type { Glass } from '../rules/world.ts';
import { Batch, compile, type GL, type Program } from './gl.ts';
import { GLASS_FRAGMENT, GLASS_NAMES, GLASS_SIZES, GLASS_VERTEX } from './shaders/glass.ts';
import { LIBRARY } from './shaders/library.ts';
import type { Pose } from './pose.ts';

const SAMPLES = 880;
const MOST_VERTICES = 200000;
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const;
/** How thick each kind's wall and foot are, and how it is cut: 0 smooth, 1 a pressed slab, 5 diamonds. */
const MAKE: Record<(typeof KIND_NAMES)[number], readonly [wall: number, foot: number, cut: number]> = {
  bulb: [2.6, 3, 0], flask: [3.4, 8, 0], wine: [3.6, 12, 0], float: [4, 5, 0], bottle: [4, 9, 0], decanter: [6, 14, 5],
  jar: [7, 15, 0], demijohn: [9, 16, 0], brick: [60, 0, 1],
};

/** Every kind's outline as one row of a picture: radius, radius of the hollow, slope, cut. */
function profiles(gl: GL): WebGLTexture {
  const rows = new Float32Array(SAMPLES * KIND_NAMES.length * 4);
  KIND_NAMES.forEach((kind, j) => {
    const p = PROFILES[kind], [wall, foot, cut] = MAKE[kind];
    for (let i = 0; i < SAMPLES; i++) {
      const y = ((i + 0.5) / SAMPLES) * 220 - 110, r = p.radius(y);
      const rounding = Math.max(0, Math.min(1, (p.foot - foot - y) / 9)), hollow = Math.max(0, r - wall) * Math.sqrt(1 - (1 - rounding) ** 2);
      const slope = r ? (p.radius(Math.min(p.foot, y + 0.4)) - p.radius(Math.max(p.top, y - 0.4))) / 0.8 : 0;
      rows.set([r, hollow, slope, cut], (j * SAMPLES + i) * 4);
    }
  });
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, SAMPLES, KIND_NAMES.length, 0, gl.RGBA, gl.FLOAT, rows);
  for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
  return t;
}

export class Vessels {
  private batch: Batch;
  private program: Program;
  private profiles: WebGLTexture;

  constructor(gl: GL) {
    this.program = compile(gl, LIBRARY, GLASS_VERTEX, GLASS_FRAGMENT, GLASS_NAMES);
    this.batch = new Batch(gl, GLASS_SIZES, MOST_VERTICES);
    this.profiles = profiles(gl);
  }

  whole(g: Glass, at: Pose): void {
    const p = PROFILES[g.kind], r = p.widest + 1, row = KIND_NAMES.indexOf(g.kind);
    for (const [i, j] of CORNERS) {
      const x = i ? r : -r, y = j ? p.foot + 1 : p.top - 1;
      this.batch.add(at.x, at.y, x, y, 0, 0, at.a, GLASS[g.kind].scale, g.hue, row, 0, (g.id * 7.31) % 97, 99, 0);
    }
  }

  /** Draws everything added so far. `behind` is the picture seen through the glass. */
  flush(behind: WebGLTexture): void { this.batch.flush(this.program, { F: this.profiles, S: behind }); }
}
