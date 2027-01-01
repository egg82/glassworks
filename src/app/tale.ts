import { PULL, START } from '../data/story.ts';
import type { GL } from '../draw/gl.ts';
import type { Props } from '../draw/props.ts';
import { Pull, type Bent } from '../draw/pull.ts';
import { OldWindow } from '../draw/story/old-window.ts';
import type { Fire } from '../rules/paying/fire.ts';
import { breaksAway, fireBangs, penScratches, pulls, windowBreaks } from '../sound/story.ts';
import type { Voices } from '../sound/voices.ts';
import type { Loop } from './loop.ts';

/** How many strokes of the pen are heard. */
const SCRATCHES = 9;
/** How much brighter the fire is as it catches than when it burns, and how fast that dies down. */
const CATCHES = { light: 0.9, height: 0.5, dies: 3 } as const;
/** By the time the glass has gone it is evening. */
const DUSK = START.across + 0.3;
/** With reduced motion the one room fades into the other in this many seconds. */
const FADES = 1;

const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** How a new game starts: the title by daylight, the bang, the windows, the note and the hole. The loop keeps its time. */
export class Tale {
  /** Nothing of it is left to see. */
  over = false;
  private pull = new Pull();
  private window: OldWindow | null;
  /** Seconds since the press, or less than nothing before it. */
  private at = -1;
  private cues: { at: number; do(): void }[];
  private calm: () => boolean;

  constructor(gl: GL, calm: () => boolean, hears: (play: (voices: Voices) => void) => void, bangs: () => void) {
    this.calm = calm;
    this.window = new OldWindow(gl);
    this.cues = [
      { at: 0, do: () => { hears(fireBangs); bangs(); } },
      { at: START.breaks, do: () => hears(v => windowBreaks(v, START.across)) },
      ...START.others.map(other => ({ at: other.at, do: () => hears(v => breaksAway(v, other)) })),
      ...Array.from({ length: SCRATCHES }, (_, i) => ({ at: START.writes + (START.writesFor * i) / SCRATCHES, do: () => hears(penScratches) })),
      { at: START.pulls, do: () => { if (calm()) return; hears(v => pulls(v, PULL.takes)); this.pull.begin(); } },
    ];
  }

  advance(seconds: number, loop: Loop): void {
    if (loop.phase === 'start') return;
    this.pull.advance(seconds);
    if (loop.phase !== 'telling') {
      // the other side opens out of the dark at the end of a whole pull, and after a press it is there at once
      if (loop.phase === 'run') this.pull.stop();
      this.window = null;
      this.over = this.pull.at === null;
      return;
    }
    this.at = loop.since;
    while (this.cues[0] && this.cues[0].at <= this.at) this.cues.shift()!.do();
    this.window?.advance(seconds, this.at, this.calm());
  }

  /** How much daylight there is. */
  get day(): number { return this.window ? 1 - smooth((this.at - START.breaks) / DUSK) : 0; }

  /** How much of what was written in on the note is there. */
  get written(): number { return this.window ? Math.max(0, Math.min(1, (this.at - START.writes) / START.writesFor)) : 1; }

  /** How the furnace burns, or null once it is the game's own fire. It is cold before the press. */
  fire({ light, height, thrown }: Fire): Fire | null {
    if (!this.window) return null;
    if (this.at < 0) return { light: 0, height: 0, thrown: 0 };
    const more = Math.exp(-this.at * CATCHES.dies);
    return { light: light * (1 + CATCHES.light * more), height: height * (1 + CATCHES.height * more), thrown: Math.max(thrown, more) };
  }

  drawFar(): void { this.window?.drawFar(this.day, this.calm(), 1 - smooth((this.at - START.pulls) / FADES)); }

  drawNear(props: Props): void {
    this.window?.drawNear(this.pull, this.calm());
    this.pull.draw(props);
  }

  get bent(): Bent | null { return this.pull.bent; }
}
