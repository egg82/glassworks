import { GLASS } from '../../data/glass.ts';
import { DT } from '../../data/motion.ts';
import { FLOOR } from '../../data/room.ts';
import { SPIKES } from '../../data/spikes.ts';
import type { Glass, Spikes, World } from '../world.ts';
import { meet, room, type Contact } from './contacts.ts';
import { THUMPS } from './floor.ts';
import { convex, hull, type Outline } from './outline.ts';
import { SHAPES } from './shape.ts';
import { touch } from './touch.ts';

/** The points stand too close for any glass to fall between them, so what it meets is one hump, as high as they are. */
function outlineOf({ x, half, up }: Spikes): Outline[] {
  const top = FLOOR - SPIKES.tall * up, inside = half - SPIKES.inset;
  return up > 0 ? [convex(hull([[x - half, FLOOR], [x + half, FLOOR], [x - inside, top], [x + inside, top]]))] : [];
}

/** They come up as a room's glass falls in, or at the latest when its clock starts, and are down again before the floor is swept. */
export function moveSpikes({ spikes, run, coming }: World): void {
  const to = run.over || (run.begun === null && !coming) ? 0 : 1;
  if (!spikes) return;
  const from = spikes.up;
  if (from === to) { spikes.vy = 0; return; }
  const by = DT / SPIKES.comes;
  spikes.up = to ? Math.min(1, spikes.up + by) : Math.max(0, spikes.up - by);
  spikes.vy = ((from - spikes.up) * SPIKES.tall) / DT;
  spikes.placed = outlineOf(spikes);
}

/** How high up something comes to lie at a place. */
export const groundAt = ({ spikes }: World, x: number): number => (spikes && Math.abs(x - spikes.x) < spikes.half ? FLOOR - SPIKES.tall * spikes.up : FLOOR);

/** Glass meets the points of the spikes. What lives lies on them as it would on the floor. What smashes goes down between them. */
export function meetSpikes(world: World, list: Contact[], g: Glass): void {
  const { spikes } = world, { reach } = SHAPES[g.kind];
  if (!spikes || GLASS[g.kind].smashes || Math.abs(g.x - spikes.x) > spikes.half + reach || g.y + reach < FLOOR - SPIKES.tall) return;
  for (const s of spikes.placed) for (const o of g.placed) {
    const t = !g.going && touch(o, s);
    if (!t) continue;
    g.onFloor = true;
    if (GLASS[g.kind].class === 'thick' && g.vy >= THUMPS) world.events.push({ type: 'land', body: g, speed: g.vy, x: g.x, y: t.at[0]![1] });
    meet(world, list, g, null, t, 'spikes', { ...room(), vy: spikes.vy });
  }
}
