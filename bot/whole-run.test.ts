import { expect, test } from 'vitest';
import { KIT } from '../src/data/kit.ts';
import { puzzleRoom } from '../src/rules/hanging/puzzle-room.ts';
import { step } from '../src/rules/step.ts';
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

test('a whole run ends, with everything down and nothing lost', () => {
  for (const seed of [1, 2]) {
    const { world, ...run } = wholeRun(seed);
    expect(run).toMatchObject({ stillUp: 0, lost: 0 });
    expect(run.seconds).toBeLessThan(60);
    expect(run.smashed).toBeGreaterThan(run.hung / 2);
    expect(new Set(world.glass.map(g => g.piece).filter(p => p !== null)).size + run.smashed).toBe(run.hung);
  }
});
