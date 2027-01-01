import { GLASS, KIND_NAMES } from '../data/glass.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass } from '../rules/world.ts';
import { Batch, compile, type GL, type Program } from './gl.ts';
import { placeOn, type Pose } from './pose.ts';
import { LIBRARY } from './shaders/library.ts';
import { WET_FRAGMENT, WET_NAMES, WET_SIZES, WET_VERTEX } from './shaders/wet.ts';

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;

/** Everything liquid, in glass and out of it. Nothing is made for it until there is some. */
export class Wet {
  private made: { batch: Batch; program: Program } | null = null;
  private gl: GL;
  private profiles: WebGLTexture;

  constructor(gl: GL, profiles: WebGLTexture) { this.gl = gl; this.profiles = profiles; }

  private get batch(): Batch {
    return (this.made ??= { batch: new Batch(this.gl, WET_SIZES, 12000), program: compile(this.gl, LIBRARY, WET_VERTEX, WET_FRAGMENT, WET_NAMES) }).batch;
  }

  /** What stands in a piece of glass. `left` is how much of it hasn't leaked. Its top stays level, whichever way the glass turns. */
  fill(g: Glass, at: Pose, left: number): void {
    const { liquid, scale } = GLASS[g.kind];
    if (!liquid || left <= 0) return;
    const p = PROFILES[g.kind], [mx, my] = SHAPES[g.kind].middle, k = scale * (at.size ?? 1), deep = (p.foot - liquid.upTo) * left;
    const top = at.y - ((deep - p.foot + my) * Math.abs(Math.cos(at.a)) + p.widest * (1.6 * left - 1) * Math.abs(Math.sin(at.a))) * k;
    for (const [i, j] of CORNERS) {
      const x = i * p.widest, y = j < 0 ? p.top : p.foot;
      this.batch.add(...placeOn(at, (x - mx) * scale, (y - my) * scale), x, y, 0, KIND_NAMES.indexOf(g.kind), top, at.a, ...liquid.colour);
    }
  }

  /** Draws everything added so far over the target that is bound. */
  flush(): void { this.made?.batch.flush(this.made.program, { F: this.profiles }); }
}
