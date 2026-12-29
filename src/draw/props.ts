import { FURNACE, WINDOW, type Rgb } from '../data/light.ts';
import { Batch, compile, type GL, type Program } from './gl.ts';
import { LIBRARY } from './shaders/library.ts';
import { KIND, PROP_FRAGMENT, PROP_NAMES, PROP_SIZES, PROP_VERTEX } from './shaders/props.ts';
import { onSide } from './shaders/sides.ts';

export const COLOUR = {
  rope: [0.4, 0.3, 0.19], iron: [0.13, 0.12, 0.12], brass: [0.42, 0.28, 0.1], wood: [0.36, 0.2, 0.1], char: [0.045, 0.035, 0.03],
  flame: [1, 0.5, 0.14],
} as const satisfies Record<string, Rgb>;

/** The fine wire that snowflakes hang on, and half its thickness. */
const WIRE: Rgb = [0.3, 0.32, 0.34], WIRE_HALF = 0.9;

const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
const STRIP = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as const;
/** How many lengths a spike is drawn in, and half the width of its point. */
const SPIKE_RINGS = 6, SPIKE_TIP = 0.7;
const MOST_VERTICES = 60000;
/** How far past the tip of its arms a flake's light may reach, in arm lengths. */
const FLAKE_ROOM = 1.3;
/** A link of chain: from one link to the next, from its middle to its end, to its side, and how thick its iron is. */
const LINK = { pitch: 15, half: 10, wide: 6, thick: 2.2 } as const;
const OVAL = [[-LINK.half, 0], [-LINK.half * 0.6, LINK.wide], [LINK.half * 0.6, LINK.wide], [LINK.half, 0], [LINK.half * 0.6, -LINK.wide], [-LINK.half * 0.6, -LINK.wide]] as const;

/** Solid things that aren't glass, and light that is seen for itself. They are drawn in the order they are added. */
export class Props {
  private batch: Batch;
  private program: Program;

  constructor(gl: GL) {
    this.program = compile(gl, LIBRARY, PROP_VERTEX, PROP_FRAGMENT, PROP_NAMES);
    this.batch = new Batch(gl, PROP_SIZES, MOST_VERTICES);
  }

  private square(x: number, y: number, rx: number, ry: number, c: Rgb, alpha: number, kind: number, k1 = 0, k2 = 0, turn = 0, lx = 1, ly = 1): void {
    const co = Math.cos(turn), si = Math.sin(turn);
    for (const [i, j] of SQUARE) {
      this.batch.add(x + i * rx * co - j * ry * si, y + i * rx * si + j * ry * co, i * lx, j * ly, ...c, alpha, kind, k1, k2);
    }
  }

  /** A round bar from one place to another, `r` thick on each side. */
  bar(x0: number, y0: number, x1: number, y1: number, r: number, c: Rgb, kind: 'bar' | 'rope' | 'wood' = 'bar', cover = 1): void {
    this.strip(x0, y0, x1, y1, r, c, cover, KIND[kind]);
  }

  /** A length of fine wire. */
  wire(x0: number, y0: number, x1: number, y1: number): void { this.bar(x0, y0, x1, y1, WIRE_HALF, WIRE); }

  /** A round spike standing on a place, `r` thick on each side at its foot. It is short bars, each narrower than the one below. */
  spike(x: number, foot: number, tall: number, r: number, c: Rgb): void {
    const at = (k: number) => [foot - (tall * k) / SPIKE_RINGS, r * (1 - k / SPIKE_RINGS) + SPIKE_TIP] as const;
    for (let k = 0; k < SPIKE_RINGS; k++) this.strip(x, at(k)[0], x, at(k + 1)[0], at(k)[1], c, 1, KIND.bar, at(k + 1)[1]);
  }

  /** A line of light, soft at its sides. */
  streak(x0: number, y0: number, x1: number, y1: number, r: number, c: Rgb, strength: number): void {
    this.strip(x0, y0, x1, y1, r, c, strength, KIND.streak);
  }

  private strip(x0: number, y0: number, x1: number, y1: number, r: number, c: Rgb, alpha: number, kind: number, end = r): void {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, turn = Math.atan2(ny, nx), wide = 1 + 1 / r;
    for (const [i, j] of STRIP) {
      const reach = (j ? end : r) * i * wide;
      this.batch.add(x0 + (x1 - x0) * j + nx * reach, y0 + (y1 - y0) * j + ny * reach, i * wide, j * l, ...c, alpha, kind, turn, r);
    }
  }

  rope(path: readonly (readonly [number, number])[], r: number, c: Rgb = COLOUR.rope): void {
    for (let i = 1; i < path.length; i++) this.bar(...path[i - 1]!, ...path[i]!, r, c, 'rope');
  }

  /** Iron links along a straight run, one seen flat and the next edge on. */
  chain(path: readonly (readonly [number, number])[]): void {
    for (let i = 1; i < path.length; i++) {
      const [x0, y0] = path[i - 1]!, [x1, y1] = path[i]!, long = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(long / LINK.pitch));
      const ux = (x1 - x0) / long, uy = (y1 - y0) / long;
      for (let k = 0; k < n; k++) {
        const mid = ((k + 0.5) * long) / n, at = (along: number, off: number): [number, number] => [x0 + ux * (mid + along) - uy * off, y0 + uy * (mid + along) + ux * off];
        if (k % 2) this.bar(...at(-LINK.half, 0), ...at(LINK.half, 0), LINK.thick * 1.3, COLOUR.iron);
        else OVAL.forEach(([a, b], j) => { const [c, d] = OVAL[(j + 1) % OVAL.length]!; this.bar(...at(a, b), ...at(c, d), LINK.thick, COLOUR.iron); });
      }
    }
  }

  /** `dished` is 1 for a wheel or a ring, with a dark hole in the middle. */
  disc(x: number, y: number, r: number, c: Rgb, dished = 0): void { this.square(x, y, r, r, c, 1, KIND.disc, dished); }
  /** A polished ball. */
  ball(x: number, y: number, r: number, c: Rgb): void { this.square(x, y, r, r, c, 1, KIND.ball, r); }
  glow(x: number, y: number, r: number, c: Rgb, strength: number): void { this.square(x, y, r, r, c, strength, KIND.glow); }
  smoke(x: number, y: number, r: number, c: Rgb, thick: number): void { this.square(x, y, r, r, c, thick, KIND.smoke); }
  /** A flame `size` tall whose foot is at the given place. */
  flame(x: number, y: number, size: number, seed: number, strength = 1): void {
    this.square(x, y - size, size * 0.5, size, [1, 1, 1], strength, KIND.flame, seed);
  }
  /** A hot coal, `r` from its middle to its edge, with a little dark round it so it shows over bright glass. `hot` is 0 for one going out. */
  ember(x: number, y: number, r: number, hot: number): void { this.square(x, y, r * 2, r * 2, [1, 1, 1], 1, KIND.ember, hot); }
  bead(x: number, y: number, r: number, c: Rgb, strength: number, turn: number): void {
    this.square(x, y, r, r, c, strength, KIND.bead, 0, 0, turn);
  }
  head(x: number, y: number, halfWidth: number, halfHeight: number, turn: number, size = 1): void {
    const w = halfWidth + 2, h = halfHeight + 2;
    this.square(x, y, w * size, h * size, [halfWidth, halfHeight, turn], 1, KIND.head, 0, 0, turn, w, h);
  }
  /** A snowflake with arms `r` long, turned `turn` on the wall and showing `wide` of its width. `glint` and `lit` are how much light it adds to what it catches. */
  flake(x: number, y: number, r: number, turn: number, wide: number, shape: number, glint: number, lit: number): void {
    const room = r * FLAKE_ROOM;
    this.square(x, y, room * wide, room, [shape, glint, lit], r, KIND.flake, turn, wide, turn, FLAKE_ROOM, FLAKE_ROOM);
  }
  sky(): void { this.opening(-1, WINDOW.far, WINDOW.top, WINDOW.bottom, WINDOW.halfWidth, KIND.sky, 0); }
  /** The furnace mouth, with the fire `burning` high. */
  /** The door hangs in front of it, and is `open` this far. Both go in one number, as the shader has no room for another. */
  fire(burning: number, open = 1): void { this.opening(1, FURNACE.far, FURNACE.foot - FURNACE.height, FURNACE.foot, FURNACE.halfWidth, KIND.fire, Math.min(7.9, burning) + 8 * Math.round(1000 * (1 - open))); }

  /** An arch in a side wall. The square only has to cover it: the shader finds where on the wall it is. */
  private opening(out: -1 | 1, far: number, top: number, bottom: number, half: number, kind: number, burning: number): void {
    const [near, high] = onSide(out, far + half, top), [back, low] = onSide(out, far - half, bottom), y0 = Math.min(high, onSide(out, far - half, top)[1]), y1 = Math.max(low, onSide(out, far + half, bottom)[1]);
    this.square((near + back) / 2, (y0 + y1) / 2, Math.abs(near - back) / 2, (y1 - y0) / 2, [far, (top + bottom) / 2, half], (bottom - top) / 2, kind, (bottom - top) / 2 / half, burning);
  }

  /** Draws everything added so far over the current target. */
  flush(): void { this.batch.flush(this.program, {}); }
}
