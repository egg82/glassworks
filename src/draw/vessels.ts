import { COLOUR_INSIDE } from '../data/colours.ts';
import { GLASS, KIND_NAMES } from '../data/glass.ts';
import { STEPS_PER_SECOND } from '../data/motion.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass, Joint } from '../rules/world.ts';
import { CHUNKS } from './chunks.ts';
import { Batch, compile, type GL, type Program } from './gl.ts';
import {
  CRACK_FRAGMENT, CRACK_NAMES, CRACK_SIZES, CRACK_VERTEX, GLASS_FRAGMENT, GLASS_NAMES, GLASS_SIZES, GLASS_VERTEX, SHARD_FRAGMENT,
  SHARD_VERTEX, SOLID_NAMES, SOLID_SIZES,
} from './shaders/glass.ts';
import { LIBRARY } from './shaders/library.ts';
import { CUT } from './shaders/stuff.ts';
import type { Cracks } from '../rules/breaking/sheet.ts';
import { placeOn, type Pose } from './pose.ts';
import { faded, type Look, type Shard } from './shards.ts';
import { solid } from './solid.ts';

const SAMPLES = 880;
const MOST_VERTICES = 120000;
const SHARD_WIDTH = SOLID_SIZES.reduce((a, b) => a + b);
/** How wide the widest crack is, with the break that shows beside it, in play units. */
const CRACK_WIDTH = 4.4;
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const;
const BELLY = [6, 13, 0] as const;
/** A soda bottle has no ribs on its neck and round its shoulder, where its name would be. */
const PLAIN = [[-65.5, -36, CUT.smooth], [-10, 12, CUT.smooth]] as const;
const LAVA_METAL = [[-89, -65, CUT.metal], [25, 87, CUT.metal]] as const;
/** How thick each kind's wall and foot are, and how it is cut (see CUT), but for the heights in `save`. A foot below 0 is open. */
const MAKE: Record<(typeof KIND_NAMES)[number], readonly [wall: number, foot: number, cut: number, save?: readonly (readonly [from: number, to: number, cut: number])[]]> = {
  bulb: [2.6, 3, 0], flask: [3.4, 8, 0], wine: [3.6, 12, 0], float: [4, 5, 0], bottle: [4, 9, 0], decanter: [6, 14, 5],
  jar: [7, 15, 0], demijohn: [9, 16, 0], brick: [60, 0, 1], brickTop: [60, 0, 1], brickFoot: [60, 0, 1], paperweight: [60, 0, 5],
  chimney: [3, -20, 0], chimneyRing: [3, -20, 0], chimneyBody: [3, -20, 0], retort: [4, 8, 0], spout: [3, -20, 0], vials: [2.6, 4, 0],
  oilLamp: [4, 10, 0], lampChimney: [3, -20, 0], lampFoot: [4, 10, 0],
  lantern: [5, 10, 0], lanternGrip: [60, 0, 0], lanternLeft: [60, 0, 0], lanternRight: [60, 0, 0],
  coil: [9, 0, 0], coilFourth: [9, 0, 0], coilThird: [9, 0, 0], coilSecond: [9, 0, 0], coilTop: [9, 0, 0],
  rung: [60, 0, 0],
  tube: [3, -20, 0], tubeSecond: [3, -20, 0], tubeThird: [3, -20, 0], tubeLast: [3, -20, 0],
  hourglass: [4, 8, 0], hourglassTop: [4, 0, 0], hourglassFoot: [4, 8, 0],
  nest: [3, 6, 0], nestSecond: [3, 5, 0], nestLast: [2.6, 4, 0],
  bottleNeck: [4, -20, 0], bottleBody: [4, 9, 0], milk: [4, 9, 0], milkBody: [4, 9, 0], stopper: [60, 0, 5], decanterBody: [6, 14, 5],
  sodaBottle: [3.4, 9, CUT.ribs, [[-77, -65.5, CUT.tin], ...PLAIN]], sodaOpen: [3.4, 9, CUT.ribs, PLAIN], sodaCap: [60, 0, CUT.capFace],
  lavaLamp: [3, 61, 0, LAVA_METAL], lavaBody: [3, 3, 0, LAVA_METAL], lavaFoot: [60, 0, CUT.metal],
  snowGlobe: [3, 39, 0, [[28, 67, CUT.wood]]], globeBody: [3, 1, 0], globeFoot: [60, 0, CUT.wood], tinyHouse: [60, 0, CUT.house],
  sheet: [60, 0, 1], belly: BELLY, crown: BELLY, brow: BELLY, hip: BELLY, keel: BELLY, cheek: BELLY, neck: [3, 0, 0], beak: [3, 0, 0], arm: [3, 4, 0], ring: [9, 0, 0], flake: [60, 0, 0],
  anvil: [90, 0, CUT.iron], chinaPlate: [60, 0, CUT.plate], chinaCup: [3, 5, CUT.china], coupe: [2.4, 3, 0], cone: [3, 5, 0], smallCone: [3, 5, 0], roundFlask: [3, 5, 0],
  crate: [60, 0, 0],
  fizz: [4, 9, 0, [[-79, -60, CUT.wood]]], fizzOpen: [4, 9, 0],
  crystalBulb: [6, 10, 5], crystalFlask: [6, 14, 5], crystalWine: [6, 16, 5], crystalFloat: [6, 10, 5], crystalBottle: [6, 14, 5],
};

/** Every kind's outline as one row of a picture: radius, radius of the hollow, slope, cut. */
function profiles(gl: GL): WebGLTexture {
  const rows = new Float32Array(SAMPLES * KIND_NAMES.length * 4);
  KIND_NAMES.forEach((kind, j) => {
    const p = PROFILES[kind], [wall, foot, all, save = []] = MAKE[kind], [from, to] = BREAKS[kind];
    for (let i = 0; i < SAMPLES; i++) {
      const y = ((i + 0.5) / SAMPLES) * 220 - 110, r = p.radius(Math.max(from, Math.min(to, y))); // the shader cuts a break
      const rounding = Math.max(0, Math.min(1, (p.foot - foot - y) / 9)), hollow = Math.max(0, r - wall) * Math.sqrt(1 - (1 - rounding) ** 2);
      const slope = r ? (p.radius(Math.min(p.foot, y + 0.4)) - p.radius(Math.max(p.top, y - 0.4))) / 0.8 : 0;
      const cut = save.find(([a, b]) => y >= a && y < b)?.[2] ?? all;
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

/** Seconds in which a shard stops looking like part of the vessel. */
const LOOSE_AFTER = 0.12;
/** How far joined lengths overlap, in the profile's units: a seam that only just meets can leave a pixel to neither. */
const LAP = 0.05;

/** Between which heights of its profile a piece is left: broken off there, or as far as it goes. */
type Ends = readonly [top: number, foot: number];
const GOES_ON = 1000;
const BREAKS = Object.fromEntries(KIND_NAMES.map(k => {
  const { keeps, profile } = GLASS[k];
  return [k, !keeps ? [-GOES_ON, GOES_ON] : [keeps[0] > profile[0]![0] ? keeps[0] : -GOES_ON, keeps[1] < profile.at(-1)![0] ? keeps[1] : GOES_ON]];
})) as unknown as Record<(typeof KIND_NAMES)[number], Ends>;

/** Where a piece is broken off now. Glass that snaps isn't yet, where it is still joined. */
export function endsOf(g: Glass, joints: readonly Joint[]): Ends {
  let [top, foot] = BREAKS[g.kind];
  if (GLASS[g.kind].snaps) for (const { a, b } of joints) for (const e of [a, b]) if (e.on === g) {
    if (e.y < 0) top = -GOES_ON;
    else foot = GOES_ON;
  }
  return [top, foot];
}

/** Glass that snaps looks like one piece, so all of it has the same flaws. */
export const seedOf = (g: Look) => (((GLASS[g.kind].snaps && g.piece) || g.id) * 7.31) % 97;

/** Everything made of glass: whole pieces, the cracks in them, and shards. */
export class Vessels {
  private bodies: Batch;
  private cracks: Batch;
  private shards: Batch;
  private programs: { body: Program; crack: Program; shard: Program };
  /** Each shard's vertices, worked out when it is first drawn. */
  private made = new WeakMap<Shard, Float32Array>();
  readonly profiles: WebGLTexture;

  constructor(gl: GL) {
    this.programs = {
      body: compile(gl, LIBRARY, GLASS_VERTEX, GLASS_FRAGMENT, GLASS_NAMES),
      crack: compile(gl, LIBRARY, CRACK_VERTEX, CRACK_FRAGMENT, CRACK_NAMES),
      shard: compile(gl, LIBRARY, SHARD_VERTEX, SHARD_FRAGMENT, SOLID_NAMES),
    };
    this.bodies = new Batch(gl, GLASS_SIZES, 2000);
    this.cracks = new Batch(gl, CRACK_SIZES, MOST_VERTICES);
    this.shards = new Batch(gl, SOLID_SIZES, MOST_VERTICES);
    this.profiles = profiles(gl);
  }

  /** `ends` is where it is broken off. `warm` is 1 as a bolt passes it, and fades to 0, or 2 while it glows by itself. `lit` is how brightly it is lit up from inside, and `behind` how many walls of glass it stands behind. */
  whole(g: Glass, at: Pose, ends = BREAKS[g.kind], warm = 0, lit = 0, behind = 0): void {
    if (GLASS[g.kind].cut) return this.chunk(g, at);
    const p = PROFILES[g.kind], r = p.widest + 1, row = KIND_NAMES.indexOf(g.kind), { middle } = SHAPES[g.kind];
    // where it is still joined it runs a hair into the next piece, so that nothing shows between them
    const [top, foot] = BREAKS[g.kind], from = ends[0] === top ? p.top - 1 : p.top - LAP, to = ends[1] === foot ? p.foot + 1 : p.foot + LAP;
    for (const [i, j] of CORNERS) {
      const x = i ? r : -r, y = (j ? to : from) - middle[1];
      this.bodies.add(at.x, at.y, x, y, ...middle, at.a, GLASS[g.kind].scale * (at.size ?? 1), lit, behind, g.hue, row, warm, seedOf(g), ...ends);
    }
    const { holds, scale } = GLASS[g.kind];
    if (!holds) return;
    const [x, y] = placeOn(at, 0, holds.at * scale);
    this.whole({ ...g, kind: holds.kind, hue: COLOUR_INSIDE[g.hue]! }, { ...at, x, y }, undefined, warm, lit, behind + 1);
  }

  /** A part cut from something bigger, drawn as a thick piece of its wall. */
  private chunk(g: Glass, at: Pose): void {
    const scale = GLASS[g.kind].scale * (at.size ?? 1), { middle } = SHAPES[g.kind];
    for (const [[x, y], inside] of CHUNKS[g.kind]!) {
      this.shards.add(at.x, at.y, x, y, ...middle, at.a, scale, 0, 0, g.hue, KIND_NAMES.indexOf(g.kind), 1, seedOf(g), inside, 0, 0, 0, 0, 0, 0, 1, 0);
    }
  }

  /** The cracks in a piece, as far as they have run by now. `steps` counts from when the room was hung. */
  cracked(g: Glass, at: Pose, sheet: Cracks, steps: number, ends = BREAKS[g.kind]): void {
    const scale = GLASS[g.kind].scale * (at.size ?? 1), row = KIND_NAMES.indexOf(g.kind), c = Math.cos(at.a) * scale, s = Math.sin(at.a) * scale, [mx, my] = SHAPES[g.kind].middle;
    for (const line of sheet.lines) {
      const age = (steps - g.marks[line.mark]!.step) / STEPS_PER_SECOND, fresh = Math.exp(-age * 7);
      for (let i = 1; i < line.points.length; i++) {
        const from = line.at[i - 1]!, to = line.at[i]!;
        if (age < from) break;
        const p = line.points[i - 1]!, whole = line.points[i]!, u = to > from ? Math.min(1, (age - from) / (to - from)) : 1;
        const q = [p[0] + (whole[0] - p[0]) * u, p[1] + (whole[1] - p[1]) * u] as const;
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / long, ny = (q[0] - p[0]) / long;
        for (const [j, side] of CORNERS) {
          const e = j ? q : p, w = (0.16 + 0.84 * line.width[i - 1 + j]!) * CRACK_WIDTH * (line.hair ? 0.55 : 1), k = (side * 2 - 1) * w / scale;
          const x = e[0] + nx * k, y = e[1] + ny * k;
          this.cracks.add(at.x + x * c - y * s, at.y + x * s + y * c, x + mx, y + my, side * 2 - 1, nx * c - ny * s, nx * s + ny * c, w, g.hue, row, fresh, seedOf(g), ...ends);
        }
      }
    }
  }

  /** Most of a shard stays the same in flight, so only what changes is written every frame. */
  shard(s: Shard): void {
    let made = this.made.get(s);
    if (!made) this.made.set(s, made = solid(s.glass, s.outline, s.middle, s.axis, seedOf(s.glass), MAKE[s.glass.kind][2] === 1));
    const { rows } = this.shards, from = this.shards.addAll(made);
    if (from < 0) return;
    const size = GLASS[s.glass.kind].scale * s.near, blurred = Math.max(0, Math.min(1, (s.near - 1.1) * 3)) - faded(s), loose = Math.min(1, s.flown / LOOSE_AFTER);
    for (let i = from; i < from + made.length; i += SHARD_WIDTH) {
      rows[i] = s.x; rows[i + 1] = s.y;
      rows[i + 6] = s.turn; rows[i + 7] = size; rows[i + 9] = s.tilt;
      rows[i + 12] = loose; rows[i + 15] = blurred;
    }
  }

  /** Draws everything added so far. `behind` is the picture seen through the glass. */
  flush(behind: WebGLTexture): void {
    const seen = { F: this.profiles, S: behind };
    this.bodies.flush(this.programs.body, seen);
    this.cracks.flush(this.programs.crack, seen);
    this.shards.flush(this.programs.shard, seen);
  }
}
