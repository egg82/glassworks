import { expect, test } from 'vitest';
import { KIT } from '../src/data/kit.ts';
import { PANES } from '../src/data/panes.ts';
import { hit } from '../src/rules/breaking/hit.ts';
import { hangsIn } from '../src/rules/hanging/newcomers.ts';
import { puzzleRoom } from '../src/rules/hanging/puzzle-room.ts';
import { GLASS } from '../src/data/glass.ts';
import { NEW_GLASS } from '../src/data/rooms.ts';
import { CLEARED_ADDS, WORTH } from '../src/data/worth.ts';
import { step } from '../src/rules/step.ts';
import { kitOf } from '../src/rules/unlocking/panes.ts';
import { wholeRun } from './whole-run.ts';

const places = (seed: number) => {
  const world = puzzleRoom(seed, KIT);
  for (let i = 0; i < 2000; i++) step(world);
  return world.glass.map(g => [g.kind, g.x, g.y, g.a]);
};

test('a seed always hangs and swings the same room', () => {
  expect(places(7)).toEqual(places(7));
  expect(places(7)).not.toEqual(places(8));
});

test('a new kind of glass hangs in the room it leads, with one other at most', () => {
  const kit = kitOf(PANES, PANES, () => 3);
  for (const owed of NEW_GLASS) for (let seed = 0; seed < 8; seed++) {
    const hung = hangsIn(puzzleRoom(seed, kit, false, { owes: [owed], sets: [] })), kinds = NEW_GLASS.filter(n => hung.includes(n));
    expect(kinds).toContain(owed);
    expect(kinds.length).toBeLessThan(3);
  }
});

test('a run earns what each piece that broke is worth, once, and a tenth more for a clear room', () => {
  for (const seed of [1, 2, 3, 4]) {
    const hung = puzzleRoom(seed, KIT).glass.filter(g => g.piece !== null), { world } = wholeRun(seed);
    const broke = () => hung.filter(g => !world.glass.some(q => q.id === g.id)).reduce((sum, g) => sum + (GLASS[g.kind].big ? 40 : WORTH[GLASS[g.kind].class]), 0);
    expect(world.run.over).toBeNull();
    expect(world.run.earned).toBe(broke());
    for (let i = 0; i < 1000 && !world.run.over; i++) {
      for (const g of world.glass) hit(world, g, { speed: 5000, x: g.x, y: g.y, by: 'hammer' });
      step(world);
    }
    expect(world.run.over).toMatchObject({ how: 'cleared' });
    expect(world.run.earned).toBe(Math.round(broke() * (1 + CLEARED_ADDS)));
  }
});

test('a whole run ends, with everything down and nothing lost', () => {
  for (const seed of [1, 2]) {
    const { world, ...run } = wholeRun(seed);
    expect(run).toMatchObject({ stillUp: 0, lost: 0 });
    expect(run.seconds).toBeLessThan(60);
    expect(run.smashed).toBeGreaterThan(run.hung / 2);
    expect(new Set(world.glass.map(g => g.piece).filter(p => p !== null)).size + run.smashed).toBe(run.hung);
  }
});
