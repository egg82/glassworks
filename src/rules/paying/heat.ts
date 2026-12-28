import { HEAT } from '../../data/bolt.ts';
import { GLASS } from '../../data/glass.ts';
import type { Kit } from '../../data/kit.ts';
import { DT, STEPS_PER_SECOND } from '../../data/motion.ts';
import { fireLit } from '../run.ts';
import type { Glass, Heat, World } from '../world.ts';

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

/** Gives back what a broken piece is worth, and returns how long the chain of breaks now is. */
export function payFor(world: World, g: Glass): number {
  const { heat } = world, own = HEAT.back[GLASS[g.kind].class];
  const carriesOn = heat.chain > 0 && world.step - heat.broke <= HEAT.chainWithin * STEPS_PER_SECOND;
  heat.chain = carriesOn ? heat.chain + 1 : 1;
  heat.broke = world.step;
  if (fireLit(world)) heat.lit = Math.min(world.kit.burners, heat.lit + Math.min(own * HEAT.chainMost, own + HEAT.chainAdds * (heat.chain - 1)));
  return heat.chain;
}
