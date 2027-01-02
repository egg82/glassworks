import { AS_CRYSTAL, CRYSTAL } from '../../data/crystal.ts';
import { PALE_GLASS } from '../../data/colours.ts';
import { GLASS } from '../../data/glass.ts';
import { isFrail } from '../breaking/ring.ts';
import type { Glass, World } from '../world.ts';
import { joinedTo } from './ropes.ts';

/** Once a room's colours are dealt: gives all other glass that has next to no colour one that the kit deals, each time the one that hangs furthest off, so that only crystal is clear. China stays white. */
export function colourPale(world: World): void {
  const { glass, kit } = world, colours = kit.colours.filter(c => !PALE_GLASS.includes(c));
  for (const g of glass.filter(o => o.piece !== null && !GLASS[o.kind].rings && !GLASS[o.kind].painted && o.standsOn?.row === undefined && PALE_GLASS.includes(o.hue))) {
    const off = (hue: number) => Math.min(...glass.filter(o => o.hue === hue).map(o => Math.hypot(o.x - g.x, o.y - g.y)));
    const hue = colours.reduce((a, b) => (off(b) > off(a) ? b : a));
    for (const part of joinedTo(world, g)) (part as Glass).hue = hue;
  }
}

/**
 * Makes so many plain pieces of a room crystal, before its colours are dealt, each as far as can be from those before it, and rather by thin
 * glass than alone. It throws no dice. If there are to be rockets, one bottle is left for them. Returns whether there is any crystal now: two pieces at least, or none.
 */
export function placeCrystal(world: World, wanted: number): boolean {
  const { glass, kit, ropes } = world, left = kit.rockets ? glass.find(g => g.kind === 'bottle') : null;
  const may = glass.filter(g => AS_CRYSTAL[g.kind] && g.piece !== null && g !== left), many = Math.min(wanted, may.length);
  if (many < CRYSTAL.fewest) return false;
  const far = (a: Glass, b: Glass) => Math.hypot(a.x - b.x, a.y - b.y);
  const goes = new Map(may.map(g => {
    const near = new Set(glass.filter(o => o.piece !== g.piece && isFrail(world, o) && far(o, g) < CRYSTAL.near).map(o => o.piece)).size;
    return [g, 1 + Math.min(CRYSTAL.most, near) * CRYSTAL.company + ropes.filter(r => r.a.on === g && r.b.on).length * CRYSTAL.carries];
  }));
  const least = (g: Glass, of: readonly Glass[]) => Math.min(...of.filter(c => c !== g).map(c => far(c, g)));
  // from each piece in turn, always the best one to add, and then the best of all those
  const sets = may.map(first => {
    const set = [first], worth = (g: Glass) => goes.get(g)! * least(g, set);
    while (set.length < many) set.push(may.filter(g => !set.includes(g)).reduce((a, b) => (worth(b) > worth(a) ? b : a)));
    return { set, worth: Math.min(...set.map(g => least(g, set))) * set.reduce((sum, g) => sum + goes.get(g)!, 0) };
  });
  for (const g of sets.reduce((a, b) => (b.worth > a.worth ? b : a)).set) g.kind = AS_CRYSTAL[g.kind]!;
  return true;
}
