import { GRAVITY } from '../../data/motion.ts';
import { PLAY, ROSE } from '../../data/room.ts';
import { START } from '../../data/story.ts';
import { between, roll, type Dice } from '../../rules/random.ts';
import { Batch, compile, use, type GL, type Program } from '../gl.ts';
import type { Pull } from '../pull.ts';
import { LIBRARY } from '../shaders/library.ts';
import { SKIRTING } from '../shaders/room.ts';
import { SPLINTER, SPLINTER_NAMES, SPLINTER_SIZES, SPLINTER_VERTEX, SUN_FLOOR } from '../shaders/old-window.ts';
import { FLOOR_VERTEX } from '../shaders/window.ts';
import { cutWindow, OLD_TINTS, type Splinter } from './openings.ts';

/** How flat what lies on the floor looks from where the player stands. */
const LIES = 0.34;
/** With reduced motion a piece goes from its place and shows on the floor in this many seconds. */
const FADES = 0.3;
/** The pull takes hold of a piece within this many seconds, and has it in the hole this long after. */
const TAKEN = { within: 0.55, lasts: 0.75 } as const;

interface Flying {
  piece: Splinter;
  /** Seconds from the press until it breaks loose, and from the start of a pull until it goes. */
  off: number; goes: number;
  x: number; y: number; vx: number; vy: number;
  turn: number; spin: number; tilt: number; tumble: number;
  size: number; ground: number; lies: boolean; loose: boolean;
}

/** The round window as it was before the game: whole, then in pieces on the floor, then gone. */
export class OldWindow {
  private all: Flying[];
  private gl: GL;
  private splinter: Program;
  private floor: Program;
  private batch: Batch;
  /** The whole window, which doesn't move until it breaks. */
  private whole: Float32Array;
  private at = 0;

  constructor(gl: GL) {
    const dice: Dice = { state: 1889 };
    this.gl = gl;
    this.all = cutWindow(dice).map(piece => flying(piece, dice));
    this.splinter = compile(gl, LIBRARY, SPLINTER_VERTEX, SPLINTER, SPLINTER_NAMES);
    this.floor = compile(gl, LIBRARY, FLOOR_VERTEX, SUN_FLOOR);
    this.whole = new Float32Array(this.all.flatMap(f => [...rowsOf(f, 1)]));
    // with reduced motion a piece shows in both its places for a moment
    this.batch = new Batch(gl, SPLINTER_SIZES, (this.whole.length / 13) * 2);
  }

  /** `at` is in seconds from the press. */
  advance(seconds: number, at: number, calm: boolean): void {
    this.at = at;
    for (const f of this.all) {
      if (at < f.off) continue;
      if (!f.loose) { f.loose = true; if (calm) lay(f); }
      if (!f.lies) fall(f, Math.min(seconds, at - f.off));
    }
  }

  /** The sun on the floor and the glass that is still in its place, behind everything. `left` is how much still shows of all of it. */
  drawFar(day: number, calm: boolean, left: number): void {
    const { gl, at } = this, gone = Math.max(0, (at - START.breaks) / (START.across + (calm ? FADES : 0))), sun = calm ? day * (1 - gone) : day;
    if (sun > 0 && gone < 1) {
      gl.bindVertexArray(null);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.DST_COLOR, gl.ONE);
      use(gl, this.floor, { old: OLD_TINTS, day: sun, front: calm ? 1 : 1 - 2 * gone });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (at < START.breaks) this.batch.addAll(this.whole);
    else for (const f of this.all) {
      const stays = calm ? 1 - (at - f.off) / FADES : Number(!f.loose);
      if (stays > 0) this.batch.addAll(rowsOf(f, Math.min(1, stays)));
    }
    this.batch.flush(this.splinter, { day });
    if (calm) this.drawLoose(null, calm, left);
  }

  /** What has broken loose, in front of the wall. */
  drawNear(pull: Pull, calm: boolean): void { if (!calm) this.drawLoose(pull, calm, 1); }

  private drawLoose(pull: Pull | null, calm: boolean, left: number): void {
    for (const f of this.all) {
      if (!f.loose) continue;
      const part = pull?.at == null ? 0 : (pull.at - f.goes) / TAKEN.lasts;
      if (part < 1) this.batch.addAll(looseRowsOf(f, Math.max(0, part), pull, left * (calm ? Math.min(1, (this.at - f.off) / FADES) : 1)));
    }
    this.batch.flush(this.splinter, { day: 0 });
  }
}

function flying(piece: Splinter, dice: Dice): Flying {
  const lane = roll(dice) ** 1.3;
  return {
    piece, off: START.breaks + START.across * ((1 - piece.x) / 2) + roll(dice) * 0.07, goes: roll(dice) * TAKEN.within,
    x: ROSE.x + piece.x * ROSE.r, y: ROSE.y + piece.y * ROSE.r, vx: between(dice, -520, 60) + piece.x * 160, vy: between(dice, -330, 120) + piece.y * 120,
    turn: 0, spin: between(dice, -7, 7), tilt: 0, tumble: between(dice, 3, 13) * (roll(dice) < 0.5 ? -1 : 1),
    size: 1, ground: SKIRTING + 14 + lane * (PLAY.height - SKIRTING - 50), lies: false, loose: false,
  };
}

function fall(f: Flying, seconds: number): void {
  f.vy += GRAVITY * seconds;
  f.x += f.vx * seconds;
  f.y += f.vy * seconds;
  f.turn += f.spin * seconds;
  f.tilt += f.tumble * seconds;
  f.size = Math.min(1 + (f.ground - SKIRTING) / 700, f.size + seconds * 0.6);
  if (f.y < f.ground) return;
  f.y = f.ground;
  if (f.vy > 700) { // it hops once, low
    f.vy *= -0.2;
    f.vx *= 0.5;
  } else lie(f);
}
function lie(f: Flying): void { f.lies = true; f.tilt = 0; }
/** Puts it where it would have come to lie. */
function lay(f: Flying): void {
  f.x += f.vx * 0.6;
  f.y = f.ground;
  f.turn = f.spin * 0.6;
  lie(f);
}

type Spot = readonly [number, number];
function rows({ piece }: Flying, place: (dx: number, dy: number) => Spot, set: number, show: number): number[] {
  const { kind, out: [ox, oy], tint } = piece;
  return piece.tips.flatMap(({ x, y, edge }) => [...place((x - piece.x) * ROSE.r, (y - piece.y) * ROSE.r), y * ox - x * oy, x * ox + y * oy, ox, oy, ...tint, kind, edge, set, show]);
}
/** In its place in the window. */
const rowsOf = (f: Flying, show: number): Float32Array => new Float32Array(rows(f, (dx, dy) => [ROSE.x + f.piece.x * ROSE.r + dx, ROSE.y + f.piece.y * ROSE.r + dy], 1, show));
/** In the air or on the floor, or `part` of the way into the hole. */
function looseRowsOf(f: Flying, part: number, pull: Pull | null, show: number): Float32Array {
  const lifts = Math.min(1, part * 4), c = Math.cos(f.turn + part * f.spin), s = Math.sin(f.turn + part * f.spin), size = f.size * (1 - 0.75 * part);
  const flat = f.lies ? LIES + (1 - LIES) * lifts * Math.abs(Math.cos(part * f.tumble)) : Math.cos(f.tilt), [x, y] = part > 0 && pull ? pull.carry(f.x, f.y, part) : [f.x, f.y];
  return new Float32Array(rows(f, (dx, dy) => [x + (dx * c - dy * s) * size, y + (dx * s + dy * c) * size * flat], 0, show));
}
