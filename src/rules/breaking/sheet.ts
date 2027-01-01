import { WAYS } from '../../data/breaking.ts';
import { CRACKS } from '../../data/cracks.ts';
import { GLASS, type KindName } from '../../data/glass.ts';
import { holds } from '../moving/outline.ts';
import { PROFILES } from '../moving/profile.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, roll, type Dice } from '../random.ts';
import type { Mark, Point } from '../world.ts';
import { buildMesh, connected, crumble, glassBeside, isOpen, nearestCorner, outlineOf, type Mesh, type Region } from './mesh.ts';
import { cutAlong, wander } from './run.ts';

/** A crack as it is seen: places along it, when each was reached after the hit, and how wide it is there. */
export interface CrackLine { mark: number; points: Point[]; at: number[]; width: number[]; hair: boolean }

/** A piece of broken glass, by its outline. `foot` is the thick bottom of a bottle, which stays whole. */
export interface Piece { outline: Point[]; area: number; foot?: boolean }

/** One piece of glass and every crack in it. */
export interface Cracks {
  readonly lines: CrackLine[];
  hit(mark: Mark): void;
  /** What it falls into, once it is shattered. */
  pieces(): Piece[];
}

interface Tip { corner: number; heading: number; width: number }
const TURN = Math.PI * 2;
const mix = ([a, b]: readonly [number, number], t: number) => a + (b - a) * t;

export function areaOf(outline: Point[]): number {
  let a = 0;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  });
  return Math.abs(a / 2);
}

/** The middle of an outline's corners. */
export function middleOf(outline: Point[]): Point {
  let x = 0, y = 0;
  for (const p of outline) { x += p[0]; y += p[1]; }
  return [x / outline.length, y / outline.length];
}

function regionOf(kind: KindName): Region {
  const p = PROFILES[kind], { cut, scale } = GLASS[kind];
  if (cut) {
    const { outline, top, foot, halfWidth } = SHAPES[kind];
    return { left: -halfWidth / scale, right: halfWidth / scale, top: top / scale, bottom: foot / scale, inside: (x, y) => holds(outline[0]!, x * scale, y * scale) };
  }
  const [, middle] = SHAPES[kind].middle;
  return { left: -p.widest, right: p.widest, top: p.top - middle, bottom: p.foot - middle, inside: (x, y) => Math.abs(x) < p.radius(y + middle) };
}

function sizeOf(kind: KindName): number {
  const p = PROFILES[kind], { cut } = GLASS[kind];
  if (cut) return Math.sqrt(areaOf(cut.map(([x, y]): Point => [x, y])));
  let area = 0;
  for (let y = p.top; y < p.foot; y++) area += 2 * p.radius(y);
  return Math.sqrt(area);
}

/** Glass that is crushed at the hit, with cracks that wander and fork from there. The same kind, seed and marks always give the same cracks. */
export class CrackSheet implements Cracks {
  readonly lines: CrackLine[] = [];
  readonly size: number;
  private mesh: Mesh;
  private dice: Dice;
  private region: Region;
  private tips: Tip[] = [];
  private marks = 0;
  /** Cells in each bit it goes to, or 0 if it breaks along its cracks. */
  private crumbs: number;

  constructor(kind: KindName, seed: number) {
    this.crumbs = WAYS[GLASS[kind].class].crumbs;
    this.dice = { state: seed };
    this.region = regionOf(kind);
    this.size = sizeOf(kind);
    this.mesh = buildMesh(this.dice, this.region, this.size / CRACKS.fineness);
  }

  /** Adds a hit: old cracks grow on, and a new star opens where it landed. */
  hit(mark: Mark): void {
    const force = Math.max(0, Math.min(1, (mark.force - 0.42) / 0.58)), reach = mix(CRACKS.reach, force) * this.size;
    const old = this.tips;
    this.tips = [];
    for (const t of old) this.run(t, reach * between(this.dice, ...CRACKS.growOn), 0);
    const [x, y] = this.within(mark), around = mix(CRACKS.star, force) * this.mesh.spacing, spokes = this.star(x, y, around, force);
    const paths = spokes.map(s => this.run(s, reach * between(this.dice, ...CRACKS.uneven), 0));
    if (mark.shatters && this.crumbs) crumble(this.mesh, this.dice, this.crumbs);
    else if (mark.shatters) {
      const slivers = this.star(x, y, around, 1).map(s => this.run({ ...s, width: 0.7 }, this.size * between(this.dice, ...CRACKS.slivers), 1));
      this.shatter([x, y], around, [...paths, ...slivers]);
    }
    this.marks++;
  }

  pieces(): Piece[] {
    return connected(this.mesh).map(group => {
      const outline = outlineOf(this.mesh, group);
      return { outline, area: areaOf(outline) };
    }).filter(p => p.outline.length > 2 && p.area > 1);
  }

  /** The nearest place that is well inside the glass. */
  private within(m: Mark): Point {
    const { top, bottom } = this.region, pad = this.mesh.spacing * 0.9;
    const y = Math.max(top + pad, Math.min(bottom - pad, m.y));
    let wide = 0;
    while (this.region.inside(wide + pad, y)) wide += 1;
    return [Math.max(-wide, Math.min(wide, m.x)), y];
  }

  /** Crushes the glass at the hit, and picks where the long cracks start and which way they go. */
  private star(x: number, y: number, around: number, force: number): Tip[] {
    const { mesh, dice } = this;
    const crushed = new Set<number>();
    for (const cell of mesh.cells) {
      if (!cell.inside || Math.hypot(cell.x - x, cell.y - y) > around) continue;
      for (const k of cell.sides) {
        const side = mesh.sides[k]!;
        if (side.cut || glassBeside(mesh, side) === 0) continue;
        side.cut = true;
        this.record([side.a, side.b], 0.45, 0, 0).hair = true;
      }
      for (const c of cell.corners) crushed.add(c);
    }
    const middle = nearestCorner(mesh, x, y);
    // the corner of the crushed glass that lies furthest out along the way the crack will run
    const outermost = (heading: number) => {
      const ux = Math.cos(heading), uy = Math.sin(heading);
      const out = (c: number) => {
        const dx = mesh.corners[c]!.x - x, dy = mesh.corners[c]!.y - y;
        return dx * ux + dy * uy - 0.7 * Math.abs(dx * uy - dy * ux);
      };
      return [...crushed].reduce((best, c) => (out(c) > out(best) ? c : best), middle);
    };
    const ways = Array.from({ length: 40 }, (_, i) => (i / 40) * TURN)
      .filter(a => this.region.inside(x + Math.cos(a) * (around + mesh.spacing * 2), y + Math.sin(a) * (around + mesh.spacing * 2)));
    if (!ways.length) return [];
    const count = Math.min(Math.round(mix(CRACKS.runs, force) + roll(dice) * 1.2 - 0.6), Math.ceil(ways.length / 4)), first = roll(dice);
    const spokes = Array.from({ length: count }, (_, i): Tip => {
      const heading = ways[Math.floor((((i + first + (roll(dice) - 0.5) * 0.7) / count + 1) % 1) * ways.length)]!;
      return { corner: outermost(heading), heading, width: 1 };
    });
    for (let i = 0; i < 7 + force * 9; i++) this.hair([x, y], roll(dice) * TURN, around * between(dice, 0.7, 2.6), 0.9, 0);
    return spokes;
  }

  /** Runs one crack from a tip, with its forks and hairlines. Returns the corners it went through. */
  private run(from: Tip, length: number, depth: number, begins = 0): number[] {
    const { mesh, dice, size } = this, c = mesh.corners[from.corner];
    if (!c || length < mesh.spacing) return [];
    const wish = wander(dice, this.region, [c.x, c.y], from.heading, length, size, mesh.spacing * 0.4);
    const path = cutAlong(mesh, wish, from.corner);
    if (path.length < 2) return [];
    const line = this.record(path, from.width, length, begins), last = path.length - 1;
    const headingAt = (i: number) => {
      const a = line.points[Math.max(0, i - 1)]!, b = line.points[Math.min(last, i + 1)]!;
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    };
    if (!this.closed(path[last]!)) this.tips.push({ corner: path[last]!, heading: headingAt(last), width: line.width[last]! });
    let gone = 0;
    for (let i = 1; i <= last; i++) {
      const p = line.points[i]!, q = line.points[i - 1]!, step = Math.hypot(p[0] - q[0], p[1] - q[1]) / size;
      gone += step;
      const side = roll(dice) < 0.5 ? -1 : 1;
      if (i < last && depth < 2 && roll(dice) < step * CRACKS.forks) {
        const heading = headingAt(i) + side * between(dice, ...CRACKS.forkAngle);
        this.run({ corner: path[i]!, heading, width: line.width[i]! * 0.7 }, Math.max(0.12 * size, length - gone * size) * between(dice, ...CRACKS.forkShare), depth + 1, line.at[i]!);
      }
      if (roll(dice) < step * CRACKS.hairs) this.hair(p, headingAt(i) - side * between(dice, 0.3, 1.1), between(dice, ...CRACKS.hairLength) * size, line.width[i]! * 0.5, line.at[i]!);
    }
    return path;
  }

  /** Two cracks and the rim meet here, so nothing can run on from it. */
  private closed(corner: number): boolean {
    const c = this.mesh.corners[corner]!, cuts = c.sides.filter(k => this.mesh.sides[k]!.cut).length;
    return cuts > 1 || c.sides.some(k => glassBeside(this.mesh, this.mesh.sides[k]!) === 1);
  }

  private record(path: number[], width: number, length: number, begins: number): CrackLine {
    const points = path.map((i): Point => [this.mesh.corners[i]!.x, this.mesh.corners[i]!.y]);
    const seconds = CRACKS.seconds * Math.min(1, 0.35 + length / this.size), line: CrackLine = { mark: this.marks, points, at: [], width: [], hair: false };
    points.forEach((_, i) => {
      const u = i / (points.length - 1);
      line.at.push(begins + seconds * (1 - Math.sqrt(1 - u * 0.999)));
      line.width.push(width * (1 - 0.7 * u));
    });
    this.lines.push(line);
    return line;
  }

  private hair(from: Point, heading: number, length: number, width: number, begins: number): void {
    const points = wander(this.dice, this.region, from, heading, length, this.size, this.mesh.spacing * 0.55), n = points.length - 1;
    if (n < 1) return;
    this.lines.push({
      mark: this.marks, points, hair: true,
      at: points.map((_, i) => begins + (0.03 * i) / n), width: points.map((_, i) => width * (1 - i / n)),
    });
  }

  /** The last blow: every crack runs on to an edge, rings join the spokes near the hit, and nothing big is left whole. */
  private shatter(at: Point, around: number, spokes: number[][]): void {
    for (let turn = 0; turn < 4 && this.tips.length; turn++) {
      const tips = this.tips;
      this.tips = [];
      for (const t of tips) this.run(t, this.size * 1.5, 2);
    }
    this.rings(at, around, spokes);
    // a cut only ever parts a group, so one with the same first cell and as many cells hasn't changed
    const known = new Map<string, number>(), sized = () => connected(this.mesh).map(g => {
      const key = `${g[0]} ${g.length}`, area = known.get(key) ?? areaOf(outlineOf(this.mesh, g));
      known.set(key, area);
      return [g, area] as const;
    });
    let groups = sized();
    const whole = groups.reduce((s, [, area]) => s + (area > 1 ? area : 0), 0);
    for (let i = 0; i < 14; i++) {
      const [group, area] = groups.reduce((most, g) => (g[1] > most[1] ? g : most), [[], 0] as readonly [number[], number]);
      if (area < whole * CRACKS.biggest) break;
      this.split(group, groups.length);
      groups = sized();
    }
  }

  private rings(at: Point, around: number, spokes: number[][]): void {
    const { mesh, dice } = this, far = (c: number) => Math.hypot(mesh.corners[c]!.x - at[0], mesh.corners[c]!.y - at[1]);
    const angle = (c: number) => Math.atan2(mesh.corners[c]!.y - at[1], mesh.corners[c]!.x - at[0]);
    const sorted = spokes.filter(p => p.length > 1).sort((p, q) => angle(p[1]!) - angle(q[1]!));
    if (sorted.length < 2) return;
    for (const ring of CRACKS.rings) sorted.forEach((spoke, i) => {
      const next = sorted[(i + 1) % sorted.length]!, r = ring * around * between(dice, 0.8, 1.25);
      if (roll(dice) > CRACKS.ringChance) return;
      const a = spoke.find(c => far(c) > r), b = next.find(c => far(c) > r * between(dice, 0.85, 1.2));
      if (a !== undefined && b !== undefined) this.join(a, b);
    });
  }

  private join(a: number, b: number): void {
    const p = this.mesh.corners[a]!, q = this.mesh.corners[b]!, n = Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / (this.mesh.spacing * 0.4));
    const line = Array.from({ length: n + 1 }, (_, i): Point => [p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n]);
    const path = cutAlong(this.mesh, line, a, b);
    if (path.length > 1) this.record(path, 0.6, this.size * 0.3, 0.02);
  }

  /** Cuts one of `before` groups of cells across, from one side of it to the other. */
  private split(group: number[], before: number): void {
    const { mesh, dice } = this, corners = [...new Set(group.flatMap(i => mesh.cells[i]!.corners))];
    const rim = corners.filter(c => isOpen(mesh, c));
    if (rim.length < 4) return;
    const x = group.reduce((t, i) => t + mesh.cells[i]!.x, 0) / group.length, y = group.reduce((t, i) => t + mesh.cells[i]!.y, 0) / group.length;
    for (let i = 0; i < 6; i++) {
      const a = rim[Math.floor(roll(dice) * rim.length)]!, p = mesh.corners[a]!;
      const opposite = (c: number) => (p.x - x) * (mesh.corners[c]!.x - x) + (p.y - y) * (mesh.corners[c]!.y - y);
      this.join(a, rim.reduce((best, c) => (opposite(c) < opposite(best) ? c : best), a));
      if (connected(mesh).length > before) return;
    }
  }
}
