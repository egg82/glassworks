import { GLASS } from '../data/glass.ts';
import type { RuleEvent } from '../rules/world.ts';

/** A ring that bends the picture as it goes out from a break, and the seconds since. */
interface Wave { x: number; y: number; size: number; age: number }

/** Play units a ring goes out in a second, and the seconds it lasts. */
const WAVE_SPEED = 950, WAVE_LASTS = 0.7;
/** The last pass has room for this many rings. */
const MOST_WAVES = 4;

/** What a hard hit does to the picture itself: a moment's freeze, a shake, a small lurch toward the player and a ripple. */
export class Jolt {
  /** Seconds the room still stands frozen. */
  frozen = 0;
  /** How far the picture is thrown, in play units, and how much of the lurch is left. */
  private shake = 0;
  private lurch = 0;
  private waves: Wave[] = [];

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
        this.waves.push({ x: e.glass.x, y: e.glass.y, size: (thick ? 17 : 5) * hard, age: 0 });
        if (this.waves.length > MOST_WAVES) this.waves.shift();
      }
    }
  }

  private throw(by: number, most: number): void { this.shake = Math.max(this.shake, Math.min(most, this.shake + by)); }

  /** `seconds` is real time, which passes while the room is frozen. */
  advance(seconds: number): void {
    this.shake *= Math.exp(-seconds * 12);
    this.lurch *= Math.exp(-seconds * 9);
    for (const w of this.waves) w.age += seconds;
    this.waves = this.waves.filter(w => w.age < WAVE_LASTS);
  }

  /** How the picture is moved for one frame. It is drawn a little larger while it shakes, so no edge shows. */
  view(calm: boolean): { zoom: number; shake: [number, number]; waves?: number[] } {
    if (calm) return { zoom: 1, shake: [0, 0] };
    const waves = this.rings();
    if (this.shake < 0.05) return { zoom: 1 - this.lurch * 0.014, shake: [0, 0], waves };
    const off = () => (Math.random() - 0.5) * this.shake;
    return { zoom: 1 - this.lurch * 0.014 - Math.min(0.008, this.shake * 0.0026), shake: [off(), off()], waves };
  }

  /** Four numbers to a ring: its middle, how far out it is, and how hard it bends, which dies away. */
  private rings(): number[] {
    const out = new Array<number>(MOST_WAVES * 4).fill(0);
    this.waves.forEach((w, i) => out.splice(i * 4, 4, w.x, w.y, w.age * WAVE_SPEED, w.size * (1 - w.age / WAVE_LASTS) ** 2));
    return out;
  }
}
