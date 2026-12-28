import { between, roll, type Dice } from '../../src/rules/random.ts';
import type { Point } from '../../src/rules/world.ts';
import { buildMesh, connected, glassBeside, isOpen, otherEnd, type Mesh } from '../../src/rules/breaking/mesh.ts';
import { cutAlong } from '../../src/rules/breaking/run.ts';

/** How something breaks flat glass. Lengths are in play units. */
export interface Breaks {
  /** The hole it leaves, how far that strays from round, from 0 to 1, and how far round it the edge is drawn into a clean circle. */
  hole: number; ragged: number; neat: boolean;
  /** Cracks that run out from it, how long they are, and how much they turn on the way, in radians. */
  runs: number; reach: readonly [number, number]; bend: number;
  /** Cross cracks from one run to the next, at these distances from the middle. */
  rings: readonly number[];
  /** How far cracks that were there already run on. */
  growOn: number;
  /** Whether it is heavy enough to bring down a great plate that the frame still grips, once much of the sheet has gone. */
  fells?: true;
}

interface Tip { corner: number; heading: number }
const TURN = Math.PI * 2;
/** Glass is held while the edge the frame grips is this long against the size of the piece: a blade three times as tall as its foot still stands. */
const GRIPS = 0.55;
/** How fast a crack runs, in play units a second. */
const RUNS = 4200;
/** With less than this share of the sheet left, a heavy blow brings down the plate it meets, if that is at least this share of the sheet. One bigger than the last share is cracked across first, and comes down in two or three. */
const FELLS = { left: 0.75, least: 0.08, cracks: 0.32 } as const;

/** A flat sheet in a frame. It stays one mesh with holes in it, and knows which of its glass the frame still holds. */
export class HeldSheet {
  readonly mesh: Mesh;
  /** When a crack reached each side, in seconds after the blow that cut it, and the number of that blow. */
  readonly reached = new Map<number, { blow: number; after: number }>();
  blows = 0;
  private dice: Dice;
  private tips: Tip[] = [];
  /** How much of each cell's edge the frame grips. */
  private grip = new Map<number, number>();
  private halfWidth: number;
  private halfHeight: number;
  /** How many cells it had when whole, and those that the last blow shook out of the frame's grip. */
  private whole = 0;
  private shaken = new Set<number>();

  constructor(seed: number, width: number, height: number, spacing: number) {
    const w = this.halfWidth = width / 2, h = this.halfHeight = height / 2;
    this.dice = { state: seed };
    this.mesh = buildMesh(this.dice, { left: -w, right: w, top: -h, bottom: h, inside: this.inside }, spacing);
    // the glass ends where the frame does, not where its outer cells would
    for (const c of this.mesh.corners) {
      c.x = c.homeX = Math.max(-w, Math.min(w, c.x));
      c.y = c.homeY = Math.max(-h, Math.min(h, c.y));
    }
    this.mesh.cells.forEach((cell, i) => {
      if (!cell.inside) return;
      this.whole++;
      const long = cell.sides.reduce((t, k) => t + (glassBeside(this.mesh, this.mesh.sides[k]!) === 1 ? this.long(k) : 0), 0);
      if (long) this.grip.set(i, long);
    });
  }

  inside = (x: number, y: number): boolean => Math.abs(x) < this.halfWidth && Math.abs(y) < this.halfHeight;

  /** Breaks it at a place. Returns the cells that are knocked out at once, and leaves the cracks in the mesh. */
  hit(at: Point, by: Breaks): number[] {
    const how = by.fells ? this.shake(at, by) : by, { mesh, dice } = this, first = roll(dice) * TURN, wave = Array.from({ length: 9 }, () => 1 + (roll(dice) - 0.5) * 2 * how.ragged);
    const radius = (angle: number) => { const f = (((angle / TURN) % 1 + 1) % 1) * 9, i = Math.floor(f); return how.hole * (wave[i % 9]! + (wave[(i + 1) % 9]! - wave[i % 9]!) * (f - i)); };
    const out = mesh.cells.flatMap((c, i) => (c.inside && Math.hypot(c.x - at[0], c.y - at[1]) < radius(Math.atan2(c.y - at[1], c.x - at[0])) ? [i] : []));
    this.blows++;
    this.takeOut(out);
    const rim = [...new Set(out.flatMap(i => mesh.cells[i]!.corners))].filter(c => isOpen(mesh, c));
    if (how.neat) for (const i of rim) this.round(i, at, how.hole);
    const old = this.tips;
    this.tips = [];
    if (how.growOn) for (const t of old) this.run(t, at, how.growOn * between(dice, 0.3, 1), how.bend);
    const runs = Array.from({ length: how.runs }, (_, i) => {
      const heading = first + ((i + (roll(dice) - 0.5) * 0.6) / how.runs) * TURN;
      return this.run({ corner: this.outermost(rim, at, heading), heading }, at, between(dice, ...how.reach), how.bend);
    });
    for (const ring of how.rings) runs.forEach((a, i) => this.across(a, runs[(i + 1) % runs.length]!, at, ring));
    return out;
  }

  /** Late in its life a heavy blow shakes loose the whole plate it meets, and cracks it no more than it has to. */
  private shake(at: Point, how: Breaks): Breaks {
    const groups = this.all(), left = groups.reduce((t, g) => t + g.length, 0) / this.whole, far = (i: number) => Math.hypot(this.mesh.cells[i]!.x - at[0], this.mesh.cells[i]!.y - at[1]);
    const met = groups.find(g => g.some(i => far(i) < this.mesh.spacing)), share = (met?.length ?? 0) / this.whole;
    this.shaken = new Set(left < FELLS.left && share > FELLS.least ? met : []);
    return this.shaken.size ? { ...how, runs: share > FELLS.cracks ? 3 : 0, reach: [this.halfWidth * 4, this.halfWidth * 4], rings: [], growOn: 0 } : how;
  }

  /** Parts it into great plates along a few long cracks, for a sheet that lands on its lower edge: two that rise across it from its sides, and others up from the floor and from those. */
  part(): void {
    const { dice, halfWidth: w, halfHeight: h } = this, side = roll(dice) < 0.5 ? -1 : 1, up = -Math.PI / 2, lean = () => between(dice, -0.35, 0.35);
    const rise = (from: number, above: number, slope: number) => this.through([from * w, h - above], from < 0 ? -slope : Math.PI + slope, 0.16);
    this.blows++;
    const long = rise(-side, between(dice, 50, 90), between(dice, 0.3, 0.42)), back = rise(side, between(dice, 60, 130), between(dice, 0.1, 0.35));
    for (const x of [-0.42, 0.05, 0.42]) this.through([side * x * w, h], up + lean(), 0.2);
    for (const [path, part] of [[long, 0.3], [long, 0.58], [long, 0.86], [back, 0.5]] as const) {
      const c = this.mesh.corners[path[Math.floor(path.length * part)] ?? -1];
      if (c) this.through([c.x, c.y], up + lean(), 0.2);
    }
  }

  /** Runs a crack right across it from an edge or a crack near a place, where there is glass to go into that way. */
  private through([x, y]: Point, heading: number, bend: number): number[] {
    const { mesh } = this, { corners, sides } = mesh, ux = Math.cos(heading), uy = Math.sin(heading);
    const leads = (i: number) => corners[i]!.sides.some(k => {
      const s = sides[k]!, to = corners[otherEnd(s, i)]!, dx = to.x - corners[i]!.x, dy = to.y - corners[i]!.y;
      return !s.cut && glassBeside(mesh, s) === 2 && dx * ux + dy * uy > 0.5 * Math.hypot(dx, dy);
    });
    let corner = -1, least = Infinity;
    corners.forEach((c, i) => {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < least && isOpen(mesh, i) && leads(i)) { corner = i; least = d; }
    });
    return this.run({ corner, heading }, [x, y], this.halfWidth * 4, bend);
  }

  /** Groups of cells that nothing joins to the frame any more, or by too little to stand. */
  fallen = (): number[][] => connected(this.mesh).filter(group => !this.holds(group));
  all = (): number[][] => connected(this.mesh);

  private holds(group: number[]): boolean {
    if (this.shaken.has(group[0]!) && group.length > FELLS.least * this.whole) return false;
    const grip = group.reduce((t, i) => t + (this.grip.get(i) ?? 0), 0);
    return grip > GRIPS * Math.sqrt(group.length) * this.mesh.spacing;
  }

  /** Glass that has gone. Its edge is an edge of the sheet from here on, so cracks stop there. */
  takeOut(cells: number[]): void { for (const i of cells) this.mesh.cells[i]!.inside = false; }

  private long(side: number): number {
    const s = this.mesh.sides[side]!, a = this.mesh.corners[s.a]!, b = this.mesh.corners[s.b]!;
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private round(corner: number, [x, y]: Point, r: number): void {
    const c = this.mesh.corners[corner]!, d = Math.hypot(c.x - x, c.y - y) || 1;
    if (Math.abs(d - r) > this.mesh.spacing) return;
    c.x = x + ((c.x - x) / d) * r;
    c.y = y + ((c.y - y) / d) * r;
  }

  private outermost(corners: number[], [x, y]: Point, heading: number): number {
    const ux = Math.cos(heading), uy = Math.sin(heading);
    const out = (c: number) => { const p = this.mesh.corners[c]!, dx = p.x - x, dy = p.y - y; return dx * ux + dy * uy - 0.8 * Math.abs(dx * uy - dy * ux); };
    return corners.reduce((best, c) => (best < 0 || out(c) > out(best) ? c : best), -1);
  }

  private run({ corner, heading }: Tip, from: Point, length: number, bend: number): number[] {
    const { mesh, dice } = this, c = mesh.corners[corner], stride = mesh.spacing * 0.4, line: Point[] = [];
    if (!c || length < mesh.spacing) return [];
    let x = c.x, y = c.y, h = heading;
    const curl = (roll(dice) - 0.5) * bend;
    for (let gone = 0, facet = 0; gone < length; gone += stride) {
      line.push([x, y]);
      if ((facet -= stride) < 0) { facet = between(dice, 40, 130); if (gone) h += (roll(dice) - 0.5) * bend + curl * 0.3; }
      x += Math.cos(h) * stride; y += Math.sin(h) * stride;
      if (!this.inside(x, y)) { line.push([x, y]); break; }
    }
    const path = line.length > 1 ? cutAlong(mesh, line, corner) : [], last = path.at(-1);
    this.note(path, from);
    if (last !== undefined && mesh.corners[last]!.sides.filter(k => mesh.sides[k]!.cut || glassBeside(mesh, mesh.sides[k]!) === 1).length === 1) this.tips.push({ corner: last, heading: h });
    return path;
  }

  private across(a: number[], b: number[], at: Point, ring: number): void {
    const { mesh, dice } = this, far = (c: number) => Math.hypot(mesh.corners[c]!.x - at[0], mesh.corners[c]!.y - at[1]);
    const from = a.find(c => far(c) > ring * between(dice, 0.8, 1.2)), to = b.find(c => far(c) > ring * between(dice, 0.8, 1.2));
    if (from === undefined || to === undefined || from === to || roll(dice) > 0.85) return;
    const p = mesh.corners[from]!, q = mesh.corners[to]!, n = Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / (mesh.spacing * 0.4)) || 1;
    this.note(cutAlong(mesh, Array.from({ length: n + 1 }, (_, i): Point => [p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n]), from, to), at);
  }

  private note(path: number[], [x, y]: Point): void {
    for (let i = 1; i < path.length; i++) {
      const c = this.mesh.corners[path[i]!]!, side = this.mesh.corners[path[i - 1]!]!.sides.find(k => { const s = this.mesh.sides[k]!; return s.a === path[i] || s.b === path[i]; });
      if (side !== undefined && !this.reached.has(side)) this.reached.set(side, { blow: this.blows, after: Math.hypot(c.x - x, c.y - y) / RUNS });
    }
  }
}
