import { GLASS } from '../data/glass.ts';
import { DT, STEPS_PER_SECOND } from '../data/motion.ts';
import { FIRE, SAFE, SETTLES } from '../data/run.ts';
import { isSlipping } from './moving/stand.ts';
import { clearedAdds } from './paying/worth.ts';
import type { Point, World } from './world.ts';

/** Seconds since the clock started. It stands still before the first press and once the run is over. */
export const clockOf = ({ step, run }: World): number =>
  run.begun === null ? 0 : ((run.over?.step ?? step) - run.begun) / STEPS_PER_SECOND;

export const fireLit = (world: World): boolean => clockOf(world) < FIRE.burns;

/** Something is still on its way: a bolt, a rocket, a crossbow's bolt, a plate of flat glass, a bottle that is off on its foam, glass about to fly apart or sliding off its board, or loose glass that hasn't settled. What isn't glass doesn't count. */
export const moving = (world: World): boolean =>
  world.bolts.length > 0 || world.plates.length > 0 || !!world.rockets?.length || !!world.crossbow?.shots.length || world.glass.some(g => g.going || g.fizzing || isSlipping(g) || (g.free && !GLASS[g.kind].notGlass && Math.hypot(g.vx, g.vy) >= SETTLES.below));

/** Marks everything that hangs now as what this run is counted against. */
export function hang(world: World, clockRuns: boolean): void {
  world.run = { begun: clockRuns ? world.step : null, hung: new Set(world.glass.flatMap(g => [g, ...(g.packed ?? [])]).map(g => g.piece).filter(p => p !== null)).size, smashed: 0, earned: 0, out: false, quiet: 0, over: null };
}

function end(world: World, how: 'cleared' | 'stopped' | 'out'): void {
  world.run.over = { how, step: world.step };
  if (how === 'cleared') world.run.earned += clearedAdds(world.run);
  world.hammer.kept = null;
  world.stroke = null;
  world.events.push({ type: 'over', how });
}

/** The player stops the run. Returns whether it stopped: not before it began, nor in its first second, nor twice. */
export function stop(world: World): boolean {
  if (world.run.over || clockOf(world) < SAFE) return false;
  end(world, 'stopped');
  return true;
}

/** Takes a press for the run: the first starts the clock and still counts, and after the end none does anything. */
export function takePress(world: World, press: Point | null | undefined): Point | null {
  if (!press) return null;
  const { run } = world;
  if (run.over) {
    world.events.push({ type: 'idle', x: press[0], y: press[1] });
    return null;
  }
  run.begun ??= world.step;
  return press;
}

/** Puts the fire out when its time is up, and ends the run once the room is clear or has settled after that. No bottle is still off then. */
export function tend(world: World): void {
  const { run, heat } = world;
  if (run.over) return;
  if (run.hung > 0 && run.smashed >= run.hung) return end(world, 'cleared');
  if (run.begun === null || fireLit(world)) return;
  if (!run.out) {
    run.out = true;
    heat.lit = 0;
    world.events.push({ type: 'fireOut' });
  }
  run.quiet = moving(world) ? 0 : run.quiet + DT;
  if (run.quiet >= SETTLES.waits || (clockOf(world) >= FIRE.burns + SETTLES.most && !world.glass.some(g => g.fizzing))) end(world, 'out');
}
