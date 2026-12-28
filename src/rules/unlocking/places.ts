import { PANES, type Pane } from '../../data/panes.ts';
import { ROSE } from '../../data/room.ts';

const PART = Math.PI / 6;
/** How far out each ring's panes have their middles. */
const OUT = [0, 0.43, 0.842] as const;

/** Where a pane's middle is, in window units: 1 is the window's edge, and y runs down. */
export const middleOf = ({ ring, part }: Pane): [number, number] => [Math.sin(part * PART) * OUT[ring], -Math.cos(part * PART) * OUT[ring]];

/** Two panes touch when one is the middle and the other a petal, or one is the round outside the other. */
export const touches = (a: Pane, b: Pane): boolean => Math.abs(a.ring - b.ring) === 1 && (a.ring + b.ring === 1 || a.part === b.part);

/** How far a place in the room is from the middle of the window, in window units. */
export const outOf = (x: number, y: number): number => Math.hypot(x - ROSE.x, y - ROSE.y) / ROSE.r;

/** Which pane is at a place in the room, by its place in the list, or -1. */
export function paneAt(x: number, y: number): number {
  const u = (x - ROSE.x) / ROSE.r, v = (y - ROSE.y) / ROSE.r, r = Math.hypot(u, v), part = ((Math.round(Math.atan2(u, -v) / PART) % 12) + 12) % 12;
  if (r < 0.2) return 0;
  return PANES.findIndex(p => p.ring > 0 && p.part === part && (p.ring === 1 ? r < 0.73 : Math.hypot(u - middleOf(p)[0], v - middleOf(p)[1]) < 0.1));
}
