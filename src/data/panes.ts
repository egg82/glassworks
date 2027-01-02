import type { Kit } from './kit.ts';

/** One part of a pane: what the player gets with it, in words, what that is once there is more to come, and the numbers it changes for good. A later part's changes go over an earlier one's. */
export interface Part {
  readonly gives: string;
  readonly now: string;
  readonly changes?: Partial<Kit>;
  /** How many more pieces it hangs in each room, on top of the one that every pane after the first brings. */
  readonly hangsMore?: number;
  /** It isn't in the game yet, so it can't be bought and its place stays dark. */
  waits?: boolean;
}

/**
 * One pane of the round window, and what it costs. `ring` 0 is the middle, 1 a petal, 2 a round outside a petal. `part` counts
 * twelfths of a turn from the top, and `hue` picks one of the glass colours. A trap can be taken down and put back, by its sign at the window.
 */
export interface Pane {
  readonly name: string;
  readonly line: string;
  /** What it costs beside the others that could be set then, as a share. They cost about the same, and the two that fill the rooms most a little more. */
  readonly share: number;
  readonly ring: 0 | 1 | 2;
  readonly part: number;
  readonly hue: number;
  readonly trap?: true;
  /** Of the panes that go in the same place only one is worn at a time. Filling a part of one wears it, as does its sign at the window. */
  readonly worn?: 'fire';
  /** The three parts it fills in, first to last. */
  readonly parts: readonly [Part, Part, Part];
  /** What it does isn't in the game yet, so it can't be bought and its opening stays dark. */
  readonly waits?: true;
}

/** In the order of the tables in docs/slice-2.md and docs/slice-3.md. A save keeps a pane by its name, so a name never changes. */
const TABLE: readonly (Omit<Pane, 'share'> & { share?: number })[] = [
  {
    name: 'More hooks', line: 'More glass hangs in each room', ring: 0, part: 0, hue: 1, share: 1.2,
    parts: [
      { gives: 'Two more pieces in each room', now: 'There are two more now', hangsMore: 2 },
      { gives: 'Four more pieces in each room', now: 'There are four more now', hangsMore: 4 },
      { gives: 'Six more pieces in each room', now: '', hangsMore: 6 },
    ],
  },
  {
    name: 'Pegs', line: 'Iron pegs in the wall. They go off when glass falls on them, and break thin glass close by', ring: 1, part: 10, hue: 6, trap: true,
    parts: [
      { gives: 'Up to three pegs', now: 'There are up to three now', changes: { pegs: 3 } },
      { gives: 'Up to six pegs', now: 'It is a fifth now', changes: { pegs: 6 } },
      { gives: 'The bang is a third of the room wide', now: '', changes: { blast: 390 } },
    ],
  },
  {
    name: 'Steady arm', line: 'Hold to keep swinging the hammer', ring: 1, part: 0, hue: 0,
    parts: [
      { gives: 'A blow every 0.3 seconds', now: 'It is 0.3 now', changes: { steady: 0.3 } },
      { gives: 'A blow every 0.2 seconds', now: 'It is 0.2 now', changes: { steady: 0.2 } },
      { gives: 'A blow every 0.12 seconds', now: '', changes: { steady: 0.12 } },
    ],
  },
  {
    name: 'Fireball', line: 'A bolt that parts every rope in a small circle', ring: 1, part: 2, hue: 3, worn: 'fire',
    parts: [
      { gives: 'The circle is a twentieth of the room wide', now: 'It is a twentieth now', changes: { fireball: 60, pierces: 0, jumps: 0 } },
      { gives: 'The circle is a fourteenth of the room wide', now: 'It is a fourteenth now', changes: { fireball: 90 } },
      { gives: 'The circle is a tenth of the room wide', now: '', changes: { fireball: 120 } },
    ],
  },
  {
    name: 'Big glass', line: 'Thick glass hangs in the rooms. It takes more to break, and is worth more', ring: 1, part: 8, hue: 5, share: 1.2,
    parts: [
      { gives: 'Thick jars and demijohns', now: 'Jars and demijohns hang now', changes: { thick: 0.2, thickKinds: ['jar', 'demijohn', 'paperweight'] } },
      { gives: 'More of them, and glass bricks', now: 'There are bricks too now', changes: { thick: 0.27, thickKinds: ['jar', 'demijohn', 'paperweight', 'brick'] }, hangsMore: 1 },
      { gives: 'A giant still and a giant sheet of glass, in turns', now: '', changes: { big: true }, hangsMore: 2 },
    ],
  },
  {
    name: 'Steel balls', line: 'Some jars hold steel balls. Break one, and throw them', ring: 1, part: 6, hue: 4,
    parts: [
      { gives: 'You throw for 3 seconds', now: 'It is 3 now', changes: { balls: 3 } },
      { gives: 'You throw for 5 seconds', now: 'Half the jars hold them now', changes: { balls: 5 } },
      { gives: 'Every jar holds balls', now: '', changes: { ballJars: 1 } },
    ],
  },
  {
    name: 'Hotter fire', line: 'Burners come back sooner', ring: 1, part: 4, hue: 2,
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
    name: 'Piercing bolt', line: 'A bolt that goes on through a row of ropes. One fire is worn at a time', ring: 2, part: 6, hue: 3, worn: 'fire',
    parts: [
      { gives: 'It goes on a twelfth of the room', now: 'It is a twelfth now', changes: { pierces: 200, fireball: 0, jumps: 0 } },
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
  {
    name: 'Second helping', line: 'Clear the room while the fire still burns, and more glass comes down', ring: 1, part: 11, hue: 2,
    parts: [
      { gives: 'Four pieces come down', now: 'It is four now', changes: { helping: 4 } },
      { gives: 'Seven pieces come down', now: 'It is seven now', changes: { helping: 7 } },
      { gives: 'Ten pieces come down', now: '', changes: { helping: 10 } },
    ],
  },
  {
    name: 'Fireworks', line: 'One bottle is full of rockets. Break it, and they fly into what still hangs', ring: 1, part: 5, hue: 0,
    parts: [
      { gives: 'Two rockets', now: 'There are two now', changes: { rockets: 2 } },
      { gives: 'Four rockets', now: 'There are four now', changes: { rockets: 4 } },
      { gives: 'Six rockets', now: '', changes: { rockets: 6 } },
    ],
  },
  {
    name: 'More burners', line: 'More shots before you have to wait for one', ring: 1, part: 3, hue: 1,
    parts: [
      { gives: 'A fourth burner', now: 'There are four now', changes: { burners: 4 } },
      { gives: 'A fifth burner', now: 'There are five now', changes: { burners: 5 } },
      { gives: 'A sixth burner', now: '', changes: { burners: 6 } },
    ],
  },
  {
    name: 'Heavy head', line: 'The hammer hits harder', ring: 1, part: 9, hue: 7,
    parts: [
      { gives: 'What survives a blow flies faster', now: 'What survives flies faster now', changes: { head: 1.3, throws: 1.5 } },
      { gives: 'A paperweight breaks in two blows', now: 'They take two now', changes: { wears: 2 } },
      { gives: 'Jars, demijohns and bricks break in one blow', now: '', changes: { onThick: 2.1 } },
    ],
  },
  {
    name: 'Crossbow', line: 'It shoots at glass that falls past it, and its bolt cuts every rope on its way', ring: 1, part: 1, hue: 5, trap: true,
    parts: [
      { gives: 'A shot every four seconds', now: 'It is every four now', changes: { crossbow: 4 } },
      { gives: 'A shot every two seconds', now: 'It shoots faster now', changes: { crossbow: 2 } },
      { gives: 'Its bolt goes through thick glass', now: '', changes: { boltThrough: true } },
    ],
  },
  {
    name: 'Crystal', line: 'Crystal rings when it breaks, and that breaks all other crystal', ring: 1, part: 7, hue: 6,
    parts: [
      { gives: 'Two pieces of crystal', now: 'There are two now', changes: { crystal: 2 } },
      { gives: 'Four pieces of crystal', now: 'There are four now', changes: { crystal: 4 } },
      { gives: 'Thin glass near crystal breaks too', now: '', changes: { hums: 300 } },
    ],
  },
  {
    name: 'Anvil', line: 'Burn the rope of the iron anvil, and it breaks all below it', ring: 2, part: 9, hue: 0,
    parts: [
      { gives: 'One anvil', now: 'Nothing hops now', changes: { anvil: 1 } },
      { gives: 'Glass on the floor hops when it lands', now: 'There is one now', changes: { thuds: 1230 } },
      { gives: 'Two anvils', now: '', changes: { anvil: 2 } },
    ],
  },
  {
    name: 'Fine china', line: 'White cups and plates that break at the slightest touch', ring: 2, part: 11, hue: 3,
    parts: [
      { gives: 'Teacups hang among the glass', now: 'Teacups hang now', changes: { china: 1 } },
      { gives: 'Stacks of plates, which land one by one', now: 'Plates hang now', changes: { china: 2 } },
      { gives: 'A plank full of china on two ropes', now: '', changes: { china: 3 } },
    ],
  },
  {
    name: 'Fizz', line: 'A corked bottle. Crack it, and it shoots about the room into other glass', ring: 2, part: 5, hue: 2,
    parts: [
      { gives: 'One corked bottle', now: 'There is one now', changes: { fizz: 1 } },
      { gives: 'Three in a rack', now: 'A rack hangs now', changes: { fizz: 2 } },
      { gives: 'They shoot about for twice as long', now: '', changes: { fizzLasts: 2 } },
    ],
  },
  {
    name: 'Jumping fire', line: 'The bolt jumps on to the ropes that glow. One fire is worn at a time', ring: 2, part: 2, hue: 4, worn: 'fire',
    parts: [
      { gives: 'It jumps once', now: 'It jumps once now', changes: { jumps: 1, fireball: 0, pierces: 0 } },
      { gives: 'It jumps twice', now: 'It jumps twice now', changes: { jumps: 2 } },
      { gives: 'It jumps three times', now: '', changes: { jumps: 3 }, waits: true },
    ],
  },
  {
    name: 'Showpieces', line: 'New giants hang in the rooms, and all giants take turns', ring: 2, part: 8, hue: 2,
    parts: [
      { gives: 'A rack full of flasks', now: 'The rack hangs now', changes: { showpieces: 1 } },
      { gives: 'A tower of glasses on a tray', now: 'The tower hangs too now', changes: { showpieces: 2 } },
      { gives: 'Now and then two giants at once', now: '', changes: { showpieces: 3 }, waits: true },
    ],
  },
  {
    name: 'Crate', line: 'A wooden crate bursts on the floor, and bottles roll out whole for the hammer', ring: 2, part: 7, hue: 1,
    parts: [
      { gives: 'Four bottles in every third room', now: 'There are four now', changes: { crate: 4 } },
      { gives: 'Six bottles', now: 'There are six now', changes: { crate: 6 } },
      { gives: 'One of them holds rockets or steel balls, if you have those', now: '', changes: { crateHolds: true }, waits: true },
    ],
  },
  {
    name: 'Gilded', line: 'A piece with a gold rim pays five times as much if it breaks in the air', ring: 2, part: 1, hue: 1,
    parts: [
      { gives: 'One gilded piece in each room', now: 'There is one now', changes: { gilded: 1 } },
      { gives: 'Two gilded pieces', now: 'There are two now', changes: { gilded: 2 } },
      { gives: 'One that pays gilds another', now: '', changes: { gildsOn: true }, waits: true },
    ],
  },
  {
    name: 'Hot glass', line: 'Aim fire at glass, and it glows. Loose, it bursts where it lands, and breaks thin glass near it', ring: 2, part: 3, hue: 0,
    parts: [
      { gives: 'The burst is a quarter of the room wide', now: 'It is a quarter now', changes: { hot: 300 } },
      { gives: 'The burst is a third of the room wide', now: 'It is a third now', changes: { hot: 400 } },
      { gives: 'It breaks jars and demijohns too', now: '', changes: { hotHits: 2700 }, waits: true },
    ],
  },
];

export const PANES: readonly Pane[] = TABLE.map(p => ({ share: 1, ...p }));

/** Lets the parts that wait be bought, to try them out. */
export function openAll(): void { for (const part of PANES.flatMap(p => p.parts)) part.waits = false; }

/** How many runs a part that costs a plain share takes to earn, for a brisk player. It comes to about one a part, since not every run pays for the next. */
export const PART_RUNS = 0.7;

/** A room is full once this many panes are begun: those after them hang no more pieces. */
export const FULL_AT = 11;

/** What the parts of a pane cost beside each other, first to last. */
export const PARTS_COST = [3, 4, 5] as const;
