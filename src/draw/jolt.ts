import { GLASS } from '../data/glass.ts';
import type { RuleEvent } from '../rules/world.ts';

/** What a hard hit does to the picture itself: a moment's freeze, a shake and a small lurch toward the player. */
export class Jolt {
  /** Seconds the room still stands frozen. */
  frozen = 0;
  /** How far the picture is thrown, in play units, and how much of the lurch is left. */
  private shake = 0;
  private lurch = 0;

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type === 'swung' && e.struck.length) {
        this.throw(1.8, 11);
        this.frozen = Math.max(this.frozen, 0.02);
      } else if (e.type === 'land') this.throw(4.9 * Math.min(1, e.speed / 1900), 11);
      else if (e.type === 'shattered') {
        const thick = GLASS[e.glass.kind].class === 'thick', hard = Math.min(1.5, 0.6 + e.blow.speed / 1100);
        this.throw((thick ? 9.2 : 2.2) * hard, 14);
        this.lurch = Math.min(1, this.lurch + (thick ? 0.55 : 0.08));
        if (thick) this.frozen = Math.max(this.frozen, 0.035);
      }
    }
  }

  private throw(by: number, most: number): void { this.shake = Math.max(this.shake, Math.min(most, this.shake + by)); }

  /** `seconds` is real time, which passes while the room is frozen. */
  advance(seconds: number): void {
    this.shake *= Math.exp(-seconds * 12);
    this.lurch *= Math.exp(-seconds * 9);
  }

  /** How the picture is moved for one frame. It is drawn a little larger while it shakes, so no edge shows. */
  view(calm: boolean): { zoom: number; shake: [number, number] } {
    if (calm || this.shake < 0.05) return { zoom: 1 - (calm ? 0 : this.lurch * 0.014), shake: [0, 0] };
    const off = () => (Math.random() - 0.5) * this.shake;
    return { zoom: 1 - this.lurch * 0.014 - Math.min(0.008, this.shake * 0.0026), shake: [off(), off()] };
  }
}
