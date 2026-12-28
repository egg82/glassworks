/**
 * One pane of the round window, and what it costs. `ring` 0 is the middle, 1 a petal, 2 a round outside a petal. `part` counts
 * twelfths of a turn from the top, and `hue` picks one of the glass colours. A trap can be taken down and put back.
 */
export interface Pane {
  readonly name: string;
  readonly line: string;
  readonly price: number;
  readonly ring: 0 | 1 | 2;
  readonly part: number;
  readonly hue: number;
  readonly trap?: true;
  /** What it does isn't in the game yet, so it can't be bought and its opening stays dark. */
  readonly waits?: true;
}

/** In the order of the table in docs/slice-2.md. A save keeps a pane by its name, so a name never changes. */
export const PANES: readonly Pane[] = [
  { name: 'Pegs', line: 'Iron pegs in the wall. Falling glass bounces off them into other glass', price: 12, ring: 0, part: 0, hue: 1, trap: true },
  { name: 'Steady arm', line: 'Hold to keep swinging the hammer', price: 150, ring: 1, part: 0, hue: 0 },
  { name: 'Fireball', line: 'A bolt that parts every rope in a small circle', price: 210, ring: 1, part: 2, hue: 3 },
  { name: 'Fourth burner', line: 'One more bolt before you wait', price: 270, ring: 1, part: 4, hue: 2, waits: true },
  { name: 'Steel balls', line: 'Some jars hold them. Break one and throw steel balls for five seconds', price: 280, ring: 1, part: 6, hue: 4, waits: true },
  { name: 'More hooks', line: 'One or two more set pieces hang in each room', price: 340, ring: 1, part: 8, hue: 5, waits: true },
  { name: 'Spikes', line: 'A strip of floor that shatters what lands on it', price: 350, ring: 1, part: 10, hue: 6, trap: true, waits: true },
  { name: 'Hotter fire', line: 'A burner comes back every 1.5 seconds', price: 420, ring: 2, part: 2, hue: 7, waits: true },
  { name: 'Piercing bolt', line: 'A bolt that goes on through a row of ropes. Wear this or the fireball', price: 490, ring: 2, part: 6, hue: 3, waits: true },
  { name: 'Lamp oil', line: 'Some bottles hold oil. Break one and it bursts into flame', price: 500, ring: 2, part: 10, hue: 1, waits: true },
];
