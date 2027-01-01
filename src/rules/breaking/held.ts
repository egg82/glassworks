import { between, roll, type Dice } from '../random.ts';
import type { Point } from '../world.ts';
import { buildMesh, connected, glassBeside, isOpen, otherEnd, type Mesh } from './mesh.ts';
import { cutAlong } from './run.ts';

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
  /** How far out it always tears the glass away: between one crack and the next, and between the two where a great plate goes. The cracks part what falls. */
  tears?: { blades: readonly [number, number]; plate: readonly [number, number] };
  /** Whether it is heavy enough to bring down a great plate that the frame still grips, once much of the sheet has gone. */
  fells?: true;
}

interface Tip { corner: number; heading: number }
/** The plates a sheet parts into, as groups of cells of a mesh of their own. */
export interface Parted { mesh: Mesh; groups: number[][] }
/** The same while it is being worked out: a twin of the sheet, the side its first long crack falls to, the two that rise across it, and how many of its cracks are cut. */
interface Parting { twin: HeldSheet; side: number; rises: number[][]; cut: number }
const TURN = Math.PI * 2;
/** Cracks up from the floor start here, as shares of half its width. Others start from the two that rise across it, this far along them. */
const UP = [-0.42, 0.05, 0.42], BRANCHES = [[0, 0.3], [0, 0.58], [0, 0.86], [1, 0.5]] as const;
/** Glass is held while the edge the frame grips is this long against the size of the piece: a blade three times as tall as its foot still stands. */
const GRIPS = 0.55;
/** How fast a crack runs, in play units a second. */
const RUNS = 4200;
/** With less than this share of the sheet left, a heavy blow brings down the plate it meets, if that is at least this share of the sheet. One bigger than the last share is cracked across first, and comes down in two or three. */
const FELLS = { left: 0.75, least: 0.08, cracks: 0.32 } as const;

/** Whether a place lies inside a closed line. */
export const within = (line: Point[], x: number, y: number): boolean => line.reduce((inside, [ax, ay], i) => {
  const [bx, by] = line[(i + 1) % line.length]!;
  return ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !inside : inside;
}, false);
/** The nearest place on a closed line. */
function onLine(line: Point[], x: number, y: number): Point {
  const places = line.map(([ax, ay], i): Point => {
    const [bx, by] = line[(i + 1) % line.length]!, dx = bx - ax, dy = by - ay, part = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return [ax + dx * part, ay + dy * part];
  });
  return places.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a));
}

/** A flat sheet in a frame. It stays one mesh with holes in it, and knows which of its glass the frame still holds. All it keeps is plain data, and `revive` makes a copy of that a sheet again. */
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
  /** The cells that the last blow tore away. */
  private torn = new Set<number>();
  /** What it parts into if it lands as it is, once somebody has asked. */
  private due?: Parted;
  private parting?: Parting;

  constructor(seed: number, width: number, height: number, spacing: number) {
    const w = this.halfWidth = width / 2, h = this.halfHeight = height / 2;
    this.dice = { state: seed };
    this.mesh = buildMesh(this.dice, { left: -w, right: w, top: -h, bottom: h, inside: (x, y) => this.inside(x, y) }, spacing);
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

  static revive = (data: HeldSheet): HeldSheet => (data instanceof HeldSheet ? data : Object.setPrototypeOf(data, HeldSheet.prototype));

  inside(x: number, y: number): boolean { return Math.abs(x) < this.halfWidth && Math.abs(y) < this.halfHeight; }

  /** The share of its glass that is left. */
  get left(): number { return this.mesh.cells.reduce((n, c) => n + Number(c.inside), 0) / this.whole; }

  /** Where the standing glass nearest to a place is, and how far off: the place itself where there is glass. Null once there is none. */
  nearest([x, y]: Point): { at: Point; off: number } | null {
    let least = Infinity, best: Point | null = null;
    for (const c of this.mesh.cells) {
      const d = c.inside ? (c.x - x) ** 2 + (c.y - y) ** 2 : Infinity;
      if (d < least) { least = d; best = [c.x, c.y]; }
    }
    if (!best) return null;
    return least < this.mesh.spacing ** 2 && this.inside(x, y) ? { at: [x, y], off: 0 } : { at: best, off: Math.sqrt(least) };
  }

  /** Breaks it at a place. Returns the cells that are knocked out at once, and leaves the cracks in the mesh. */
  hit(at: Point, by: Breaks): number[] {
    const how = by.fells ? this.shake(at, by) : by, { mesh, dice } = this, first = roll(dice) * TURN, wave = Array.from({ length: 9 }, () => 1 + (roll(dice) - 0.5) * 2 * how.ragged);
    const most = how.hole * (1 + how.ragged), radius = (angle: number) => { const f = (((angle / TURN) % 1 + 1) % 1) * 9, i = Math.floor(f); return how.hole * (wave[i % 9]! + (wave[(i + 1) % 9]! - wave[i % 9]!) * (f - i)); };
    const out = mesh.cells.flatMap((c, i) => (c.inside && Math.abs(c.x - at[0]) <= most && Math.hypot(c.x - at[0], c.y - at[1]) < radius(Math.atan2(c.y - at[1], c.x - at[0])) ? [i] : []));
    this.blows++;
    this.due = this.parting = undefined;
    this.torn = new Set();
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
    const great = how.tears && how.runs ? this.tear(at, how.tears, first, runs) : -1;
    for (const ring of how.rings) runs.forEach((a, i) => i === great || this.across(a, runs[(i + 1) % runs.length]!, at, ring));
    return out;
  }

  /** Late in its life a heavy blow shakes loose the whole plate it meets, and cracks it no more than it has to. */
  private shake(at: Point, how: Breaks): Breaks {
    const groups = this.all(), left = groups.reduce((t, g) => t + g.length, 0) / this.whole, far = (i: number) => Math.hypot(this.mesh.cells[i]!.x - at[0], this.mesh.cells[i]!.y - at[1]);
    const met = groups.find(g => g.some(i => far(i) < this.mesh.spacing)), share = (met?.length ?? 0) / this.whole;
    this.shaken = new Set(left < FELLS.left && share > FELLS.least ? met : []);
    return this.shaken.size ? { ...how, runs: share > FELLS.cracks ? 3 : 0, reach: [this.halfWidth * 4, this.halfWidth * 4], rings: [], growOn: 0 } : how;
  }

  /** The plates it would part into if it landed on its lower edge as it is now, on a mesh of their own. */
  parted(): Parted {
    while (!this.due) this.foresee();
    return this.due;
  }

  /** The same, if somebody has asked since the last blow. */
  get foreseen(): Parted | undefined { return this.due; }

  /** Works out a little more of it: the twin first, then one crack at a time. */
  foresee(): void {
    if (this.due) return;
    const now = this.parting ??= this.twin();
    if (now.cut < 0) now.cut = 0;
    else if (HeldSheet.revive(now.twin).cutNext(now)) {
      this.due = { mesh: now.twin.mesh, groups: connected(now.twin.mesh) };
      this.parting = undefined;
    }
  }

  private twin(): Parting {
    const { spacing, cells, corners, sides } = this.mesh, mesh: Mesh = { spacing, cells: cells.map(c => ({ ...c })), corners: corners.map(c => ({ ...c })), sides: sides.map(s => ({ ...s })) };
    const twin: HeldSheet = Object.assign(Object.create(HeldSheet.prototype), this, { mesh, dice: { ...this.dice }, tips: [], reached: new Map() });
    return { twin, side: roll(twin.dice) < 0.5 ? -1 : 1, rises: [], cut: -1 };
  }

  /** Cuts the next of a few long cracks: two that rise across it from its sides, then others up from the floor and from those. Returns whether that was the last. */
  private cutNext(now: Parting): boolean {
    const { dice, halfWidth: w, halfHeight: h } = this, { side, rises } = now, up = -Math.PI / 2, lean = () => between(dice, -0.35, 0.35), i = now.cut++;
    const rise = (from: number, above: number, slope: number) => rises.push(this.through([from * w, h - above], from < 0 ? -slope : Math.PI + slope, 0.16));
    if (i === 0) rise(-side, between(dice, 50, 90), between(dice, 0.3, 0.42));
    else if (i === 1) rise(side, between(dice, 60, 130), between(dice, 0.1, 0.35));
    else if (i < 2 + UP.length) this.through([side * UP[i - 2]! * w, h], up + lean(), 0.2);
    else {
      const [from, part] = BRANCHES[i - 2 - UP.length]!, path = rises[from]!, c = this.mesh.corners[path[Math.floor(path.length * part)] ?? -1];
      if (c) this.through([c.x, c.y], up + lean(), 0.2);
    }
    return now.cut === 2 + UP.length + BRANCHES.length;
  }

  /** Tears a ragged gap round a place, whatever its cracks do: straight breaks from each one to the next, nearer or farther out. Returns the crack after which a great plate goes whole. */
  private tear(at: Point, { blades, plate }: NonNullable<Breaks['tears']>, first: number, runs: number[][]): number {
    const { mesh, dice } = this, { corners, sides } = mesh, n = runs.length, great = Math.floor(roll(dice) * n), far = (c: number) => Math.hypot(corners[c]!.x - at[0], corners[c]!.y - at[1]);
    const place = (part: number, r: number): Point => [at[0] + Math.cos(first + (part / n) * TURN) * r, at[1] + Math.sin(first + (part / n) * TURN) * r];
    const line = runs.flatMap((path, i): Point[] => {
      const here = i === great || i === (great + 1) % n ? plate : blades, r = between(dice, ...here), on = path.find(c => far(c) >= r);
      return [on === undefined ? place(i, r) : [corners[on]!.x, corners[on]!.y], place(i + 0.5, between(dice, ...(i === great ? plate : blades)) * 0.9)];
    });
    const reach = Math.max(...line.map(([x, y]) => Math.hypot(x - at[0], y - at[1]))), torn = new Set(mesh.cells.flatMap((c, i) => (c.inside && Math.hypot(c.x - at[0], c.y - at[1]) <= reach && within(line, c.x, c.y) ? [i] : [])));
    const edge = sides.filter(s => glassBeside(mesh, s) === 2 && torn.has(s.cells[0]) !== torn.has(s.cells[1])), rim = new Set(edge.flatMap(s => [s.a, s.b]));
    for (const c of rim) if (!isOpen(mesh, c)) [corners[c]!.x, corners[c]!.y] = onLine(line, corners[c]!.x, corners[c]!.y);
    for (const s of edge) s.cut = true;
    this.torn = torn;
    return great;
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
  fallen(): number[][] { return connected(this.mesh).filter(group => !this.holds(group)); }
  all(): number[][] { return connected(this.mesh); }

  private holds(group: number[]): boolean {
    if (this.torn.has(group[0]!)) return false;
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
