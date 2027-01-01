import { GLASS } from '../../data/glass.ts';
import { START } from '../../data/kit.ts';
import { ROOM } from '../../data/rooms.ts';
import { STILL } from '../../data/still.ts';
import { SHAPES } from '../moving/shape.ts';
import { pick } from '../random.ts';
import type { Glass, World } from '../world.ts';
import { colourOf, type Newcomer } from './newcomers.ts';
import { joinedTo } from './ropes.ts';

/** How far a piece reaches to its left and right. The big one reaches as far as its parts do. */
const reach = (g: Glass): readonly [number, number] => (g.kind === 'belly' ? [STILL.left, STILL.right] : [SHAPES[g.kind].halfWidth, SHAPES[g.kind].halfWidth]);

/** Whether two pieces hang side by side, or one above the other. */
export function beside(a: Glass, b: Glass): boolean {
  const [left, right] = a.x < b.x ? [a, b] : [b, a];
  return right.x - reach(right)[0] - left.x - reach(left)[1] < ROOM.beside;
}

/** How many pieces have a colour that is new. */
const NEW_ON = 2;

/** Deals the kit's colours to all that has none of its own, so that no piece has the colour of one beside it, or that of the piece furthest off where they are too few, and none comes twice while another could. A colour that is owed goes on some pieces first, then the big one is dealt one that a pane brought, and parts take the colour of what they are joined to. */
export function dealColours(world: World, owes: readonly Newcomer[] = []): void {
  const { dice, kit: { colours } } = world;
  const pieces = world.glass.filter(g => g.piece !== null).sort((a, b) => Number(b.kind === 'belly') - Number(a.kind === 'belly') || a.x - b.x), done: Glass[] = [];
  const give = (g: Glass, hue: number) => { g.hue = hue; done.push(g); };
  for (const g of pieces) if (GLASS[g.kind].own !== undefined) give(g, GLASS[g.kind].own!);
  for (const hue of colours.filter(c => owes.includes(colourOf(c)))) for (let n = 0; n < NEW_ON; n++) {
    const may = pieces.filter(g => !done.includes(g) && !done.some(d => d.hue === hue && beside(d, g)));
    if (may.length) give(pick(dice, may), hue);
  }
  for (const g of pieces.filter(p => !done.includes(p))) {
    const taken = new Set(done.filter(d => beside(d, g)).map(d => d.hue)), may = g.kind === 'belly' ? colours.filter(c => !START.colours.includes(c)) : colours;
    const free = (may.length ? may : colours).filter(c => !taken.has(c)), unused = free.filter(c => !done.some(d => d.hue === c));
    const off = (hue: number) => Math.min(...done.filter(d => d.hue === hue).map(d => Math.hypot(d.x - g.x, d.y - g.y)));
    give(g, free.length ? pick(dice, unused.length ? unused : free) : colours.reduce((a, b) => (off(b) > off(a) ? b : a)));
  }
  for (const g of pieces) for (const part of joinedTo(world, g)) (part as Glass).hue = g.hue;
}
