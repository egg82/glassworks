import { STILL } from '../../src/data/still.ts';
import { BEAM, FLOOR } from '../../src/data/room.ts';
import { DT, GRAVITY } from '../../src/data/motion.ts';
import { COLOUR, type Props } from '../../src/draw/props.ts';
import { poseOf } from '../../src/draw/pose.ts';
import { tie } from '../../src/rules/hanging/ropes.ts';
import { outlineOf } from '../../src/rules/breaking/mesh.ts';
import type { Point, Rack, World } from '../../src/rules/world.ts';
import { HeldSheet } from './held.ts';
import { burst, seenAt, type Plates } from './plates.ts';
import type { Lie, Slab, Slabs } from './slabs.ts';
import { LANDS, SHEET, WAYS, type Tool } from './ways.ts';

const W = SHEET.width / 2, H = SHEET.height / 2;
if (STILL.left + STILL.right !== SHEET.width) throw new Error('the still has another width now');

/** The sheet in its frame: the rules hang and swing the frame as they do a rack, and this keeps the glass in it. */
export class Pane {
  readonly rack: Rack;
  readonly sheet = new HeldSheet(Math.floor(Math.random() * 2 ** 31), SHEET.width, SHEET.height, SHEET.spacing);
  /** Seconds since it was hung, and when each blow came. */
  now = 0;
  private blows: number[] = [0];
  private slab: Slab | null = null;
  private slabs: Slabs;
  private plates: Plates;
  private hue: number;
  /** Set once the frame has landed: how far it has toppled, and how fast. */
  private topples: { by: number; speed: number } | null = null;

  constructor(world: World, slabs: Slabs, plates: Plates, hue: number) {
    const { x, y, weight } = SHEET, im = 1 / weight, ii = 12 / (weight * (SHEET.width ** 2 + SHEET.height ** 2));
    this.slabs = slabs; this.plates = plates; this.hue = hue;
    this.rack = { id: world.nextId++, x, y, a: 0, vx: 0, vy: 0, w: 0, ox: x, oy: y, oa: 0, im, ii, free: false, half: W };
    world.racks.push(this.rack);
    for (const side of [-1, 1]) tie(world, { on: null, x: x + side * W * 0.82, y: BEAM }, { on: this.rack, x: side * W * 0.72, y: -H - SHEET.frame });
    this.cut();
  }

  get fallen(): boolean { return this.topples !== null; }

  /** How it lies, `part` of the way to the next step. It topples back about its foot. */
  lie(part: number): Lie {
    const { x, y, a } = poseOf(this.rack, part), by = this.topples?.by ?? 0;
    return { x, y: y + H * (1 - Math.cos(by)), turn: a, axis: 0, tilt: -by, middle: [0, 0] };
  }

  /** The place on the sheet at a place in the room. */
  private onSheet(x: number, y: number): Point {
    const { x: mx, y: my, a } = this.rack, c = Math.cos(a), s = Math.sin(a);
    return [(x - mx) * c + (y - my) * s, (y - my) * c - (x - mx) * s];
  }

  /** Something meets it here. Returns whether there was glass to meet. */
  hit(tool: Tool, x: number, y: number, shards: Parameters<typeof burst>[0]): boolean {
    const at = this.onSheet(x, y), { mesh } = this.sheet, how = WAYS[tool];
    if (this.fallen || !this.sheet.inside(...at) || !mesh.cells.some(c => c.inside && Math.hypot(c.x - at[0], c.y - at[1]) < SHEET.spacing)) return false;
    const { rack } = this, kick = { ball: 14, jar: 60, hammer: 45 }[tool], out = this.sheet.hit(at, how);
    this.blows.push(this.now);
    burst(shards, this.hue, this.lie(1), [rack.vx, rack.vy], outlineOf(mesh, out), how.bits, [x, y], how.push);
    rack.vx += (at[0] > 0 ? -1 : 1) * kick * 0.5; rack.vy -= kick * 0.4; rack.w += (at[0] / W) * kick * 0.006;
    for (const group of this.sheet.fallen()) this.letGo(group, 0.05 + Math.random() * 0.05);
    this.cut();
    return true;
  }

  private letGo(group: number[], wait: number, bursts = Infinity, push = 1): void {
    this.plates.loosen(this.sheet.mesh, group, this.lie(1), this.rack, wait, bursts, push);
    this.sheet.takeOut(group);
  }

  private cut(): void {
    if (this.slab) this.slabs.drop(this.slab);
    const { mesh, reached } = this.sheet, cells = mesh.cells.flatMap((c, i) => (c.inside ? [i] : []));
    this.slab = this.slabs.make(mesh, cells, k => { const r = reached.get(k); return r ? this.blows[r.blow]! + r.after : 0; });
  }

  /** The frame falls by itself once the ropes are gone. Returns true on the step it lands. */
  step(): boolean {
    this.now += DT;
    const { rack: r } = this, t = this.topples;
    if (t) {
      r.ox = r.x; r.oy = r.y; r.oa = r.a;
      r.a *= 0.97;
      t.speed += Math.sin(Math.max(0.05, t.by)) * 9 * DT;
      t.by += t.speed * DT;
      if (t.by > 1.5) { t.by = 1.5; t.speed *= -0.18; }
      return false;
    }
    if (!r.free) return false;
    r.ox = r.x; r.oy = r.y; r.oa = r.a;
    r.vy += GRAVITY * DT; r.x += r.vx * DT; r.y += r.vy * DT; r.a += r.w * DT;
    const low = Math.max(...[-W, W].map(x => seenAt(this.lie(1), x, H + SHEET.frame)[1]));
    if (low < FLOOR) return false;
    r.y -= low - FLOOR;
    return true;
  }

  /** Everything still in it goes at once, in fans of cracks from where it met the floor. */
  land(shards: Parameters<typeof burst>[0]): void {
    const { rack: r, sheet } = this, hard = r.vy;
    for (const x of [-0.74, -0.2, 0.32, 0.8]) {
      const out = sheet.hit([x * W, H - 16], LANDS);
      this.blows.push(this.now);
      if (out.length) burst(shards, this.hue, this.lie(1), [0, 0], outlineOf(sheet.mesh, out), 200, [r.x + x * W, r.y + H], 700);
    }
    r.vx = 0; r.vy = 0; r.w = 0;
    for (const group of sheet.all()) {
      const c = sheet.mesh.cells[group[0]!]!, far = Math.hypot(c.x, c.y - H);
      this.letGo(group, 0.02 + far / 5200, 0.03 + far / 2600 + Math.random() * 0.05, 1 + hard / 600);
    }
    for (const p of this.plates.all) if (Number.isFinite(p.bursts)) { const dx = (p.x - r.x) / W; p.vx += dx * 420 + (Math.random() - 0.5) * 160; p.vy -= Math.random() * 260; }
    this.cut();
    this.topples = { by: 0.02, speed: 0.5 };
  }

  drawGlass(part: number, behind: WebGLTexture): void { if (this.slab?.count) this.slabs.draw(this.slab, this.lie(part), this.now, this.hue, behind); }

  drawFrame(props: Props, part: number): void {
    const lie = this.lie(part), f = SHEET.frame, at = (x: number, y: number) => seenAt(lie, x, y).slice(0, 2) as Point, w = W + f * 0.6, h = H + f * 0.6;
    const corners = [[-w, -h], [w, -h], [w, h], [-w, h]] as const;
    corners.forEach(([x, y], i) => { const [u, v] = corners[(i + 1) % 4]!; props.bar(...at(x, y), ...at(u, v), f, COLOUR.iron); });
    for (const [x, y] of corners) props.disc(...at(x, y), f * 1.5, COLOUR.iron);
    if (!this.fallen) for (const side of [-1, 1]) props.disc(...at(side * W * 0.72, -H - f), 9, COLOUR.brass, 1);
  }
}
