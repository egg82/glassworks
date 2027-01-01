import { GLASS, KIND_NAMES, type Liquid } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass } from '../rules/world.ts';
import { Batch, compile, discard, FULL, into, square, target, use, type GL, type Program, type Target } from './gl.ts';
import { placeOn, type Pose } from './pose.ts';
import { seedOf } from './vessels.ts';
import { LIBRARY } from './shaders/library.ts';
import { AIR_FRAGMENT, LAID_FRAGMENT, LAID_VERTEX, WET_FRAGMENT, WET_NAMES, WET_SIZES, WET_VERTEX } from './shaders/wet.ts';

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
/** An edge can reach this far past its ellipse. */
const WOBBLES = 1.25;
/** How far the shade round what lies there reaches, in play units. */
const SHADE = 3.5;

/** Everything liquid, in glass and out of it. Nothing is made for it until there is some. */
export class Wet {
  private made: { batch: Batch; program: Program } | null = null;
  private air: { to: Target; program: Program; nothing: WebGLVertexArrayObject } | null = null;
  /** The shape of all that lies on the floor and the walls of each liquid, and the corners of what it covers. */
  private laid = new Map<Liquid, { to: Target; box: number[] }>();
  /** The snow in glass, as vertices, until the glass it is seen in has been drawn. */
  private snow: number[][] = [];
  private lays: Program | null = null;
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
    const p = PROFILES[g.kind], [mx, my] = SHAPES[g.kind].middle, k = scale * (at.size ?? 1), foot = liquid.downTo ?? p.foot, deep = (foot - liquid.upTo) * left;
    const top = at.y - ((deep - foot + my) * Math.abs(Math.cos(at.a)) + p.widest * (1.6 * left - 1) * Math.abs(Math.sin(at.a))) * k;
    for (const [i, j] of CORNERS) {
      const x = i * p.widest * 1.7, y = j < 0 ? p.top : p.foot;
      this.batch.add(...placeOn(at, (x - mx) * scale, (y - my) * scale), x, y, 0, KIND_NAMES.indexOf(g.kind), top, at.a, ...liquid.colour, ...(liquid.lumps?.among ?? [0, 0, 0]), liquid.lumps ? 1 + seedOf(g) : 0);
      if (liquid.snow) this.snow.push([...placeOn(at, (x - mx) * scale, (y - my) * scale), x, y, 4, KIND_NAMES.indexOf(g.kind), top, seedOf(g), ...liquid.snow, 0, 0, 0, 0]);
    }
  }

  /** Draws the snow in all that was filled, over the glass. */
  drawSnow(): void {
    for (const row of this.snow) this.batch.add(...row);
    this.snow = [];
    this.flush();
  }

  /** Draws the flakes that were added over `to`. */
  scatter(to: Target): void {
    into(this.gl, to);
    this.flush();
  }

  /** Part of a splash, for `lay` or `splash`. `on` is 1 for the floor, 2 for a wall, 3 for the air, and 5 for a flake of snow of this `colour`, and `size` how far it is from the middle to its edge, the long way. */
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, on: 1 | 2 | 3 | 5, size: number, colour: Rgb = [0, 0, 0]): void {
    const reach = on < 3 ? WOBBLES + SHADE / size : WOBBLES, c = Math.cos(turn) * reach, s = Math.sin(turn) * reach;
    for (const [i, j] of CORNERS) this.batch.add(x + i * rx * c - j * ry * s, y + i * rx * s + j * ry * c, i * reach, j * reach, on, size, 0, turn, ...colour, 0, 0, 0, 0);
  }

  /** Whether what was laid last of a liquid still fits the picture. */
  lies(of: Liquid): boolean {
    const to = this.laid.get(of)?.to;
    return to?.width === this.gl.canvas.width && to.height === this.gl.canvas.height;
  }

  /** Takes what was added as all that lies of a liquid on the floor and the walls, within `box`, until the next time. Where ellipses overlap the deepest counts, so they look like one. */
  lay(of: Liquid, box: number[]): void {
    const { gl } = this, { width, height } = gl.canvas;
    let to = this.laid.get(of)?.to;
    if (!to || !this.lies(of)) {
      if (to) discard(gl, to);
      to = target(gl, width, height, [gl.RG8]);
    }
    this.laid.set(of, { to, box });
    into(gl, to);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendEquation(gl.MAX);
    this.flush();
    gl.blendEquation(gl.FUNC_ADD);
  }

  /** Draws what was laid of a liquid over `to`. */
  drawLaid(to: Target, of: Liquid): void {
    const laid = this.laid.get(of);
    if (!laid) return;
    into(this.gl, to);
    square(this.gl, (this.lays ??= compile(this.gl, LIBRARY, LAID_VERTEX, LAID_FRAGMENT)), { S: laid.to.textures[0]!, uBox: laid.box, uColour: of.colour, uClear: of.clear ?? 0 });
  }

  /** Draws what was added for the air over `to`, all of one liquid. */
  splash(to: Target, of: Liquid): void {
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
    use(gl, air.program, { S: air.to.textures[0]!, uColour: of.colour, uClear: of.clear ?? 0 });
    gl.bindVertexArray(air.nothing);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  /** Draws everything added so far over the target that is bound. */
  flush(): void { this.made?.batch.flush(this.made.program, { F: this.profiles }); }
}
