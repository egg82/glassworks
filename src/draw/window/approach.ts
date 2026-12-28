import { PLAY, ROSE } from '../../data/room.ts';
import type { Stage } from '../stage.ts';
import { viewFor, type View } from '../view.ts';

/** Seconds the view takes to move in or back. */
const MOVES_FOR = 0.38;
/** What is in sight close up, from top to bottom, and how much wider than the window the picture is at least. */
const CLOSE = { top: 58, bottom: 1318, wide: 2.3 };

function closeUp(width: number, height: number): View {
  const scale = Math.min(height / (CLOSE.bottom - CLOSE.top), width / (ROSE.r * CLOSE.wide));
  return { scale, x: width / 2 - ROSE.x * scale, y: height / 2 - ((CLOSE.top + CLOSE.bottom) / 2) * scale, width, height };
}
const middle = (v: View) => [(v.width / 2 - v.x) / v.scale, (v.height / 2 - v.y) / v.scale] as const;

/** Moves the view between the room and the round window. */
export class Approach {
  close = false;
  /** 0 in the room and 1 at the window. */
  near = 0;
  private moved = -Infinity;
  private painted = true;

  turn(to: boolean, now: number): void {
    if (to === this.close) return;
    this.close = to;
    this.moved = now;
    this.painted = false;
  }

  /** Moves on to this moment. The walls are painted for the room while the view moves, and once more, sharp, when it is close. */
  advance(stage: Stage, now: number, calm: boolean): void {
    const t = calm ? 1 : Math.min(1, (now - this.moved) / MOVES_FOR), k = t * t * (3 - 2 * t);
    this.near = this.close ? k : 1 - k;
    if (this.painted || (this.close && t < 1)) return;
    this.painted = true;
    stage.fit = this.close ? closeUp : viewFor;
    stage.resize(innerWidth, innerHeight, devicePixelRatio || 1);
  }

  /** The view as it stands, part of the way between the two. */
  view({ view: { width, height } }: Stage): View {
    const a = viewFor(width, height), b = closeUp(width, height), k = this.near, scale = a.scale * (b.scale / a.scale) ** k;
    const [ax, ay] = middle(a), [bx, by] = middle(b), x = ax + (bx - ax) * k, y = ay + (by - ay) * k;
    return { scale, x: width / 2 - x * scale, y: height / 2 - y * scale, width, height };
  }

  /** How the finished picture has to be moved to show that view. */
  jolt(stage: Stage): { zoom: number; shake: [number, number] } {
    const v = this.view(stage), [x, y] = middle(v), [bx, by] = middle(stage.view);
    return { zoom: stage.view.scale / v.scale, shake: [x - bx, by - y] };
  }

  /** How far what still hangs has been hoisted out of sight, in play units. */
  static lift(near: number): number { return PLAY.height * near; }
}
