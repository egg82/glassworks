import { PULL } from '../data/story.ts';
import { between, roll, type Dice } from '../rules/random.ts';
import type { Props } from './props.ts';

/** What the last pass needs to show a pull. hole: its middle, how far round what is near it has turned, and how far out the dark reaches. closer: how much of the view is still seen, from 1 down. */
export interface Bent { hole: number[]; closer: number }

/** How far outside the hole's own dark nothing of it is seen, and how far the dark has to reach to cover the corners. */
const UNSEEN = -190, COVERS = 1950;
/** Motes of dust and light on their way in, and how long each of them takes. */
const MOTES = 130, MOTE_TAKES = 0.6;
/** How far back round the turn a mote's streak reaches, and how much further out its end is. */
const TRAILS = { turn: 0.26, out: 1.05 } as const;

const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** The round window turns and draws everything through it, and the other side opens out of the dark. */
export class Pull {
  /** Seconds since it began, or null while there is none. */
  at: number | null = null;
  private motes: { x: number; y: number; off: number; warm: number }[];

  constructor() {
    const dice: Dice = { state: 77 };
    this.motes = Array.from({ length: MOTES }, () => {
      const turn = roll(dice) * Math.PI * 2, far = between(dice, 380, 1250);
      return { x: PULL.at[0] + Math.cos(turn) * far, y: PULL.at[1] + Math.sin(turn) * far * 0.6, off: between(dice, 0, PULL.takes - MOTE_TAKES), warm: roll(dice) };
    });
  }

  begin(): void { this.at = 0; }
  stop(): void { this.at = null; }

  advance(seconds: number): void {
    if (this.at === null) return;
    this.at += seconds;
    if (this.at >= PULL.takes + PULL.opens) this.at = null;
  }

  /** Where something from this place is, `part` of the way into the hole. */
  carry(x: number, y: number, part: number): [number, number] {
    const dx = x - PULL.at[0], dy = y - PULL.at[1], left = 1 - part ** 1.7, turn = 2.8 * part ** 1.5, c = Math.cos(turn) * left, s = Math.sin(turn) * left;
    return [PULL.at[0] + dx * c - dy * s, PULL.at[1] + dx * s + dy * c];
  }

  /** Streaks of dust, and of light from the fire. Each lies along the turn: the way it really goes points at the hole near the end. */
  draw(props: Props): void {
    const { at } = this;
    if (at === null || at > PULL.takes) return;
    for (const { x, y, off, warm } of this.motes) {
      const part = (at - off) / MOTE_TAKES;
      if (part <= 0 || part >= 1) continue;
      const to = this.carry(x, y, part), dx = to[0] - PULL.at[0], dy = to[1] - PULL.at[1], back = TRAILS.turn * Math.min(1, part * 3), c = Math.cos(back) * TRAILS.out, s = Math.sin(back) * TRAILS.out;
      const from = [PULL.at[0] + dx * c + dy * s, PULL.at[1] + dy * c - dx * s] as const;
      props.streak(...from, ...to, 2 + 3 * warm, warm > 0.55 ? [1, 0.48, 0.14] : [0.5, 0.52, 0.62], 0.55 * Math.sin(Math.PI * part));
    }
  }

  /** How the picture is bent at this moment, or null when it isn't. */
  get bent(): Bent | null {
    if (this.at === null) return null;
    const k = this.at / PULL.takes, out = (this.at - PULL.takes) / PULL.opens;
    if (out >= 0) return { hole: [...PULL.at, 0, COVERS + (UNSEEN - COVERS) * smooth(out)], closer: 1 };
    return { hole: [...PULL.at, 9 * k ** 2.3, UNSEEN + 400 * smooth(k * 1.7) + (COVERS - 240) * Math.max(0, (k - 0.55) / 0.45) ** 1.8], closer: 1 - 0.7 * k ** 2.2 };
  }
}
