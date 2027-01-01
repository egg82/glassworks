import { BEATS, STRIPS, WAYS } from '../data/breaking.ts';
import { GLASS, type KindName } from '../data/glass.ts';
import { areaOf, type Piece } from '../rules/breaking/sheet.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import type { Blow, Glass, Point } from '../rules/world.ts';
import { bitsOf } from './bits.ts';
import { middleOf } from '../rules/breaking/sheet.ts';
import { Shards, type Shard } from './shards.ts';
import { solid } from './solid.ts';

/** Once a frame has spent this long on cutting, the rest waits for the next one. */
const ENOUGH_MS = 0.7;
/** The shard shader's own numbers: how much nearer the eye makes a thing look bigger, and how many seconds into its flight that is so in full. */
const EYE = 420, LOOSE_AFTER = 0.12;
const either = () => (Math.random() < 0.5 ? -1 : 1);

/** A bit of a long piece: its outline from its own middle, and where that lies from the long piece's middle, with how far out. */
interface Bit { outline: Point[]; from: readonly [number, number, number]; area: number }
/** What a long piece needs to burst: when it does, in seconds of its flight, where its bits are pushed away from, how hard, and their usual area. */
interface Long { at: number; from: Point; push: number; usual: number; bits: Bit[] | null }

/** How far out the wall is at an outline, as the drawing works it out. */
function outOf(kind: KindName, outline: Point[], [mx, my]: Point): number {
  const out = (x: number, y: number) => Math.sqrt(Math.max(0, PROFILES[kind].radius(y) ** 2 - x * x));
  return (outline.reduce((t, [x, y]) => t + out(mx + x, my + y), 0) / outline.length + out(mx, my)) / 2;
}

/** Cuts a long piece up. Its corners past the edge of the vessel are never seen, so they are pulled in first. */
function cut(s: Shard, usual: number): Bit[] {
  const { glass: g, middle: [mx, my] } = s, p = PROFILES[g.kind], [out, bows] = solid(g, s.outline, s.middle, s.axis, 0, false).slice(20) as unknown as [number, number];
  const seen = s.outline.map(([x, y]): Point => {
    const h = Math.max(p.top + 0.5, Math.min(p.foot - 0.5, my + y)), r = Math.max(0, p.radius(h) - 0.5);
    return [Math.max(-r, Math.min(r, mx + x)) - mx, h - my];
  });
  return bitsOf(seen, usual).map((whole): Bit => {
    const [x, y] = middleOf(whole), outline = whole.map((q): Point => [q[0] - x, q[1] - y]);
    return { outline, area: areaOf(outline), from: [x, y, bows * Math.tanh((outOf(g.kind, outline, [mx + x, my + y]) - out) / bows)] };
  }).filter(b => b.area > 1);
}

/** Where a place on a flying piece is seen, `later` seconds from now, and how much bigger it looks for being nearer. The shard shader does the same. */
function placeOn(s: Shard, [x, y, z]: Bit['from'], later: number): readonly [number, number, number] {
  const turn = s.turn + s.spin * later, tilt = s.tilt + s.tumble * later, ax = Math.cos(s.axis), ay = Math.sin(s.axis), ct = Math.cos(tilt), st = Math.sin(tilt);
  const a = x * ax + y * ay, b = y * ax - x * ay, over = b * ct - z * st, px = ax * a - ay * over, py = ay * a + ax * over;
  const scale = GLASS[s.glass.kind].scale * s.near, nearer = 1 + (((b * st + z * ct) * scale) / EYE) * Math.min(1, s.flown / LOOSE_AFTER), c = Math.cos(turn), n = Math.sin(turn);
  return [s.x + (px * c - py * n) * scale * nearer, s.y + (px * n + py * c) * scale * nearer, nearer];
}

/** Thin and middle glass goes in two beats: it parts into long pieces, and those burst into bits as they fly. The rest goes in one. */
export class TwoBeats extends Shards {
  private long = new WeakMap<Shard, Long>();
  /** Long pieces still to be cut up, the first to burst first. */
  private uncut: Shard[] = [];

  override burst(g: Glass, blow: Blow, pieces: Piece[]): void {
    const how = STRIPS[g.kind];
    if (!how) return super.burst(g, blow, pieces);
    const whole = pieces.reduce((t, p) => t + p.area, 0), usual = whole / how.bits, room = this.room();
    for (const p of pieces) {
      const s = this.loosen(g, blow, p, p.area, room), isLong = p.area > usual * 1.5;
      this.throw(s, g, isLong ? BEATS.parts : Math.min(1.9, (usual / p.area) ** 0.4));
      if (!isLong) continue;
      s.spin *= BEATS.parts; s.tumble *= BEATS.parts;
      if (!p.foot && (p.area > whole * BEATS.big || Math.random() >= BEATS.survive)) this.willBurst(s, g, blow, usual);
    }
    this.uncut.sort((a, b) => this.long.get(a)!.at - this.long.get(b)!.at);
  }

  /** Makes a piece's own push that many times as hard, and leaves what it had from the glass it came from. */
  private throw(s: Shard, g: Glass, times: number): void {
    const vx = (g.vx - g.w * (s.y - g.y)) * 0.9, vy = (g.vy + g.w * (s.x - g.x)) * 0.9;
    s.vx = vx + (s.vx - vx) * times; s.vy = vy + (s.vy - vy) * times;
  }

  private willBurst(s: Shard, g: Glass, blow: Blow, usual: number): void {
    s.nearing = 0;
    const { push, outward } = WAYS[GLASS[g.kind].class], from: Point = [blow.x + (g.x - blow.x) * outward, blow.y + (g.y - blow.y) * outward];
    // the break may have taken a while to reach it already
    const reached = Math.max(0, Math.hypot(s.x - blow.x, s.y - blow.y) / BEATS.runs - s.wait);
    this.long.set(s, { at: BEATS.after + reached + Math.random() * BEATS.uneven, from, push: (0.7 + Math.min(1.6, blow.speed / 650)) * push, usual, bits: null });
    this.uncut.push(s);
  }

  override advance(dt: number): void {
    this.cutSome();
    this.all = this.all.flatMap(s => {
      const long = this.long.get(s);
      // on the floor there may be no time to fly, and landing bursts it
      return long?.bits && !s.laid && (s.resting || s.flown >= long.at) ? this.bits(s, long, long.bits) : [s];
    });
    super.advance(dt);
  }

  /** Cuts up what will burst soonest. The frame a piece comes loose in is busy enough, so it waits for the one after. */
  private cutSome(): void {
    const began = performance.now();
    // one that lies in the pile already stays as it is
    this.uncut = this.uncut.filter(s => !s.laid);
    for (const s of this.uncut.filter(s => s.flown)) {
      if (performance.now() - began > ENOUGH_MS) break;
      const long = this.long.get(s)!;
      this.uncut.splice(this.uncut.indexOf(s), 1);
      long.bits = cut(s, long.usual);
    }
  }

  /** The bits lie just where the long piece is and go on as it went. Then each gets a push of its own. */
  private bits(s: Shard, { from: [fx, fy], push, usual }: Long, bits: Bit[]): Shard[] {
    const { scale } = GLASS[s.glass.kind], soon = 0.001, room = this.room(), [vx, vy] = s.resting ? [0, 0] : [s.vx, s.vy];
    return bits.map(({ outline, area, from }): Shard => {
      const [x, y, nearer] = placeOn(s, from, 0), [nx, ny] = placeOn(s, from, soon), dx = x - fx, dy = y - fy, d = Math.hypot(dx, dy) + 16;
      const f = (130 + Math.random() ** 2 * 560) * push * Math.min(1.9, Math.max(0.6, (usual / area) ** 0.4));
      return {
        ...s, outline, middle: [s.middle[0] + from[0], s.middle[1] + from[1]], x, y, near: s.near * nearer, resting: 0,
        vx: vx + (nx - x) / soon + (dx / d) * f + (Math.random() - 0.5) * 120, vy: vy + (ny - y) / soon + (dy / d) * f - 40 - Math.random() * 130,
        spin: s.spin + (Math.random() - 0.5) * 12, tumble: either() * (3 + Math.random() * 14), nearing: Math.random() < 0.05 * room ? 1.1 + Math.random() * 1.8 : 0,
        lane: Math.random() ** 1.7, sunk: Math.min(24, Math.sqrt(area) * scale * 0.5),
      };
    });
  }
}
