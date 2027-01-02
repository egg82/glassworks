import { FIZZ } from '../../data/fizz.ts';
import { GLASS } from '../../data/glass.ts';
import type { Kit } from '../../data/kit.ts';
import { copyOutline } from '../moving/outline.ts';
import { SHAPES } from '../moving/shape.ts';
import { shuffled } from '../random.ts';
import type { Glass, World } from '../world.ts';
import type { Newcomer } from './newcomers.ts';

const { tie: TIE, foot: FOOT, halfWidth: HALF, reach: REACH } = SHAPES.fizz;

/** How far up its middle goes once a piece is a corked bottle, which hangs by the same rope. */
const upOf = (g: Glass): number => SHAPES[g.kind].tie - TIE;

/** Whether a corked bottle can hang in its place: it is small, hangs upright by its neck alone, holds nothing up, is plain glass, and the bottle would be clear of all else there, the bottles that are `put` already among it. */
function gives({ glass, ropes, joints, pegs, kit }: World, g: Glass, put: readonly Glass[]): boolean {
  const { class: size, flat, arm, holds, placed, part, rings } = GLASS[g.kind], on = ropes.filter(r => r.a.on === g || r.b.on === g), y = g.y + upOf(g);
  if (size === 'thick' || flat || arm || holds || placed || part || rings || g.piece === null || (kit.rockets && g.kind === 'bottle') || Math.abs(g.a) > 0.05) return false;
  if (!on.length || on.some(r => r.a.on === g || r.b.y !== SHAPES[g.kind].tie) || joints.some(j => j.a.on === g || j.b.on === g)) return false;
  return pegs.every(p => Math.hypot(p.x - g.x, p.y - y) > p.r + REACH) && glass.every(o => {
    const corked = put.includes(o), { halfWidth, top, foot, reach } = SHAPES[corked ? 'fizz' : o.kind], oy = o.y + (corked ? upOf(o) : 0), turned = Math.abs(o.a) > 0.05;
    return o === g || Math.abs(o.x - g.x) > (turned ? reach : halfWidth) + HALF + FIZZ.clear || oy + (turned ? -reach : top) > y + FOOT + FIZZ.clear || oy + (turned ? reach : foot) < y + TIE;
  });
}

/** How many bottles hang loose in a room that fizz leads: none beside the rack, whose bottles set each other off. */
export const looseIn = ({ glass }: World, { fizz }: Kit): number => (glass.some(g => g.kind === 'fizz' && g.standsOn) ? 0 : fizz);

/** Small pieces that so `many` corked bottles can take the place of, far from each other if that can be, or fewer if there are no more. What the room owes gives way to none. They have dice of their own. */
function placesFor(world: World, seed: number, owes: readonly Newcomer[], many: number): Glass[] {
  const may = shuffled({ state: (seed ^ 0x3f1220d5) >>> 0 }, world.glass.filter(g => !owes.includes(g.kind))), put: Glass[] = [];
  for (const apart of FIZZ.apart) for (const g of may) {
    if (put.length < many && !put.includes(g) && put.every(o => Math.hypot(o.x - g.x, o.y - g.y) >= apart) && gives(world, g, put)) put.push(g);
  }
  return put;
}

/** Whether so many bottles have a place as things hang now. */
export const bottlesFit = (world: World, seed: number, owes: readonly Newcomer[], many: number): boolean => placesFor(world, seed, owes, many).length === many;

/** The corked bottle hangs by the same ropes as what it takes the place of, and weighs as much, so that nothing in the room moves. */
function cork(world: World, g: Glass): void {
  const up = upOf(g);
  for (const { b } of world.ropes) if (b.on === g) b.y = TIE;
  g.y += up; g.oy += up;
  g.kind = 'fizz';
  g.toughness = GLASS.fizz.toughness;
  g.ii = 1 / SHAPES.fizz.inertia;
  g.placed = SHAPES.fizz.outline.map(copyOutline);
}

/** Puts corked bottles in the place of some small pieces of a room that hangs already, before its colours are dealt. */
export function placeFizz(world: World, seed: number, owes: readonly Newcomer[], many: number): void {
  for (const g of placesFor(world, seed, owes, many)) cork(world, g);
}
