import { HAMMER_LINE } from '../data/room.ts';
import type { Stage } from '../draw/stage.ts';
import type { Point } from '../rules/world.ts';
import { playPlace } from './screen.ts';

/**
 * The player's pointer. Every press is passed on the moment it happens, so a tap between two frames counts. A finger can't
 * hover, so up among the ropes it aims while it is down and the bolt goes when it lifts. With `draw`, a press up there starts a
 * stroke instead, for a finger and a mouse alike, and every move until it lifts is passed on.
 */
export class Hand {
  /** Where the pointer is, or null while it is away. */
  at: Point | null = null;
  /** The player has a finger, which can't hover. */
  touches = matchMedia('(hover: none)').matches;
  /** The finger that is aiming, or the pointer that is drawing, by its id. */
  private aiming: number | null = null;
  /** The pointer that holds the hammer down, and where it is. */
  private holding: { id: number; at: Point } | null = null;

  /** `away` is true while the player is at the window, where this does nothing. */
  constructor(stage: Stage, press: (at: Point) => void, draw: ((at: Point) => void) | null, away: () => boolean) {
    const room = document.querySelector<HTMLElement>('#room')!;
    const follow = (e: PointerEvent): Point => {
      const [x, y] = playPlace(stage, e);
      // One that started up there stays up there, wherever it strays.
      return (this.at = [x, e.pointerId === this.aiming ? Math.min(y, HAMMER_LINE - 1) : y]);
    };
    for (const type of ['pointermove', 'pointerdown'] as const) room.addEventListener(type, e => { this.touches = e.pointerType === 'touch'; });
    room.addEventListener('pointermove', e => {
      if (away()) return this.leave(e);
      if (e.pointerId === this.holding?.id) this.holding.at = playPlace(stage, e);
      if (this.aiming !== null && e.pointerId !== this.aiming) return;
      const at = follow(e);
      if (this.aiming !== null) draw?.(at);
    });
    room.addEventListener('pointerdown', e => {
      if (e.button !== 0 || away()) return;
      const at = playPlace(stage, e);
      if ((e.pointerType !== 'touch' && !draw) || at[1] >= HAMMER_LINE) {
        if (this.aiming === null) this.at = at;
        if (at[1] >= HAMMER_LINE) this.holding = { id: e.pointerId, at };
        press(at);
      } else if (this.aiming === null) {
        this.aiming = e.pointerId;
        this.at = at;
        if (draw) press(at);
      }
    });
    room.addEventListener('pointerup', e => {
      this.letGo(e);
      if (e.pointerId === this.aiming) {
        (draw ?? press)(follow(e));
        this.aiming = null;
      }
      if (e.pointerType === 'touch') this.leave(e);
    });
    room.addEventListener('pointercancel', e => this.leave(e));
    room.addEventListener('pointerleave', e => this.leave(e));
    room.addEventListener('contextmenu', e => e.preventDefault());
    // or the browser takes the end of a drag for a fling, and swallows a tap on a button just after it
    room.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  }

  private letGo(e: PointerEvent): void { if (e.pointerId === this.holding?.id) this.holding = null; }

  private leave(e: PointerEvent): void {
    this.letGo(e);
    if (this.aiming !== null && e.pointerId !== this.aiming) return;
    this.aiming = null;
    this.at = null;
  }

  /** Where the hammer is carried, or null while the pointer is above its reach or away. */
  get hammerAt(): Point | null { return this.at && this.at[1] >= HAMMER_LINE ? this.at : null; }
  /** Where the hammer is held down, or null while it is only carried or strays up among the ropes. */
  get heldAt(): Point | null {
    const at = this.holding?.at;
    return at && at[1] >= HAMMER_LINE ? at : null;
  }
  /** Where the flame is, or null while the pointer is below the ropes or away. */
  get flameAt(): Point | null { return this.at && this.at[1] < HAMMER_LINE ? this.at : null; }
}
