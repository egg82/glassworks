import { GLASS, KIND_NAMES } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass } from '../rules/world.ts';
import { Batch, compile, discard, FULL, into, target, use, type GL, type Program, type Target } from './gl.ts';
import { placeOn, type Pose } from './pose.ts';
import { LIBRARY } from './shaders/library.ts';
import { AIR_FRAGMENT, WET_FRAGMENT, WET_NAMES, WET_SIZES, WET_VERTEX } from './shaders/wet.ts';

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
/** An edge can reach this far past its ellipse. */
const WOBBLES = 1.25;

/** Everything liquid, in glass and out of it. Nothing is made for it until there is some. */
export class Wet {
  private made: { batch: Batch; program: Program } | null = null;
  private air: { to: Target; program: Program; nothing: WebGLVertexArrayObject } | null = null;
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
      const x = i * p.widest * 1.7, y = j < 0 ? p.top : p.foot;
      this.batch.add(...placeOn(at, (x - mx) * scale, (y - my) * scale), x, y, 0, KIND_NAMES.indexOf(g.kind), top, at.a, ...liquid.colour);
    }
  }

  /**
   * Part of a splash: `on` is 1 for the floor, 2 for a wall and 3 for the air. What is added first is seen round the edge of what comes after,
   * so that ellipses which overlap look like one: all the edges go in with `layer` 0, and then the same ones a little smaller with 1.
   */
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, on: 1 | 2 | 3, layer: number, z: number, colour: Rgb): void {
    const c = Math.cos(turn) * WOBBLES, s = Math.sin(turn) * WOBBLES;
    for (const [i, j] of CORNERS) this.batch.add(x + i * rx * c - j * ry * s, y + i * rx * s + j * ry * c, i * WOBBLES, j * WOBBLES, on, layer, z, turn, ...colour);
  }

  /** Draws what was added for the air over `to`, all in one `colour`. */
  splash(to: Target, colour: Rgb): void {
    const { gl } = this, w = Math.round(to.width / 2), h = Math.round(to.height / 2), air = (this.air ??= { to: target(gl, w, h, [gl.R16F]), program: compile(gl, LIBRARY, FULL, AIR_FRAGMENT), nothing: gl.createVertexArray() });
    if (air.to.width !== w || air.to.height !== h) {
      discard(gl, air.to);
      air.to = target(gl, w, h, [gl.R16F]);
    }
    into(gl, air.to);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.flush();
    into(gl, to);
    use(gl, air.program, { S: air.to.textures[0]!, uColour: colour });
    gl.bindVertexArray(air.nothing);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  /** Draws everything added so far over the target that is bound. */
  flush(): void { this.made?.batch.flush(this.made.program, { F: this.profiles }); }
}
