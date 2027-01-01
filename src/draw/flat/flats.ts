import { FLAT_BITS, FLAT_BURSTS, FLAT_GLASS_BITS } from '../../data/flat.ts';
import { GLASS } from '../../data/glass.ts';
import { sheetOf } from '../../rules/breaking/flat.ts';
import { outlineOf } from '../../rules/breaking/mesh.ts';
import type { RuleEvent } from '../../rules/events.ts';
import type { Glass, Plate, Point, World } from '../../rules/world.ts';
import { placeOn, poseOf, type Pose } from '../pose.ts';
import type { Shards } from '../shards.ts';
import type { Stage } from '../stage.ts';
import { burst } from './burst.ts';
import { drawFrame, Frames, sizeOf } from './frame.ts';
import { seenAt, type Lie } from './lie.ts';
import type { Slab, Slabs } from './slabs.ts';

/** How a plate tips over as it falls, which the rules know nothing of, and how far from its place it still is because what it came from had tipped too. */
interface Tips { axis: number; tilt: number; tumble: number; off: Point }

/** The most that a plate's axis leans, and how fast it may tip over, in radians a second. */
const LEANS = 0.4, TUMBLES = 1.6;
/** How fast a plate comes to its place, and how many of the plates that a falling sheet will part into are made for the graphics card in one frame. */
const SETTLES = 8, AHEAD = 2;
/** The bits of a crushed plate: about so many to one, no smaller and no bigger than this, and how hard they fly at least and for each unit of speed. */
const CRUSHED = { many: 14, least: 260, most: 700, push: 200, faster: 0.28 } as const;
/** No crack is newer than this many seconds as the page opens. */
const OLD = 10;
const swing = (by: number) => (Math.random() - 0.5) * 2 * by;
const isFlat = (g: Glass): boolean => GLASS[g.kind].flat !== undefined;

const lieOf = (g: Glass, part: number): Lie => { const { x, y, a } = poseOf(g, part); return { x, y, turn: a, axis: 0, tilt: 0, middle: [0, 0] }; };

const on = (at: Pose) => (x: number, y: number): Point => placeOn(at, x, y);

/** What drawing remembers about flat glass and its frames. Which glass goes, and where it lands, the rules say. */
export class Flats {
  private shards: Shards;
  private now = OLD;
  /** When each blow came. */
  private blows = new WeakMap<Glass, number[]>();
  private tips = new WeakMap<Plate, Tips>();
  private frames = new Frames();
  /** What is on the graphics card, by the glass or the plate's cells it was made from, and after how many blows. */
  private made = new Map<Glass | number[], { slab: Slab; blows: number }>();

  constructor(shards: Shards) { this.shards = shards; }

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type === 'struck') this.struck(e);
      else if (e.type === 'loosed') for (const p of e.plates) this.tips.set(p, { axis: swing(LEANS), tilt: 0, tumble: swing(TUMBLES), off: [0, 0] });
      else if (e.type === 'plateBurst') this.crush(e);
      else if (e.type === 'rackFell' && e.rack.tall) this.frames.add(e.rack, sizeOf(e.rack.half, e.rack.tall));
      else if (e.type === 'shattered' && isFlat(e.glass) && FLAT_BURSTS.includes(e.blow.by)) this.frames.add({ ...e.glass, vx: 0, vy: 0, w: 0 }, GLASS[e.glass.kind].flat!);
    }
  }

  private struck({ glass: g, blow, out }: Extract<RuleEvent, { type: 'struck' }>): void {
    this.blows.set(g, [...this.blows.get(g) ?? [], this.now]);
    const line = outlineOf(sheetOf(g).mesh, out), bits = blow.by === 'glass' ? blow.of && FLAT_GLASS_BITS[blow.of] : FLAT_BITS[blow.by];
    if (line.length && bits) burst(this.shards, g.hue, lieOf(g, 1), [g.vx, g.vy], line, bits.size, [blow.x, blow.y], bits.push);
  }

  private crush({ plate: p, x, y, crushed, into }: Extract<RuleEvent, { type: 'plateBurst' }>): void {
    const lie = this.lie(p, 1), { axis, tilt } = this.tips.get(p)!, line = outlineOf(p.mesh, crushed), { many, least, most, push, faster } = CRUSHED;
    const usual = Math.max(least, Math.min(most, p.area * (crushed.length / p.cells.length) / many));
    if (line.length) burst(this.shards, p.hue, lie, [p.vx * 0.5, -p.vy * 0.1], line, usual, [x, y + 20], push + p.vy * faster, true);
    for (const q of into) {
      const tips: Tips = { axis, tilt, tumble: swing(TUMBLES), off: [0, 0] }, [fx, fy] = seenAt(lie, ...q.middle);
      this.tips.set(q, tips);
      const to = this.lie(q, 1);
      tips.off = [fx - to.x, fy - to.y];
    }
  }

  /** How a plate is seen. Tipped over it is less tall, so it is let down until its foot is where the rules have it. */
  private lie(p: Plate, part: number): Lie {
    const { x, y, a } = poseOf(p, part), { axis, tilt, off } = this.tips.get(p)!, lie: Lie = { x, y, turn: a, axis, tilt, middle: p.middle }, flat = { ...lie, tilt: 0 };
    const foot = (l: Lie) => p.outline.reduce((low, [u, v]) => Math.max(low, seenAt(l, u + p.middle[0], v + p.middle[1])[1]), -Infinity);
    return { ...lie, x: x + off[0], y: y + off[1] + foot(flat) - foot(lie) };
  }

  /** How hard each frame that has just met the floor met it, and where. */
  landed = (): { speed: number; x: number; y: number }[] => this.frames.landed.splice(0);

  advance(dt: number, plates: readonly Plate[]): void {
    this.now += dt;
    this.frames.advance(dt);
    for (const p of plates) {
      const t = this.tips.get(p);
      if (!t || p.waits > 0) continue;
      const left = Math.exp(-dt * SETTLES);
      t.tilt += t.tumble * dt;
      t.off = [t.off[0] * left, t.off[1] * left];
    }
  }

  /** Brings what is on the graphics card up to date. What a sheet will part into is made while it falls, so that the landing is quick. */
  prepare(slabs: Slabs, { glass, plates }: World): void {
    const used = new Set<Glass | number[]>();
    for (const g of glass) {
      if (!isFlat(g)) continue;
      const sheet = sheetOf(g), times = this.blows.get(g) ?? [], { mesh, reached, blows } = sheet;
      used.add(g);
      this.make(slabs, g, blows, () => slabs.make(mesh, mesh.cells.flatMap((c, i) => (c.inside ? [i] : [])), k => { const r = reached.get(k); return r ? (times[r.blow - 1] ?? this.now) + r.after : 0; }));
      const due = g.free ? sheet.foreseen : undefined;
      let ahead = AHEAD;
      for (const cells of due?.groups ?? []) {
        if (!this.made.has(cells) && ahead-- <= 0) break;
        used.add(cells);
        this.make(slabs, cells, 0, () => slabs.make(due!.mesh, cells, () => 0));
      }
    }
    for (const { mesh, cells } of plates) {
      used.add(cells);
      this.make(slabs, cells, 0, () => slabs.make(mesh, cells, () => 0));
    }
    for (const [key, { slab }] of this.made) if (!used.has(key)) {
      slabs.drop(slab);
      this.made.delete(key);
    }
  }

  private make(slabs: Slabs, key: Glass | number[], blows: number, slab: () => Slab): void {
    const was = this.made.get(key);
    if (was?.blows === blows) return;
    if (was) slabs.drop(was.slab);
    this.made.set(key, { slab: slab(), blows });
  }

  /** Draws all of it behind whatever is added next. `loose` adds what has come down. */
  draw(stage: Stage, { glass, racks, plates }: World, part: number, loose: boolean): void {
    const { props } = stage, sheets = glass.filter(isFlat), empty = racks.filter(r => r.tall), falling = loose ? plates : [];
    if (loose) this.frames.draw(props);
    if (sheets.length || falling.length) {
      stage.layer();
      for (const g of sheets) stage.slab(this.made.get(g)!.slab, lieOf(g, part), this.now, g.hue);
      for (const p of falling) stage.slab(this.made.get(p.cells)!.slab, this.lie(p, part), this.now, p.hue);
    }
    for (const g of sheets) drawFrame(props, on(poseOf(g, part)), GLASS[g.kind].flat!, !g.free);
    for (const r of empty) drawFrame(props, on(poseOf(r, part)), sizeOf(r.half, r.tall!), true);
  }

  /** Forgets the frames that lie in the room. */
  clear(): void { this.frames.clear(); }
}
