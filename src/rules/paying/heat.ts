import { HEAT } from '../../data/bolt.ts';
import type { Kit } from '../../data/kit.ts';
import { DT, STEPS_PER_SECOND } from '../../data/motion.ts';
import type { Heat, World } from '../world.ts';

/** Relighting adds a little each step, so a whole burner can come out a hair short of one. */
const HAIR = 1e-9;

export const fullHeat = ({ burners }: Kit): Heat => ({ lit: burners, spent: 0, chain: 0, broke: 0 });

export const ready = (heat: Heat): boolean => heat.lit >= 1 - HAIR;

export function relight({ heat, kit }: World): void {
  heat.lit = Math.min(kit.burners, heat.lit + DT / kit.relight);
}

/** Puts out one burner, if a whole one is lit. */
export function spend(heat: Heat): boolean {
  if (!ready(heat)) return false;
  heat.lit -= 1;
  heat.spent++;
  return true;
}

/** Something broke. Returns how long the chain of breaks now is, which only the sound climbs with: the fire gets nothing back. */
export function chainOf(world: World): number {
  const { heat } = world;
  const carriesOn = heat.chain > 0 && world.step - heat.broke <= HEAT.chainWithin * STEPS_PER_SECOND;
  heat.chain = carriesOn ? heat.chain + 1 : 1;
  heat.broke = world.step;
  return heat.chain;
}
