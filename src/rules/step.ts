import { HAMMER_LINE } from '../data/room.ts';
import { fire, fly } from './acting/bolt.ts';
import { throwAt, throwOn } from './acting/balls.ts';
import { steadyOn } from './acting/jump.ts';
import { begin, draw } from './acting/streak.ts';
import { holdAt, swingAt, swingOn } from './acting/hammer.ts';
import { runFizz } from './acting/fizz.ts';
import { runCrossbow } from './acting/crossbow.ts';
import { runRockets } from './acting/rockets.ts';
import { runShocks } from './acting/shock.ts';
import { aftermath } from './breaking/aftermath.ts';
import { goAlone } from './breaking/blast.ts';
import { movePlates } from './breaking/plates.ts';
import { helpOn, holdBack } from './hanging/helping.ts';
import { move } from './moving/step.ts';
import { relight } from './paying/heat.ts';
import { fireLit, takePress, tend } from './run.ts';
import type { Hold, Point, World } from './world.ts';

/**
 * One step of the whole room. `press` is where the player has pressed since the step before, if anywhere, and `drawn` is where
 * the pointer has been since then while held down, for a stroke. `held` is where the hammer swings on now, if it does.
 */
export function step(world: World, press?: Point | null, drawn: readonly Point[] = [], held: Hold | null = null): void {
  if (fireLit(world)) relight(world);
  swingOn(world);
  throwOn(world);
  const at = holdBack(world, takePress(world, press));
  if (at) (at[1] >= HAMMER_LINE ? swingAt : world.steel.left ? throwAt : world.fire === 'bolt' ? fire : begin)(world, ...at);
  if (held && world.run.begun !== null && !world.run.over) holdAt(world, held);
  for (const to of drawn) draw(world, to);
  runShocks(world);
  runRockets(world);
  runFizz(world);
  runCrossbow(world);
  move(world);
  movePlates(world);
  aftermath(world);
  fly(world);
  steadyOn(world);
  if (!helpOn(world)) tend(world);
  goAlone(world);
  if (world.coming && !--world.coming.left) delete world.coming;
  if (world.settles && !--world.settles) delete world.settles;
}
