import { HAMMER_LINE } from '../data/room.ts';
import { fire, fly } from './acting/bolt.ts';
import { swingAt, swingOn } from './acting/hammer.ts';
import { aftermath } from './breaking/aftermath.ts';
import { move } from './moving/step.ts';
import { relight } from './paying/heat.ts';
import { fireLit, takePress, tend } from './run.ts';
import type { Point, World } from './world.ts';

/** One step of the whole room. `press` is where the player has pressed since the step before, if anywhere. */
export function step(world: World, press?: Point | null): void {
  if (fireLit(world)) relight(world.heat);
  swingOn(world);
  const at = takePress(world, press);
  if (at) (at[1] < HAMMER_LINE ? fire : swingAt)(world, ...at);
  move(world);
  aftermath(world);
  fly(world);
  tend(world);
}
