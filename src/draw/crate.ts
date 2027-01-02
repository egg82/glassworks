import { CRATE } from '../data/crate.ts';
import { GRAVITY } from '../data/motion.ts';
import { FLOOR } from '../data/room.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Glass } from '../rules/world.ts';
import { placeOn, type Pose } from './pose.ts';
import type { Props } from './props.ts';
import type { Sparks } from './sparks.ts';

/** New wood, lighter than the racks, and the straw that the bottles are packed in. */
const PINE = [0.62, 0.4, 0.19] as const, SHADE = [0.2, 0.12, 0.06] as const, STRAW = [0.86, 0.64, 0.22] as const;
const { half, tall, board } = CRATE;
/** The boards across its front, by their middles, and half as thick as they are wide. */
const SLATS = [-tall + 13, 2, tall - 11], THICK = 11;
type Line = readonly [x: number, y: number, tx: number, ty: number, r: number];
const FRONT: readonly Line[] = [...SLATS.map((y): Line => [-half, y, half, y, THICK]), ...[-half + 9, half - 9].map((x): Line => [x, -tall - 4, x, tall, board + 1])];
const BACK: readonly Line[] = [-tall + 8, -8, 20, tall - 8].map((y): Line => [-half + 6, y, half - 6, y, 16]);
/** The same number from 0 to 1 for the same place, so that the straw stays where it is. */
const dealt = (i: number) => { const n = Math.sin(i * 127.1) * 43758.5; return n - Math.floor(n); };
const STALKS = Array.from({ length: 64 }, (_, i) => {
  const x = (dealt(i) * 2 - 1) * (half - 16), lean = (dealt(i + 99) - 0.5) * 34, up = 5 + dealt(i + 50) * 17;
  return [x, -tall + 6, x + lean, -tall - up, 1.3 + dealt(i + 7)] as const;
});

const lines = (props: Props, at: Pose, all: readonly Line[], colour: typeof PINE | typeof SHADE | typeof STRAW, kind: 'wood' | 'bar') => {
  for (const [x, y, tx, ty, r] of all) props.bar(...placeOn(at, x, y), ...placeOn(at, tx, ty), r, colour, kind);
};

/** The bottles in a crate, as glass to be drawn where they stand. Every other one is behind the rest. */
export const packedIn = (poses: readonly (readonly [Glass, Pose])[]): (readonly [Glass, Pose])[] => poses.flatMap(([crate, at]) => {
  const all = (crate.packed ?? []).map((g): readonly [Glass, Pose] => { const [x, y] = placeOn(at, g.x, g.y); return [g, { x, y, a: at.a }]; });
  return [...all.filter((_, i) => i % 2), ...all.filter((_, i) => i % 2 === 0)];
});

/** The inside of a crate, behind its bottles. */
export function drawCrateBack(props: Props, at: Pose): void {
  lines(props, at, BACK, SHADE, 'wood');
  lines(props, at, STALKS.filter((_, i) => i % 2), STRAW, 'bar');
}

/** Its front, and the straw that sticks out over the top board. */
export function drawCrateFront(props: Props, at: Pose): void {
  lines(props, at, STALKS.filter((_, i) => i % 2 === 0), STRAW, 'bar');
  lines(props, at, FRONT, PINE, 'wood');
}

interface Bit extends Pose { vx: number; vy: number; w: number; long: number; r: number; straw: boolean; age: number }
/** Seconds that its boards and its straw are seen for, and how much of that they fade in. */
const LASTS = 1.3, FADES = 0.4;
const STRAWS = 46;

/** The boards and the straw of crates that have burst. They are only seen, and are soon gone, so they never look like something to hit. */
export class Crates {
  private bits: Bit[] = [];

  hear(events: RuleEvent[], sparks: Sparks): void {
    for (const e of events) if (e.type === 'unpacked') this.burst(e.crate, sparks);
  }

  private burst(crate: Glass, sparks: Sparks): void {
    const any = (most: number) => (Math.random() * 2 - 1) * most, calm = sparks.calm() ? 0.25 : 1;
    const add = (x: number, y: number, a: number, long: number, r: number, straw: boolean, fast: number) => {
      const [px, py] = placeOn(crate, x, y);
      this.bits.push({ x: px, y: py, a: crate.a + a, vx: crate.vx * 0.3 + ((x / half) * fast + any(160)) * calm, vy: -(180 + Math.random() * fast) * calm, w: any(straw ? 9 : 6) * calm, long, r, straw, age: Math.random() * 0.25 });
    };
    for (const [x, y, tx, ty, r] of FRONT) {
      if (x === tx) add(x, (y + ty) / 2, Math.PI / 2, tall, r, false, 420);
      else for (const side of [-1, 1]) add((side * half) / 2, y, 0, half / 2, r, false, 420);
    }
    for (let i = 0; i < STRAWS; i++) add(any(half), any(tall), any(1.5), 9 + Math.random() * 9, 1.6, true, 560);
    sparks.smoke(crate.x, crate.y + tall * 0.6, 5, 60);
  }

  advance(dt: number): void {
    for (const b of this.bits) {
      b.age += dt;
      // straw floats down
      b.vy += GRAVITY * (b.straw ? 0.45 : 1) * dt;
      if (b.straw) { const slows = Math.exp(-2.2 * dt); b.vx *= slows; b.vy *= slows; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
      if (b.y > FLOOR - b.r && b.vy > 0) { b.y = FLOOR - b.r; b.vy *= -0.2; b.vx *= 0.5; b.w *= 0.3; b.a = Math.round(b.a / Math.PI) * Math.PI; }
    }
    this.bits = this.bits.filter(b => b.age < LASTS);
  }

  draw(props: Props): void {
    for (const b of this.bits) props.bar(...placeOn(b, -b.long, 0), ...placeOn(b, b.long, 0), b.r, b.straw ? STRAW : PINE, b.straw ? 'bar' : 'wood', Math.min(1, (LASTS - b.age) / FADES));
  }

  clear(): void { this.bits = []; }
}
