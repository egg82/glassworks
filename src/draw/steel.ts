import { BURNERS } from '../data/room.ts';
import { GRAVITY, STEPS_PER_SECOND } from '../data/motion.ts';
import type { World } from '../rules/world.ts';
import { drawMoving, heapOf } from './balls.ts';
import { poseOf } from './pose.ts';
import type { Props } from './props.ts';

/** Seconds until the first ball of a broken jar is in its place on the wall, and from each to the next. */
const FLIES = 0.3, APART = 0.05;
/** Each ball in the row sits whole until this share of its time is left, and then sinks into its cup. */
const SINKS = 0.45;
/** Seconds that one with no place to go to is seen for. */
const FALLS = 0.6;

/** A ball out of a broken jar. `to` is the burner whose place it takes, if there is one for it. */
interface Spilt { x: number; y: number; vx: number; vy: number; age: number; lasts: number; to: number | null }

/** What is only seen of the steel balls: how they leave the jar, and the row of them that stands for the burners while they last. */
export class Steel {
  private spilt: Spilt[] = [];
  /** How much of each ball in the row shows above its cup, the lowest first. */
  private row: number[] = [];
  private calm: () => boolean;
  /** How many dropped into the row since the last frame. */
  cupped = 0;

  constructor(calm: () => boolean) { this.calm = calm; }

  hear({ events, steel, kit }: World): void {
    for (const e of events) {
      if (e.type !== 'shattered' || !e.glass.balls) continue;
      const calm = this.calm(), empty = steel.left && !calm ? Array.from({ length: kit.burners }, (_, i) => i).filter(i => !this.row[i]).reverse() : [];
      this.spilt = heapOf(poseOf(e.glass, 1)).map(([x, y], i) => {
        const to = empty[i] ?? null, out = x - e.glass.x;
        return { x, y, vx: calm ? 0 : out * 9 + e.glass.vx * 0.3, vy: calm ? 0 : -260 - 60 * i, age: 0, lasts: to === null ? FALLS : FLIES + APART * i, to };
      });
    }
  }

  advance(dt: number, { steel, kit }: World, part: number): void {
    for (const s of this.spilt) s.age += dt;
    this.cupped = steel.left ? this.spilt.filter(s => s.to !== null && s.age >= s.lasts).length : 0;
    this.spilt = this.spilt.filter(s => s.age < s.lasts && (s.to === null || steel.left > 0));
    const left = Math.max(0, steel.left - part) / (kit.balls * STEPS_PER_SECOND) * kit.burners;
    this.row = Array.from({ length: steel.left ? kit.burners : 0 }, (_, i) => (this.spilt.some(s => s.to === i) ? 0 : Math.max(0, Math.min(1, (left - i) / SINKS))));
  }

  /** The row to draw in place of the burners' flames, or null while the burners count bolts. */
  get inPlace(): readonly number[] | null { return this.row.length ? this.row : null; }

  clear(): void {
    this.spilt = [];
    this.row = [];
  }

  /** The balls on their way out of a jar. They fall at first, and then go where they are needed. */
  draw(props: Props): void {
    for (const s of this.spilt) {
      const [x, y] = this.at(s, s.age), [px, py] = this.at(s, s.age - 0.01);
      drawMoving(props, x, y, (x - px) * 100, (y - py) * 100, s.to === null ? Math.min(1, (s.lasts - s.age) / 0.25) : 1);
    }
  }

  private at({ x, y, vx, vy, lasts, to }: Spilt, age: number): [number, number] {
    const fx = x + vx * age, fy = y + vy * age + (this.calm() ? 0 : (GRAVITY * age * age) / 2);
    if (to === null) return [fx, fy];
    const go = Math.max(0, age / lasts) ** 2;
    return [fx + (BURNERS.x - fx) * go, fy + (BURNERS.lowest - to * BURNERS.apart - fy) * go];
  }
}
