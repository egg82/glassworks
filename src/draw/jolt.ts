import { GLASS } from '../data/glass.ts';
import type { RuleEvent } from '../rules/events.ts';

/** A ring that bends the picture as it goes out from a break, and the seconds since. */
interface Wave { x: number; y: number; size: number; age: number }

/** Play units a ring goes out in a second, and the seconds it lasts. */
const WAVE_SPEED = 950, WAVE_LASTS = 0.7;
/** The last pass has room for this many rings. */
const MOST_WAVES = 4;
/** The room slows when this many hung pieces have gone in one chain, and for how many seconds. Parts and debris don't count. */
const SLOW_AT = 5, SLOW_FOR = 0.42;

/** How far a blow of the hammer throws the picture, and the seconds it freezes the room, with the plain head and with a bigger one. */
const BLOW = { plain: { throws: 1.8, freezes: 0.02 }, heavy: { throws: 3.4, freezes: 0.035 } } as const;

/** What a hard hit does to the picture itself: a moment's freeze, a shake, a small lurch toward the player and a ripple. A long chain slows the room. */
export class Jolt {
  /** Seconds the room still stands frozen. */
  frozen = 0;
  /** Seconds of slow motion still to come. */
  slow = 0;
  /** This room has had its slow motion. */
  private slowed = false;
  /** Hung pieces gone in the chain so far. */
  private gone = 0;
  /** How far the picture is thrown, in play units, and how much of the lurch is left. */
  private shake = 0;
  private lurch = 0;
  private waves: Wave[] = [];

  /** `head` is how big the hammer's head is, from the kit. */
  hear(events: RuleEvent[], head: number): void {
    const { throws, freezes } = head > 1 ? BLOW.heavy : BLOW.plain;
    for (const e of events) {
      if (e.type === 'swung' && e.struck.length) {
        this.throw(throws, 11);
        this.frozen = Math.max(this.frozen, freezes);
      } else if (e.type === 'land') this.throw(4.9 * Math.min(1, e.speed / 1900), 11);
      else if (e.type === 'shattered') {
        // a snowflake is too small to move the picture: a shake says that something heavy came down
        if (!GLASS[e.glass.kind].goesOff) {
          const thick = GLASS[e.glass.kind].class === 'thick', hard = Math.min(1.5, 0.6 + e.blow.speed / 1100);
          this.throw((thick ? 9.2 : 2.2) * hard, 14);
          this.lurch = Math.min(1, this.lurch + (thick ? 0.55 : 0.08));
          if (thick) this.frozen = Math.max(this.frozen, 0.035);
          this.waves.push({ x: e.glass.x, y: e.glass.y, size: (thick ? 17 : 5) * hard, age: 0 });
          if (this.waves.length > MOST_WAVES) this.waves.shift();
        }
        this.gone = (e.chain === 1 ? 0 : this.gone) + Number(e.counts);
        if (this.gone >= SLOW_AT && !this.slowed) {
          this.slowed = true;
          this.slow = SLOW_FOR;
        }
      }
    }
  }

  /** A bang that isn't the rules' doing, as hard as a large piece that breaks. */
  bang(x: number, y: number): void {
    this.throw(9, 14);
    this.lurch = Math.min(1, this.lurch + 0.55);
    this.waves.push({ x, y, size: 17, age: 0 });
  }

  private throw(by: number, most: number): void { this.shake = Math.max(this.shake, Math.min(most, this.shake + by)); }

  /** A new room is hung, which may be slowed again. */
  hang(): void {
    this.slow = 0;
    this.slowed = false;
  }

  /** `seconds` is real time, which passes while the room is frozen. Slow motion waits for the freeze to end. */
  advance(seconds: number): void {
    const free = Math.max(0, seconds - this.frozen);
    this.frozen = Math.max(0, this.frozen - seconds);
    this.slow = Math.max(0, this.slow - free);
    this.shake *= Math.exp(-seconds * 12);
    this.lurch *= Math.exp(-seconds * 9);
    for (const w of this.waves) w.age += seconds;
    this.waves = this.waves.filter(w => w.age < WAVE_LASTS);
  }

  /** How the picture is moved for one frame, by a `share` of what it was thrown. It is drawn a little larger while it shakes, so no edge shows. */
  view(calm: boolean, share = 1): { zoom: number; shake: [number, number]; waves?: number[] } {
    if (calm || !share) return { zoom: 1, shake: [0, 0] };
    const waves = this.rings(share), shake = this.shake * share, lurch = this.lurch * share;
    if (shake < 0.05) return { zoom: 1 - lurch * 0.014, shake: [0, 0], waves };
    const off = () => (Math.random() - 0.5) * shake;
    return { zoom: 1 - lurch * 0.014 - Math.min(0.008, shake * 0.0026), shake: [off(), off()], waves };
  }

  /** Four numbers to a ring: its middle, how far out it is, and how hard it bends, which dies away. */
  private rings(share: number): number[] {
    const out = new Array<number>(MOST_WAVES * 4).fill(0);
    this.waves.forEach((w, i) => out.splice(i * 4, 4, w.x, w.y, w.age * WAVE_SPEED, share * w.size * (1 - w.age / WAVE_LASTS) ** 2));
    return out;
  }
}
