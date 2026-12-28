import type { KindName } from '../../src/data/glass.ts';
import { cutAlong } from '../../src/rules/breaking/run.ts';
import { buildMesh, connected, glassBeside, isOpen, nearestCorner, outlineOf, type Mesh, type Region } from '../../src/rules/breaking/mesh.ts';
import { areaOf, type CrackLine, type Piece } from '../../src/rules/breaking/sheet.ts';
import { PROFILES } from '../../src/rules/moving/profile.ts';
import { SHAPES } from '../../src/rules/moving/shape.ts';
import { between, roll, type Dice } from '../../src/rules/random.ts';
import type { Mark, Point } from '../../src/rules/world.ts';

/**
 * How each kind breaks here. `rays` cracks run out from a blow that shatters it. `snaps` is how often the strips between them break
 * across. `foot` is the share of its height that stays in one piece. `staves` cracks run the whole length of a tube. `bits` is how
 * many bits the whole of it would burst into.
 */
interface Break { cells: number; crushed: number; rays: number; between: boolean; snaps: readonly [number, number]; foot: number; staves: number; bits: number }
const THIN: Break = { cells: 19, crushed: 1.9, rays: 15, between: true, snaps: [1, 2.6], foot: 0, staves: 0, bits: 66 };
const FOOTED: Break = { cells: 16, crushed: 1.7, rays: 10, between: false, snaps: [0.6, 1.8], foot: 0.2, staves: 0, bits: 30 };
const TUBE: Break = { cells: 17, crushed: 1.5, rays: 5, between: false, snaps: [0.3, 1.2], foot: 0, staves: 7, bits: 16 };
export const REAL: Partial<Record<KindName, Break>> = {
  flask: THIN, float: THIN, bottleNeck: THIN, chimneyRing: THIN, bottle: FOOTED, bottleBody: FOOTED, chimney: TUBE, chimneyBody: TUBE,
};

/** `foot` is the thick bottom of a bottle, which stays whole. */
export interface RealPiece extends Piece { foot: boolean }
interface Ray { heading: number; corners: number[] }

/** Cracks as they run in real glass: straight along the curved wall, so they bend in the picture as the wall turns away. */
export class RealSheet {
  readonly lines: CrackLine[] = [];
  readonly size: number;
  private how: Break;
  private mesh: Mesh;
  private dice: Dice;
  private region: Region;
  /** How wide the piece is at a height, from its axis. */
  private wide: (y: number) => number;
  /** Cracks stop here, where the thick foot begins. */
  private floor: number;
  private marks = 0;

  constructor(kind: KindName, seed: number) {
    const p = PROFILES[kind], [, middle] = SHAPES[kind].middle, top = p.top - middle, bottom = p.foot - middle;
    this.how = REAL[kind]!;
    this.dice = { state: seed };
    this.wide = y => p.radius(Math.max(p.top, Math.min(p.foot, y + middle)));
    this.region = { left: -p.widest, right: p.widest, top, bottom, inside: (x, y) => Math.abs(x) < p.radius(y + middle) };
    this.floor = bottom - (bottom - top) * this.how.foot;
    let area = 0;
    for (let y = top; y < bottom; y++) area += 2 * this.wide(y);
    this.size = Math.sqrt(area);
    this.mesh = buildMesh(this.dice, this.region, this.size / this.how.cells);
  }

  hit(mark: Mark): void {
    const { dice, how, size } = this, force = Math.max(0, Math.min(1, (mark.force - 0.42) / 0.58));
    const y = Math.max(this.region.top + 6, Math.min(this.floor - 8, mark.y)), w = this.wide(y) * 0.86, at: Point = [Math.max(-w, Math.min(w, mark.x)), y];
    // what goes right through the piece is cut first, so the cracks from the hit run into it and stop
    if (mark.shatters && how.foot) this.ring(this.floor);
    const staff = mark.shatters && how.staves ? this.lengthwise() : [];
    const count = mark.shatters ? how.rays : Math.round(3 + 3 * force), first = roll(dice) * Math.PI * 2, crushed = this.crush(at, (mark.shatters ? 1 : 0.6) * how.crushed);
    const rays = Array.from({ length: count }, (_, i): Ray => {
      const heading = first + ((i + (roll(dice) - 0.5) * 0.55) / count) * Math.PI * 2, reach = mark.shatters ? Infinity : size * (0.35 + 0.5 * force) * between(dice, 0.5, 1.4);
      return { heading, corners: this.ray(at, heading, this.outermost(crushed, at, heading), reach) };
    }).filter(r => r.corners.length > 1);
    if (mark.shatters) {
      this.snapStaves(staff);
      this.across(how.between ? this.filled(at, rays) : rays);
    }
    this.marks++;
  }

  pieces(): RealPiece[] {
    const groups = connected(this.mesh), low = groups.map(group => group.filter(i => this.mesh.cells[i]!.y > this.floor).length), most = Math.max(...low);
    return groups.map((group, i) => {
      const outline = outlineOf(this.mesh, group);
      return { outline, area: areaOf(outline), foot: this.how.foot > 0 && low[i] === most };
    }).filter(p => p.outline.length > 2 && p.area > 1);
  }

  /** Crushes the glass right at the hit, and returns the corners of what was crushed. */
  private crush([x, y]: Point, cells: number): number[] {
    const { mesh } = this, out = new Set([nearestCorner(mesh, x, y)]);
    for (const cell of mesh.cells) {
      if (!cell.inside || Math.hypot(cell.x - x, cell.y - y) > cells * mesh.spacing) continue;
      for (const k of cell.sides) if (glassBeside(mesh, mesh.sides[k]!)) {
        if (!mesh.sides[k]!.cut) this.show([mesh.sides[k]!.a, mesh.sides[k]!.b], 0.4, true);
        mesh.sides[k]!.cut = true;
      }
      for (const c of cell.corners) out.add(c);
    }
    return [...out];
  }

  private outermost(corners: number[], [x, y]: Point, heading: number): number {
    const ux = Math.sin(heading), uy = Math.cos(heading), out = (c: number) => { const p = this.mesh.corners[c]!, dx = p.x - x, dy = p.y - y; return dx * ux + dy * uy - 0.8 * Math.abs(dx * uy - dy * ux); };
    return corners.reduce((best, c) => (out(c) > out(best) ? c : best));
  }

  /**
   * The straightest way along the wall from a place: it holds its angle to the axis as the wall widens and narrows, and ends where
   * the wall turns out of sight. `heading` is 0 straight down.
   */
  private along([x, y]: Point, heading: number, reach: number): Point[] {
    const step = this.mesh.spacing * 0.4, out: Point[] = [[x, y]], hold = this.wide(y) * Math.sin(heading);
    let turn = Math.asin(Math.max(-1, Math.min(1, x / this.wide(y)))), down = Math.cos(heading) < 0 ? -1 : 1, h = y;
    for (let gone = 0; gone < reach && gone < this.size * 4; gone += step) {
      const w = Math.max(3, this.wide(h)), s = hold / w;
      if (Math.abs(s) >= 0.995) down = -down;
      const across = Math.max(-0.995, Math.min(0.995, s)), slope = (this.wide(h + 1) - this.wide(h - 1)) / 2;
      h += (down * Math.sqrt(1 - across * across) * step) / Math.hypot(1, slope);
      turn += (across * step) / w;
      const px = this.wide(h) * Math.sin(turn);
      out.push([px, h]);
      if (Math.abs(turn) > Math.PI / 2 || h < this.region.top || h > this.floor) {
        // and on a little past the edge, so it surely gets there
        const side = Math.abs(turn) > 1.2 ? Math.sign(turn) : 0;
        for (let k = 1; k < 5; k++) out.push([px + side * k * step, h + (side ? 0 : down * k * step)]);
        break;
      }
    }
    return out;
  }

  private ray(at: Point, heading: number, start: number, reach: number): number[] {
    const c = this.mesh.corners[start]!, far = Math.hypot(c.x - at[0], c.y - at[1]);
    return this.cut([[c.x, c.y], ...this.along(at, heading, reach).filter(([x, y]) => Math.hypot(x - at[0], y - at[1]) > far)], start, undefined, 1);
  }

  /** Where the strips have grown wide, another crack starts from the side of one and runs on between the two. */
  private filled(at: Point, rays: Ray[]): Ray[] {
    return rays.flatMap((r, i) => {
      const next = rays[(i + 1) % rays.length]!, gap = (next.heading - r.heading + Math.PI * 4) % (Math.PI * 2), from = r.corners[Math.floor(r.corners.length * between(this.dice, 0.3, 0.55))]!;
      if (r.corners.length < 9 || gap > 1.2) return [r];
      const heading = r.heading + gap * between(this.dice, 0.4, 0.6), corners = this.ray(at, heading, from, Infinity);
      return corners.length > 1 ? [r, { heading, corners }] : [r];
    });
  }

  /** The long strips bend and snap across, most often far from the hit, never two at one height. */
  private across(rays: Ray[]): void {
    rays.forEach((r, i) => {
      const next = rays[(i + 1) % rays.length]!, times = Math.floor(between(this.dice, ...this.how.snaps) + roll(this.dice) * 0.5);
      for (let k = 0; k < times; k++) {
        const f = (k + between(this.dice, 0.35, 1)) / times;
        this.join(r.corners[Math.floor(f * (r.corners.length - 1))]!, next.corners[Math.floor(Math.min(1, f * between(this.dice, 0.75, 1.25)) * (next.corners.length - 1))]!);
      }
    });
  }

  /** Cracks down the whole length of a tube, as when it is crushed. For a lamp chimney this is a guess. */
  private lengthwise(): Ray[] {
    const { staves } = this.how, { top, bottom } = this.region, staff: Ray[] = [];
    for (let i = 0; i < staves; i++) {
      const turn = ((i + 0.5 + (roll(this.dice) - 0.5) * 0.6) / staves - 0.5) * Math.PI * 0.94, lean = (roll(this.dice) - 0.5) * 0.3, line: Point[] = [];
      for (let y = top + 1; y < bottom + this.mesh.spacing * 1.5; y += this.mesh.spacing * 0.4) line.push([this.wide(y) * Math.sin(turn + (lean * (y - top)) / (bottom - top)), y]);
      const corners = this.through(line, 0.9);
      if (corners.length > 1) staff.push({ heading: turn, corners });
    }
    return staff;
  }

  private snapStaves(staff: Ray[]): void {
    for (let i = 0; i + 1 < staff.length; i++) if (roll(this.dice) < 0.75) {
      const f = between(this.dice, 0.25, 0.8), a = staff[i]!.corners, b = staff[i + 1]!.corners;
      this.join(a[Math.floor(f * a.length)]!, b[Math.floor(Math.min(0.95, f + (roll(this.dice) - 0.5) * 0.25) * b.length)]!);
    }
  }

  /** A crack right round it, bowed as a level line round something round is, seen from a little above. */
  private ring(y: number): void {
    const w = this.wide(y), line = Array.from({ length: 41 }, (_, i): Point => { const x = (i / 20 - 1) * w; return [x, y + Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) * w * 0.12 + (roll(this.dice) - 0.5) * 3]; });
    this.through(line, 0.8);
  }

  private join(a: number, b: number): void {
    const p = this.mesh.corners[a], q = this.mesh.corners[b];
    if (!p || !q || a === b) return;
    const n = Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / (this.mesh.spacing * 0.4)) || 1;
    this.cut(Array.from({ length: n + 1 }, (_, i): Point => [p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n]), a, b, 0.6);
  }

  /** Cuts from edge to edge, and carries on past any crack in the way. */
  private through(line: Point[], width: number): number[] {
    const { mesh } = this, all: number[] = [], near = (from: number, [x, y]: Point) => Math.hypot(mesh.corners[from]!.x - x, mesh.corners[from]!.y - y);
    let left = line, start = this.edgeBy(line[0]!);
    for (let i = 0; i < 8 && left.length > 2; i++) {
      const path = this.cut(left, start, undefined, width);
      if (path.length < 2) { left = left.slice(2); start = this.edgeBy(left[0] ?? line[0]!); continue; }
      all.push(...path);
      start = path.at(-1)!;
      const at = left.reduce((best, p, k) => (near(start, p) < near(start, left[best]!) ? k : best), 0);
      left = left.slice(Math.max(1, at));
    }
    return all;
  }

  /** The nearest corner on an edge or a crack, with whole glass beyond it for a crack to set off into. */
  private edgeBy([x, y]: Point): number {
    let best = -1, least = Infinity;
    this.mesh.corners.forEach((c, i) => {
      const d = (c.x - x) ** 2 + (c.y - y) ** 2;
      if (d < least && isOpen(this.mesh, i) && c.sides.some(k => !this.mesh.sides[k]!.cut && glassBeside(this.mesh, this.mesh.sides[k]!) === 2)) { least = d; best = i; }
    });
    return best;
  }

  private cut(line: Point[], start: number, end: number | undefined, width: number): number[] {
    if (line.length < 2) return [];
    const path = cutAlong(this.mesh, line, start, end);
    if (path.length > 1) this.show(path, width, false);
    return path;
  }

  private show(path: number[], width: number, hair: boolean): void {
    const points = path.map((c): Point => [this.mesh.corners[c]!.x, this.mesh.corners[c]!.y]), n = points.length - 1;
    this.lines.push({ mark: this.marks, points, hair, at: points.map((_, i) => 0.06 * (i / n)), width: points.map((_, i) => width * (1 - (0.6 * i) / n)) });
  }
}
