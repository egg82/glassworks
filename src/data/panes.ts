import type { Kit } from './kit.ts';

/**
 * One pane of the round window, and what it costs. `ring` 0 is the middle, 1 a petal, 2 a round outside a petal. `part` counts
 * twelfths of a turn from the top, and `hue` picks one of the glass colours. A trap can be taken down and put back.
 */
export interface Pane {
  readonly name: string;
  readonly line: string;
  /** What it costs beside the others that could be set then, as a share. They all cost about the same, and more with each pane that is set. */
  readonly share: number;
  readonly ring: 0 | 1 | 2;
  readonly part: number;
  readonly hue: number;
  readonly trap?: true;
  /** Of the panes that go in the same place only one is worn at a time. Setting or pressing one wears it. */
  readonly worn?: 'fire';
  /** The numbers it changes for good. */
  readonly changes?: Partial<Kit>;
  /** What it adds to how full the rooms hang, on top of what the number of panes set gives. */
  readonly hangsMore?: Pick<Kit, 'sets' | 'pieces'>;
  /** What it does isn't in the game yet, so it can't be bought and its opening stays dark. */
  readonly waits?: true;
}

/** In the order of the table in docs/slice-2.md. A save keeps a pane by its name, so a name never changes. */
const TABLE: readonly (Omit<Pane, 'share'> & { share?: number })[] = [
  { name: 'Pegs', line: 'Iron pegs in the wall. They go off when glass falls on them, and break thin glass close by', ring: 0, part: 0, hue: 1, trap: true, changes: { pegs: 6 } },
  { name: 'Steady arm', line: 'Hold to keep swinging the hammer', ring: 1, part: 0, hue: 0, changes: { steady: 0.22 } },
  { name: 'Fireball', line: 'A bolt that parts every rope in a small circle', ring: 1, part: 2, hue: 3, worn: 'fire', changes: { fireball: 90, pierces: 0 } },
  { name: 'More hooks', line: 'One or two more set pieces hang in each room', ring: 1, part: 8, hue: 5, hangsMore: { sets: [1, 2], pieces: [7, 6] }, share: 0.9 },
  { name: 'Steel balls', line: 'Some jars hold them. Break one and throw steel balls for five seconds', ring: 1, part: 6, hue: 4, changes: { balls: 5 } },
  { name: 'Fourth burner', line: 'One more bolt before you wait', ring: 1, part: 4, hue: 2, changes: { burners: 4 }, waits: true, share: 0.9 },
  { name: 'Spikes', line: 'A strip of floor that shatters what lands on it', ring: 1, part: 10, hue: 6, trap: true, changes: { spikes: 500 } },
  { name: 'Hotter fire', line: 'A burner comes back every 1.3 seconds', ring: 2, part: 2, hue: 7, changes: { relight: 1.3 }, waits: true, share: 0.9 },
  { name: 'Piercing bolt', line: 'A bolt that goes on through a row of ropes. Wear this or the fireball', ring: 2, part: 6, hue: 3, worn: 'fire', changes: { pierces: 350, fireball: 0 } },
  { name: 'Lamp oil', line: 'Oil lamps hang in the rooms. Light one, and its flare parts the ropes near it', ring: 2, part: 10, hue: 1, changes: { flares: 240 } },
];

export const PANES: readonly Pane[] = TABLE.map(p => ({ share: p.ring === 2 ? 1.1 : 1, ...p }));

/** How many runs each pane after the first should take to earn, whichever it is, for a brisk player: the second, the third, and so on. */
export const RUNS: readonly number[] = [1.5, 2, 2.5, 2.5, 3, 3, 3.5, 4, 4];
