import { GLASS } from '../../data/glass.ts';
import { DT, GRAVITY } from '../../data/motion.ts';
import { FLOOR } from '../../data/room.ts';
import type { Mass, Point } from '../../rules/world.ts';
import { COLOUR, type Props } from '../props.ts';
import { placeOn } from '../pose.ts';

/** How wide and high the glass in a frame is, and how wide the iron round it. */
export type Size = Pick<NonNullable<(typeof GLASS)['sheet']['flat']>, 'width' | 'height' | 'frame'>;
/** How far out its lugs are, as a share of half its width. */
const LUGS = 0.72;

/** The iron frame of a sheet, each place on it where it is `seen`. It has `lugs` where its ropes are tied, while it hangs. */
export function drawFrame(props: Props, seen: (x: number, y: number) => Point, { width, height, frame: f }: Size, lugs: boolean): void {
  const W = width / 2, H = height / 2, w = W + f * 0.6, h = H + f * 0.6;
  const corners = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => seen(x!, y!));
  corners.forEach((p, i) => props.bar(...p, ...corners[(i + 1) % 4]!, f, COLOUR.iron));
  for (const p of corners) props.disc(...p, f * 1.5, COLOUR.iron);
  if (lugs) for (const side of [-1, 1]) props.disc(...seen(side * W * LUGS, -H - f), 9, COLOUR.brass, 1);
}

/** The iron of an empty frame is as wide as round a sheet. */
const IRON = GLASS.sheet.flat!.frame;
/** The size of an empty frame that reaches this far to each side, and up and down. */
export const sizeOf = (half: number, tall: number): Size => ({ width: 2 * (half - IRON), height: 2 * (tall - IRON), frame: IRON });

/** A frame that nothing holds: how it moves, and once it has landed how far it has toppled back about its foot, and how fast it does. */
interface Loose { x: number; y: number; a: number; vx: number; vy: number; w: number; size: Size; topples: { by: number; speed: number } | null }
/** It topples as if it were leant back this far at the start and went this fast, then faster by this much; it comes to lie this far over, and keeps this share of its speed there. */
const TOPPLES = { from: 0.02, speed: 0.5, pulls: 9, least: 0.05, lies: 1.5, rebounds: 0.18 } as const;

/** Where the room's lines meet far off, and how far back a thing is that looks half as big. */
const MEETS: Point = [1230, 560], DEEP = 2400;

/** Frames that have come down. They lie where they fell until the room is hung again. */
export class Frames {
  private all: Loose[] = [];
  private owed = 0;
  /** How hard each met the floor, until somebody takes it. */
  readonly landed: { speed: number; x: number; y: number }[] = [];

  add({ x, y, a, vx, vy, w }: Pick<Mass, 'x' | 'y' | 'a' | 'vx' | 'vy' | 'w'>, size: Size): void { this.all.push({ x, y, a, vx, vy, w, size, topples: null }); }

  /** Where a place on it is seen. It topples back about its foot, and what lies farther back is nearer to the place where the room's lines meet. */
  private seen({ topples, size: { height, frame }, ...at }: Loose, x: number, y: number): Point {
    const by = topples?.by ?? 0, foot = height / 2 + frame, up = foot - y, [u, v] = placeOn(at, x, foot - up * Math.cos(by)), near = DEEP / (DEEP + up * Math.sin(by));
    return [MEETS[0] + (u - MEETS[0]) * near, MEETS[1] + (v - MEETS[1]) * near];
  }

  advance(dt: number): void {
    if (!this.all.length) return;
    for (this.owed += dt; this.owed >= DT; this.owed -= DT) for (const f of this.all) this.step(f);
  }

  private step(f: Loose): void {
    const t = f.topples;
    if (t) {
      f.a *= 0.97;
      t.speed += Math.sin(Math.max(TOPPLES.least, t.by)) * TOPPLES.pulls * DT;
      t.by += t.speed * DT;
      if (t.by > TOPPLES.lies) { t.by = TOPPLES.lies; t.speed *= -TOPPLES.rebounds; }
      return;
    }
    f.vy += GRAVITY * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.a += f.w * DT;
    const { size: { width, height, frame }, ...at } = f, low = Math.max(...[-width / 2, width / 2].map(x => placeOn(at, x, height / 2 + frame)[1]));
    if (low < FLOOR) return;
    f.y -= low - FLOOR;
    f.topples = { by: TOPPLES.from, speed: TOPPLES.speed };
    this.landed.push({ speed: f.vy, x: f.x, y: FLOOR });
  }

  draw(props: Props): void { for (const f of this.all) drawFrame(props, (x, y) => this.seen(f, x, y), f.size, false); }
  clear(): void { this.all = []; }
}
