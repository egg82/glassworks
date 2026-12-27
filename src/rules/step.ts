import { aftermath } from './breaking/aftermath.ts';
import { move } from './moving/step.ts';
import type { World } from './world.ts';

/** One step of the whole room. */
export function step(world: World): void {
  move(world);
  aftermath(world);
}
