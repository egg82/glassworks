import { COLOURS } from '../../data/glass.ts';
import { ROOM } from '../../data/rooms.ts';
import { STILL } from '../../data/still.ts';
import { SHAPES } from '../moving/shape.ts';
import { pick } from '../random.ts';
import type { Glass, World } from '../world.ts';
import { joinedTo } from './ropes.ts';

/** How far a piece reaches to its left and right. The big one reaches as far as its parts do. */
const reach = (g: Glass): readonly [number, number] => (g.kind === 'belly' ? [STILL.left, STILL.right] : [SHAPES[g.kind].halfWidth, SHAPES[g.kind].halfWidth]);

/** Whether two pieces hang side by side, or one above the other. */
export function beside(a: Glass, b: Glass): boolean {
  const [left, right] = a.x < b.x ? [a, b] : [b, a];
  return right.x - reach(right)[0] - left.x - reach(left)[1] < ROOM.beside;
}

/** Deals colours so that no piece has the colour of one beside it. The big one is dealt first, and parts take the colour of what they are joined to. */
export function dealColours(world: World): void {
  const pieces = world.glass.filter(g => g.piece !== null).sort((a, b) => Number(b.kind === 'belly') - Number(a.kind === 'belly') || a.x - b.x), done: Glass[] = [];
  for (const g of pieces) {
    const taken = new Set(done.filter(d => beside(d, g)).map(d => d.hue)), free = COLOURS.map((_, i) => i).filter(i => !taken.has(i));
    g.hue = pick(world.dice, free.length ? free : COLOURS.map((_, i) => i));
    done.push(g);
  }
  for (const g of pieces) for (const part of joinedTo(world, g)) (part as Glass).hue = g.hue;
}
