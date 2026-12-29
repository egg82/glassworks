import type { Kit } from './kit.ts';

/** One part of a pane: what the player gets with it, in words, what that is once there is more to come, and the numbers it changes for good. A later part's changes go over an earlier one's. */
export interface Part {
  readonly gives: string;
  readonly now: string;
  readonly changes?: Partial<Kit>;
  /** What it adds to how full the rooms hang, on top of what More hooks gives. */
  readonly hangsMore?: Pick<Kit, 'sets' | 'pieces'>;
}

/**
 * One pane of the round window, and what it costs. `ring` 0 is the middle, 1 a petal, 2 a round outside a petal. `part` counts
 * twelfths of a turn from the top, and `hue` picks one of the glass colours. A trap can be taken down and put back.
 */
export interface Pane {
  readonly name: string;
  readonly line: string;
  /** What it costs beside the others that could be set then, as a share. Most cost about the same. The two that fill the rooms cost more, because everything earns more in a full room. */
  readonly share: number;
  readonly ring: 0 | 1 | 2;
  readonly part: number;
  readonly hue: number;
  readonly trap?: true;
  /** Of the panes that go in the same place only one is worn at a time. Setting or pressing one wears it. */
  readonly worn?: 'fire';
  /** The three parts it fills in, first to last. */
  readonly parts: readonly [Part, Part, Part];
  /** What it does isn't in the game yet, so it can't be bought and its opening stays dark. */
  readonly waits?: true;
}

/** In the order of the table in docs/slice-2.md. A save keeps a pane by its name, so a name never changes. */
const TABLE: readonly (Omit<Pane, 'share'> & { share?: number })[] = [
  {
    name: 'More hooks', line: 'More glass hangs in each room', ring: 0, part: 0, hue: 1, share: 2.5,
    parts: [
      { gives: 'About five pieces in each room', now: 'There are about five now', changes: { sets: [1, 3], pieces: [4, 6] } },
      { gives: 'About eight pieces in each room', now: 'There are about eight now', changes: { sets: [2, 3], pieces: [7, 9] } },
      { gives: 'About twelve pieces in each room', now: '', changes: { sets: [3, 4], pieces: [11, 13] } },
    ],
  },
  {
    name: 'Pegs', line: 'Iron pegs in the wall. They go off when glass falls on them, and break thin glass close by', ring: 1, part: 10, hue: 6, trap: true,
    parts: [
      { gives: 'Three pegs', now: 'There are three now', changes: { pegs: 3 } },
      { gives: 'Six pegs', now: 'It is a fifth now', changes: { pegs: 6 } },
      { gives: 'The bang is a third of the room wide', now: '', changes: { blast: 390 } },
    ],
  },
  {
    name: 'Steady arm', line: 'Hold to keep swinging the hammer', ring: 1, part: 0, hue: 0,
    parts: [
      { gives: 'A blow every 0.3 seconds', now: 'It is 0.3 now', changes: { steady: 0.3 } },
      { gives: 'A blow every 0.22 seconds', now: 'It is 0.22 now', changes: { steady: 0.22 } },
      { gives: 'A blow every 0.16 seconds', now: '', changes: { steady: 0.16 } },
    ],
  },
  {
    name: 'Fireball', line: 'A bolt that parts every rope in a small circle', ring: 1, part: 2, hue: 3, worn: 'fire',
    parts: [
      { gives: 'The circle is a twentieth of the room wide', now: 'It is a twentieth now', changes: { fireball: 60, pierces: 0 } },
      { gives: 'The circle is a fourteenth of the room wide', now: 'It is a fourteenth now', changes: { fireball: 90 } },
      { gives: 'The circle is a tenth of the room wide', now: '', changes: { fireball: 120 } },
    ],
  },
  {
    name: 'Big glass', line: 'Thick glass hangs in the rooms. It takes more to break, and is worth more', ring: 1, part: 8, hue: 5, share: 2.5,
    parts: [
      { gives: 'Thick jars and demijohns', now: 'Jars and demijohns hang now', changes: { thick: 0.2, thickKinds: ['jar', 'demijohn', 'paperweight'] }, hangsMore: { sets: [0, 1], pieces: [1, 1] } },
      { gives: 'More of them, and glass bricks', now: 'There are bricks too now', changes: { thick: 0.27, thickKinds: ['jar', 'demijohn', 'paperweight', 'brick'] }, hangsMore: { sets: [0, 1], pieces: [2, 2] } },
      { gives: 'A giant still in every room', now: '', changes: { big: true }, hangsMore: { sets: [0, 1], pieces: [4, 4] } },
    ],
  },
  {
    name: 'Steel balls', line: 'Some jars hold steel balls. Break one, and throw them', ring: 1, part: 6, hue: 4,
    parts: [
      { gives: 'You throw for 3 seconds', now: 'It is 3 now', changes: { balls: 3 } },
      { gives: 'You throw for 5 seconds', now: 'It is 5 now', changes: { balls: 5 } },
      { gives: 'You throw for 7 seconds', now: '', changes: { balls: 7 } },
    ],
  },
  {
    name: 'Hotter fire', line: 'Burners come back sooner', ring: 1, part: 4, hue: 2, share: 0.9,
    parts: [
      { gives: 'A shot every 1.6 seconds', now: 'It is 1.6 now', changes: { relight: 1.6 } },
      { gives: 'A shot every 1.3 seconds', now: 'It is 1.3 now', changes: { relight: 1.3 } },
      { gives: 'A shot every second', now: '', changes: { relight: 1 } },
    ],
  },
  {
    name: 'Spikes', line: 'A strip of floor that shatters what lands on it', ring: 2, part: 10, hue: 4, trap: true,
    parts: [
      { gives: 'A strip as wide as an eighth of the floor', now: 'It is an eighth of the floor now', changes: { spikes: 300 } },
      { gives: 'A strip as wide as a fifth of the floor', now: 'It is a fifth of the floor now', changes: { spikes: 500 } },
      { gives: 'A strip wider than a quarter of the floor', now: '', changes: { spikes: 700 } },
    ],
  },
  {
    name: 'Shockwave', line: 'A blow on the floor sends a ring along it, which throws up what lies there', ring: 2, part: 0, hue: 7,
    parts: [
      { gives: 'It runs a sixth of the floor each way', now: 'It is a sixth now', changes: { shock: 400 } },
      { gives: 'It runs a quarter of the floor each way', now: 'It is a quarter now', changes: { shock: 640 } },
      { gives: 'It runs a third of the floor each way', now: '', changes: { shock: 850 } },
    ],
  },
  {
    name: 'Piercing bolt', line: 'A bolt that goes on through a row of ropes. Wear this or the fireball', ring: 2, part: 6, hue: 3, worn: 'fire',
    parts: [
      { gives: 'It goes on a twelfth of the room', now: 'It is a twelfth now', changes: { pierces: 200, fireball: 0 } },
      { gives: 'It goes on a seventh of the room', now: 'It is a seventh now', changes: { pierces: 350 } },
      { gives: 'It goes on a fifth of the room', now: '', changes: { pierces: 500 } },
    ],
  },
  {
    name: 'Lamp oil', line: 'Oil lamps hang in the rooms. Light one, and its flare parts the ropes near it', ring: 2, part: 4, hue: 1,
    parts: [
      { gives: 'The flare is an eighth of the room wide', now: 'It is an eighth now', changes: { flares: 160 } },
      { gives: 'The flare is a fifth of the room wide', now: 'It is a fifth now', changes: { flares: 240 } },
      { gives: 'The flare is a quarter of the room wide', now: '', changes: { flares: 320 } },
    ],
  },
];

export const PANES: readonly Pane[] = TABLE.map(p => ({ share: p.ring === 2 ? 1.1 : 1, ...p }));

/** How many runs a part that costs a plain share takes to earn, for a brisk player. With the two that fill the rooms it comes to about one a part. */
export const PART_RUNS = 0.7;

/** What the parts of a pane cost beside each other, first to last. */
export const PARTS_COST = [3, 4, 5] as const;
