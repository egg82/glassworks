import { MOST_PIXELS, ROOM_SCALE } from '../data/light.ts';
import { BRICKS, type Wall } from '../data/walls.ts';
import { compile, discard, FULL, into, pass, target, type GL, type Program, type Target } from './gl.ts';
import type { Lie } from './flat/lie.ts';
import { Slabs, type Slab } from './flat/slabs.ts';
import { Pile } from './pile.ts';
import { Props } from './props.ts';
import type { Bent } from './pull.ts';
import { BLUR, COPY, GRADE, PULLED } from './shaders/finish.ts';
import { LIBRARY } from './shaders/library.ts';
import { LIGHT, PAINT } from './shaders/room.ts';
import { Shared, type Glow } from './shared.ts';
import type { Shards } from './shards.ts';
import type { Spills } from './spills.ts';
import { Vessels } from './vessels.ts';
import { viewFor, type View } from './view.ts';
import { Wet } from './wet.ts';

const NO_WAVES = new Array<number>(16).fill(0);

interface Targets { painted: Target; room: Target; main: Target; near: [Target, Target]; wide: [Target, Target] }

/** The picture: the painted room lit afresh every frame, with props and glass over it. */
export class Stage {
  view: View = viewFor(1, 1);
  /** How the room is fitted to the window. A bench can look closer. */
  fit: (width: number, height: number) => View = viewFor;
  readonly props: Props;
  readonly vessels: Vessels;
  readonly pile: Pile;
  readonly wet: Wet;
  readonly slabs: Slabs;
  private gl: GL;
  private shared: Shared;
  private programs: Record<'paint' | 'light' | 'blur' | 'copy' | 'grade', Program>;
  /** Made when something is first pulled. */
  private pulled: Program | null = null;
  private targets: Targets | null = null;
  private wall: Wall = BRICKS;
  private glow: Glow = { seconds: 0, furnace: 0, flames: [] };

  constructor(gl: GL) {
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This needs WebGL 2 with float textures.');
    gl.getExtension('OES_texture_float_linear');
    this.gl = gl;
    const full = (fragment: string) => compile(gl, LIBRARY, FULL, fragment);
    this.programs = { paint: full(PAINT), light: full(LIGHT), blur: full(BLUR), copy: full(COPY), grade: full(GRADE) };
    this.shared = new Shared(gl);
    this.props = new Props(gl);
    this.vessels = new Vessels(gl);
    this.pile = new Pile(gl);
    this.wet = new Wet(gl, this.vessels.profiles);
    this.slabs = new Slabs(gl);
  }

  /** Fits the picture to a window, given in page pixels, and paints the room again for it. */
  resize(width: number, height: number, density: number): void {
    const { gl } = this, k = Math.min(density, 2, MOST_PIXELS / Math.max(width, height));
    const w = (gl.canvas.width = Math.round(width * k)), h = (gl.canvas.height = Math.round(height * k));
    this.view = this.fit(w, h);
    if (this.targets) for (const t of Object.values(this.targets).flat() as Target[]) discard(gl, t);
    const light = [gl.R11F_G11F_B10F];
    this.targets = {
      painted: target(gl, w * ROOM_SCALE, h * ROOM_SCALE, [gl.RGBA8, gl.RGBA8]),
      room: target(gl, w * ROOM_SCALE, h * ROOM_SCALE, light, true),
      main: target(gl, w, h, light),
      near: [target(gl, w / 4, h / 4, light), target(gl, w / 4, h / 4, light)],
      wide: [target(gl, w / 16, h / 16, light), target(gl, w / 16, h / 16, light)],
    };
    this.paint();
  }

  /** Paints the room, with walls of this from now on, or one of several strips of it, from the foot up. */
  paint(wall = this.wall, strip = 0, of = 1): void {
    const { gl, targets } = this;
    this.wall = wall;
    if (!targets) return;
    const { painted } = targets, at = (k: number) => Math.round((painted.height * k) / of);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, at(strip), painted.width, at(strip + 1) - at(strip));
    pass(gl, this.programs.paint, painted, { R: this.span(), stuff: wall.stuff });
    gl.disable(gl.SCISSOR_TEST);
  }

  /** What the picture covers, in play units: its size, then its top left corner. */
  private span(): number[] {
    const { scale, x, y, width, height } = this.view;
    return [width / scale, height / scale, -x / scale, -y / scale];
  }

  /** Lights the room. `far` adds what the glass should see behind it, `spilt` is what lies under the pile, and `inside` what is seen only through glass. */
  begin(glow: Glow, far: () => void, spilt?: (to: Target) => void, inside?: () => void): void {
    const { gl, targets: t, programs: p } = this;
    if (!t) throw new Error('resize the stage before drawing');
    this.glow = glow;
    this.shared.send(this.view, glow);
    pass(gl, p.light, t.room, { A: t.painted.textures[0]!, B: t.painted.textures[1]!, R: this.span(), dulls: [this.wall.dulls, this.wall.above] });
    far();
    into(gl, t.room);
    this.props.flush();
    pass(gl, p.copy, t.main, { s: t.room.textures[0]! });
    const lies = (to: Target) => {
      spilt?.(to);
      this.pile.draw(glow.seconds);
    };
    lies(t.main);
    into(gl, t.room); // glass that stands in the pile shows it behind
    lies(t.room);
    inside?.();
    this.wet.flush();
    this.props.flush();
    gl.bindTexture(gl.TEXTURE_2D, t.room.textures[0]!);
    gl.generateMipmap(gl.TEXTURE_2D);
    into(gl, t.main);
  }

  /** Draws everything that follows this far up from its place, in play units, until it is called again. */
  raise(by: number): void { this.shared.send({ ...this.view, y: this.view.y - by * this.view.scale }, this.glow); }

  /** Lays the shards that have come to rest in the pile. */
  settle(shards: Shards): void {
    this.pile.lay(shards.take(), shards.bed, this.vessels.profiles);
    into(this.gl, this.targets!.main);
  }

  /** Puts everything added since the last call onto the picture, props first and then glass. */
  layer(): void {
    this.props.flush();
    this.vessels.flush(this.targets!.room.textures[0]!);
  }

  /** Draws a piece of flat glass at once, over all that is on the picture so far. */
  slab(s: Slab, at: Lie, now: number, hue: number): void { this.slabs.draw(s, at, now, hue, this.targets!.room.textures[0]!); }

  /** What flies out of broken glass that had a liquid in it. */
  splash(spills: Spills): void {
    spills.drawDrops(this.wet, this.targets!.main);
  }

  /** Puts the picture on the screen. `jolt` moves it and ripples it, in play units, and `bent` draws it into a hole. */
  finish(jolt: { zoom: number; shake: [number, number]; waves?: number[] } = { zoom: 1, shake: [0, 0] }, bent: Bent | null = null): void {
    const { gl, programs: p } = this, t = this.targets!, picture = t.main.textures[0]!, { scale: u, width, height } = this.view;
    const blur = (from: Target, [a, b]: [Target, Target], cut: number) => {
      pass(gl, p.blur, a, { s: from.textures[0]!, d: [1 / a.width, 0], cut });
      pass(gl, p.blur, b, { s: a.textures[0]!, d: [0, 1 / b.height], cut: 0 });
    };
    blur(t.main, t.near, 0.8);
    blur(t.near[1], t.wide, 0);
    const last = bent ? (this.pulled ??= compile(gl, LIBRARY, FULL, PULLED)) : p.grade;
    pass(gl, last, null, { ...bent, s: picture, near: t.near[1].textures[0]!, wide: t.wide[1].textures[0]!, zoom: jolt.zoom, shake: [jolt.shake[0] * u / width, jolt.shake[1] * u / height], wave: jolt.waves ?? NO_WAVES });
  }
}
