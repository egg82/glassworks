import { FLOOR, PLAY } from '../../src/data/room.ts';
import { GRAVITY } from '../../src/data/motion.ts';
import type { Props } from '../../src/draw/props.ts';
import type { Vessels } from '../../src/draw/vessels.ts';
import type { Glass, Point } from '../../src/rules/world.ts';

/** Seconds from the hand to the sheet, and how much bigger a thing looks as it leaves the hand. */
const FLIGHT = { ball: 0.11, jar: 0.2 } as const, NEAR = 2.4, BALL = 17;
const STEEL = [0.3, 0.31, 0.33] as const;

interface Thrown { jar: Glass | null; from: Point; to: Point; flown: number }
/** A ball that went through, on its way down behind the sheet. */
interface Through { x: number; y: number; vx: number; vy: number; size: number }

/** What is thrown at the sheet from where the player stands. */
export class Throws {
  arrives: (jar: Glass | null, x: number, y: number) => void = () => {};
  /** A ball met the floor this fast. */
  lands: (speed: number, x: number, y: number) => void = () => {};
  private flying: Thrown[] = [];
  private behind: Through[] = [];

  throw(x: number, y: number, jar: Glass | null): void {
    this.flying.push({ jar, from: [x + (PLAY.width / 2 - x) * 0.5 + 90, PLAY.height + 120], to: [x, y], flown: 0 });
  }

  goOn(x: number, y: number): void { this.behind.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -120, size: 1 }); }

  advance(dt: number): void {
    this.flying = this.flying.filter(t => {
      t.flown += dt / (t.jar ? FLIGHT.jar : FLIGHT.ball);
      if (t.flown < 1) return true;
      this.arrives(t.jar, ...t.to);
      return false;
    });
    for (const b of this.behind) {
      const floor = FLOOR - 26;
      b.vy += GRAVITY * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.size = Math.max(0.78, b.size - dt * 0.8);
      if (b.y < floor) continue;
      if (b.vy > 90) this.lands(b.vy, b.x, b.y);
      b.y = floor; b.vy *= b.vy > 90 ? -0.24 : 0; b.vx *= 0.97;
    }
  }

  drawBehind(props: Props): void { for (const b of this.behind) props.disc(b.x, b.y, BALL * b.size, STEEL); }

  draw(props: Props, vessels: Vessels): void {
    for (const { jar, from, to, flown: t } of this.flying) {
      const near = 1 / (1 / NEAR + (1 - 1 / NEAR) * t), k = (1 / near - 1 / NEAR) / (1 - 1 / NEAR), lift = Math.sin(t * Math.PI) * 60;
      const x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k - lift;
      if (jar) vessels.whole(jar, { x, y, a: (1 - t) * 1.6 + jar.a, size: near });
      else props.disc(x, y, BALL * near, STEEL);
    }
  }

  jars = (): Glass[] => this.flying.flatMap(t => (t.jar ? [t.jar] : []));
  clear(): void { this.flying = []; this.behind = []; }
}
