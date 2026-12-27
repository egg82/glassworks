import { HAMMER_LINE } from '../data/room.ts';
import type { Stage } from '../draw/stage.ts';
import type { Point } from '../rules/world.ts';
import { playPlace } from './screen.ts';

/** The player's pointer. Every press is passed on the moment it happens, so a tap between two frames counts. */
export class Hand {
  private at: Point | null = null;

  constructor(stage: Stage, press: (x: number, y: number) => void) {
    const room = document.querySelector<HTMLElement>('#room')!;
    const follow = (e: PointerEvent) => {
      this.at = playPlace(stage, e);
      room.style.cursor = this.hammerAt ? 'none' : '';
    };
    room.addEventListener('pointermove', follow);
    room.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      follow(e);
      press(...this.at!);
    });
    const gone = () => { this.at = null; };
    room.addEventListener('pointerleave', gone);
    room.addEventListener('pointercancel', gone);
    room.addEventListener('contextmenu', e => e.preventDefault());
  }

  /** Where the hammer is carried, or null while the pointer is above its reach or away. */
  get hammerAt(): Point | null { return this.at && this.at[1] >= HAMMER_LINE ? this.at : null; }
}
