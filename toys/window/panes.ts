import { COLOURS } from '../../src/data/glass.ts';
import { PLAY } from '../../src/data/room.ts';

/** The round window, as the room's own shader draws it: its middle and its size in play units. */
export const ROSE = { x: PLAY.width / 2, y: PLAY.height * 0.435, r: PLAY.height * 0.335 } as const;
const PART = Math.PI / 6;

/** `ring` 0 is the middle, 1 a petal, 2 a round outside a petal. `part` counts twelfths of a turn from the top. */
export interface Pane { name: string; line: string; price: number; ring: 0 | 1 | 2; part: number; hue: number }

// Names, lines and order come from docs/slice-2.md. The prices are only for show.
export const PANES: readonly Pane[] = [
  { name: 'Pegs', line: 'Iron pegs in the wall. Falling glass bounces off them into other glass', price: 12, ring: 0, part: 0, hue: 1 },
  { name: 'Steady arm', line: 'Hold to keep swinging the hammer', price: 150, ring: 1, part: 0, hue: 0 },
  { name: 'Fireball', line: 'A bolt that parts every rope in a small circle', price: 210, ring: 1, part: 2, hue: 3 },
  { name: 'Fourth burner', line: 'One more bolt before you wait', price: 270, ring: 1, part: 4, hue: 2 },
  { name: 'Steel balls', line: 'Some jars hold them. Break one and throw steel balls for five seconds', price: 280, ring: 1, part: 6, hue: 4 },
  { name: 'More hooks', line: 'One or two more set pieces hang in each room', price: 340, ring: 1, part: 8, hue: 5 },
  { name: 'Spikes', line: 'A strip of floor that shatters what lands on it', price: 350, ring: 1, part: 10, hue: 6 },
  { name: 'Hotter fire', line: 'A burner comes back every 1.5 seconds', price: 420, ring: 2, part: 2, hue: 7 },
  { name: 'Piercing bolt', line: 'A bolt that goes on through a row of ropes. Wear this or the fireball', price: 490, ring: 2, part: 6, hue: 3 },
  { name: 'Lamp oil', line: 'Some bottles hold oil. Break one and it bursts into flame', price: 500, ring: 2, part: 10, hue: 1 },
];

const OUT = [0, 0.43, 0.842] as const;
/** Where a pane's middle is, in window units: 1 is the window's edge, and y runs down. */
export const middleOf = ({ ring, part }: Pane): [number, number] => [Math.sin(part * PART) * OUT[ring], -Math.cos(part * PART) * OUT[ring]];
export const tintOf = (p: Pane) => COLOURS[p.hue]!.glass;

/** Two panes touch when one is the middle and the other a petal, or one is the round outside the other. */
export const touches = (a: Pane, b: Pane): boolean => Math.abs(a.ring - b.ring) === 1 && (a.ring + b.ring === 1 || a.part === b.part);

/** The pane at a place in the room, or -1. */
export function paneAt(x: number, y: number): number {
  const u = (x - ROSE.x) / ROSE.r, v = (y - ROSE.y) / ROSE.r, r = Math.hypot(u, v), part = ((Math.round(Math.atan2(u, -v) / PART) % 12) + 12) % 12;
  if (r < 0.2) return 0;
  return PANES.findIndex(p => p.ring > 0 && p.part === part && (p.ring === 1 ? r < 0.73 : Math.hypot(u - middleOf(p)[0], v - middleOf(p)[1]) < 0.1));
}
