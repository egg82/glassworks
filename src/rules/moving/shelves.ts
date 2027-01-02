import { FLASKS } from '../../data/flasks.ts';
import type { Glass, Rack } from '../world.ts';
import { SHAPES } from './shape.ts';
import type { Stand } from './stand.ts';

/** On a shelf whose low end is closed, glass stops at the end board, or at what the board has stopped already. */
export function stopAtEnd({ a, half, shelves }: Rack, g: Glass & { standsOn: Stand }, all: readonly Glass[]): void {
  const s = g.standsOn, low = Math.sign(a), shelf = shelves?.[s.shelf!];
  if (!shelf) return;
  const wide = (o: Glass) => SHAPES[o.kind].halfWidth, ahead = all.flatMap(o => (o.standsOn?.shelf === s.shelf && (o.standsOn!.x - s.x) * low > 0 ? [o.standsOn!.x * low - wide(o)] : []));
  const end = Math.min(half - FLASKS.end.thick, ...ahead) - wide(g);
  s.caught = shelf.open !== low && s.x * low >= end;
  if (s.caught) { s.x = end * low; s.speed = 0; }
}
