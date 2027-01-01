import { COMES } from '../data/coming.ts';
import { PULL, START } from '../data/story.ts';

/** Where the player is in the loop: before the first run, seeing how a new game starts, on the way in, in a run, or after one. */
export type Phase = 'start' | 'telling' | 'leaving' | 'opening' | 'run' | 'over';

/** Seconds the furnace door takes to open, and when the fire is first lit, when the flames on the wall start to catch and how far apart, and when the glass starts down and has arrived. */
const OPENS = 0.34, FLIES_OPEN = 0.1, CATCHES = { from: 0.18, apart: 0.1 } as const, LOWERS = { from: 0.12, by: COMES.caught } as const;
/** Seconds after a run until what still hangs starts up, and how long it takes. In a hurry it goes at once and faster. */
const HOISTS = { after: 0.9, for: 0.45, hurried: 0.12 } as const;
/** Seconds until the pegs start out of the wall, and how long they take. */
const PEGS = { from: 0.42, for: 0.3 } as const;
/** How fast the door falls, and how much of its speed it keeps when it hits the sill. */
const FALLS = 34, REBOUNDS = 0.22;

export interface Heard { doorOpens(): void; doorShuts(hard: number): void; catches(i: number): void; lowers(seconds: number): void; arrives(): void; hoists(): void }

/** The scenes of the game and what moves between them. It draws nothing and changes no rule. */
export class Loop {
  phase: Phase = 'start';
  /** Seconds since this phase began. */
  since = 0;
  /** How far open the furnace door is, from 0 to 1. */
  door = 0;
  /** How far up out of sight what hangs is, from 0 to 1. */
  up = 1;
  /** How far the pegs stand out of the wall, from 0 to 1. They sink for the view of the window, and come out as the next glass comes down. */
  pegs = 0;
  private speed = 0;
  private caught = 0;
  /** A press came while the room was changing its look: the glass hangs as soon as that is done. */
  private hurried = false;
  /** The room is changing its look, and its glass waits. */
  private changes = false;
  private heard: Heard;
  private on: { swap(): void; look(): number; lower(): void; rest(): void; begin(): void };

  /** `swap` hangs the next room out of sight, `look` says how many seconds its glass waits while the room changes, `lower` lets it fall in, `rest` puts it where it hangs at once, and `begin` starts the clock once it has come down. */
  constructor(heard: Heard, on: Loop['on']) {
    this.heard = heard;
    this.on = on;
  }

  get moving(): boolean { return this.phase === 'telling' || this.phase === 'leaving' || this.phase === 'opening'; }
  get between(): boolean { return this.phase === 'start' || this.phase === 'over'; }

  private to(phase: Phase): void { this.phase = phase; this.since = 0; }

  /** The player goes in. `hangs` is while something of the last room still has to go up first, and `tells` is when the start of a new game is shown before. */
  goIn(hangs: boolean, tells = false): void {
    if (!this.between) return;
    if (tells) return this.to('telling');
    if (this.phase === 'over' && hangs && this.up < 1) {
      this.heard.hoists();
      this.to('leaving');
    } else this.open();
  }

  /** The glass starts down after `waits` seconds, and until then it is out of sight. */
  private open(waits = 0): void {
    if (this.phase !== 'start' && this.phase !== 'telling') this.on.swap();
    const changing = this.on.look();
    this.changes = changing > 0;
    this.hurried = false;
    waits = Math.max(waits, changing);
    this.to('opening');
    this.since = -waits;
    this.up = 1;
    this.caught = 0;
    if (this.door === 0) this.heard.doorOpens();
    if (!waits) this.lower();
  }

  private lower(): void {
    this.on.lower();
    this.heard.lowers(LOWERS.by - LOWERS.from);
  }

  /** A press while something moves: it is there at once, or once the room has changed. */
  skip(): void {
    if (this.phase === 'telling' && this.since < START.deaf) return;
    if (this.phase === 'leaving' || this.phase === 'telling') this.open();
    if (this.phase !== 'opening') return;
    if (this.changes && this.since < 0) this.hurried = true;
    else this.hang();
  }

  private hang(): void {
    this.on.rest();
    this.arrive();
  }

  private arrive(): void {
    this.up = 0;
    this.pegs = 1;
    this.door = 1;
    this.to('run');
    this.heard.arrives();
    this.on.begin();
  }

  /** The run is over. */
  end(): void { if (this.phase === 'run') this.to('over'); }

  /** How many flames on the wall may burn. */
  get flames(): number {
    if (this.phase === 'run') return Infinity;
    if (this.phase === 'opening') return Math.max(0, (this.since - CATCHES.from) / CATCHES.apart);
    return this.phase === 'over' ? Math.max(0, 5 - this.since / 0.09) : 0;
  }

  /** `draws` is while the furnace draws glass in, which needs the door open, and `near` is how close the view is to the window. */
  advance(seconds: number, draws: boolean, burners: number, near: number, calm: boolean): void {
    const waited = this.since < 0;
    this.since += seconds;
    if (this.phase === 'opening') this.pegs = calm ? Number(this.since > PEGS.from) : Math.max(0, Math.min(1, (this.since - PEGS.from) / PEGS.for));
    else this.pegs = Math.min(this.pegs, calm ? Number(near === 0) : 1 - Math.min(1, near * 2.5));
    this.swing(seconds, this.phase === 'telling' || this.phase === 'opening' || this.phase === 'run' || draws, calm);
    if (this.phase === 'telling') {
      // the swirl is gone before the glass falls. With reduced motion there is none
      if (this.since >= START.ends) this.open(calm ? 0 : PULL.opens);
    } else if (this.phase === 'leaving') {
      this.up = Math.min(1, this.up + seconds / HOISTS.hurried);
      if (this.up === 1 || calm) this.open();
    } else if (this.phase === 'opening') {
      if (waited && this.since >= 0) {
        if (this.hurried) return this.hang();
        this.lower();
      }
      const k = Math.max(0, Math.min(1, (this.since - LOWERS.from) / (LOWERS.by - LOWERS.from)));
      // with reduced motion it is there at once. Otherwise the rules let it fall, and this is only how much of the way is left
      this.up = calm ? Number(k < 0.5) : (1 - k) ** 3;
      for (; this.caught < Math.min(burners, Math.floor(this.flames)); this.caught++) this.heard.catches(this.caught);
      if (this.since >= LOWERS.by) this.arrive();
    } else if (this.phase === 'over' && this.since > HOISTS.after && this.up < 1) {
      if (this.up === 0) this.heard.hoists();
      this.up = calm ? 1 : Math.min(1, this.up + seconds / HOISTS.for);
    }
  }

  private swing(seconds: number, open: boolean, calm: boolean): void {
    if (open) {
      if (this.door === 0 && this.phase !== 'opening') this.heard.doorOpens();
      this.speed = 0;
      this.door = calm ? 1 : Math.min(1, this.door + seconds / (this.phase === 'telling' ? FLIES_OPEN : OPENS));
    } else if (this.door > 0 || this.speed > 0) {
      this.speed -= FALLS * seconds;
      this.door += this.speed * seconds;
      if (this.door > 0 && !calm) return;
      const hard = -this.speed;
      this.door = 0;
      this.speed = hard > 1.4 && !calm ? hard * REBOUNDS : 0;
      this.heard.doorShuts(Math.min(1, hard / 8));
    }
  }
}
