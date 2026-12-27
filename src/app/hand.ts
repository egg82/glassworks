import { HAMMER_LINE } from '../data/room.ts';
import type { Stage } from '../draw/stage.ts';
import type { Point } from '../rules/world.ts';
import { playPlace } from './screen.ts';

/**
 * The player's pointer. Every press is passed on the moment it happens, so a tap between two frames counts. A finger can't
 * hover, so up among the ropes it aims while it is down and the bolt goes when it lifts.
 */
export class Hand {
  private at: Point | null = null;
  /** The finger that is aiming, by its id. */
  private aiming: number | null = null;

  constructor(stage: Stage, press: (at: Point) => void) {
    const room = document.querySelector<HTMLElement>('#room')!;
    const follow = (e: PointerEvent): Point => {
      const [x, y] = playPlace(stage, e);
      // A finger that started up there keeps aiming, wherever it strays.
      return (this.at = [x, e.pointerId === this.aiming ? Math.min(y, HAMMER_LINE - 1) : y]);
    };
    room.addEventListener('pointermove', e => { if (this.aiming === null || e.pointerId === this.aiming) follow(e); });
    room.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const at = playPlace(stage, e);
      if (e.pointerType !== 'touch' || at[1] >= HAMMER_LINE) {
        if (this.aiming === null) this.at = at;
        press(at);
      } else if (this.aiming === null) {
        this.aiming = e.pointerId;
        this.at = at;
      }
    });
    room.addEventListener('pointerup', e => {
      if (e.pointerId === this.aiming) press(follow(e));
      if (e.pointerType === 'touch') this.leave(e);
    });
    room.addEventListener('pointercancel', e => this.leave(e));
    room.addEventListener('pointerleave', e => this.leave(e));
    room.addEventListener('contextmenu', e => e.preventDefault());
  }

  private leave(e: PointerEvent): void {
    if (this.aiming !== null && e.pointerId !== this.aiming) return;
    this.aiming = null;
    this.at = null;
  }

  /** Where the hammer is carried, or null while the pointer is above its reach or away. */
  get hammerAt(): Point | null { return this.at && this.at[1] >= HAMMER_LINE ? this.at : null; }
  /** Where the flame is, or null while the pointer is below the ropes or away. */
  get flameAt(): Point | null { return this.at && this.at[1] < HAMMER_LINE ? this.at : null; }
}
