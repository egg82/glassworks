import { FIZZ } from '../../data/fizz.ts';
import { DT, GRAVITY } from '../../data/motion.ts';
import { BEAM, FLOOR, PLAY } from '../../data/room.ts';
import { become } from '../breaking/apart.ts';
import { hit } from '../breaking/hit.ts';
import { letGo, untie } from '../hanging/ropes.ts';
import { SHAPES } from '../moving/shape.ts';
import { between, roll } from '../random.ts';
import type { Blow, Glass, World } from '../world.ts';

/** A bottle that is off on its own foam: the blow that did it, the seconds it has been off and will be in all, which way it goes, how that bends, and for how much longer. */
export interface Fizzing { blow: Blow; off: number; lasts: number; way: number; bends: number; bendsFor: number }

/** It has lost its cork, and is off. */
export type FizzEvent = { type: 'fizzes'; glass: Glass };

/** The cork is out: all that held it lets go, and it sets out upwards, to one side or the way it has in its rack. */
function leave(world: World, g: Glass, f: Fizzing): void {
  const { dice } = world;
  f.lasts = between(dice, ...FIZZ.lasts) * world.kit.fizzLasts;
  const aside = () => between(dice, ...FIZZ.leaves) * (g.x < PLAY.width * 0.25 || (g.x < PLAY.width * 0.75 && roll(dice) < 0.5) ? 1 : -1);
  f.way = -Math.PI / 2 + (g.setsOut ?? aside());
  if (g.setsOut !== undefined) f.bendsFor = FIZZ.straight;
  delete g.standsOn;
  untie(world, g, Infinity);
  become(world, g, 'fizzOpen');
  letGo(world);
  world.events.push({ type: 'fizzes', glass: g });
}

/** Turns it back from the beam, the walls and the floor. Ropes don't stop it, and nothing else holds it below the beam. */
function turnBack(g: Glass, f: Fizzing): void {
  const near = SHAPES[g.kind].reach + FIZZ.turnsBack, c = Math.cos(f.way), s = Math.sin(f.way);
  if ((g.x < near && c < 0) || (g.x > PLAY.width - near && c > 0)) f.way = Math.PI - f.way;
  if ((g.y < BEAM + near && s < 0) || (g.y > FLOOR - near && s > 0)) f.way = -f.way;
  if (g.y < BEAM + near) g.vy = Math.max(0, g.vy);
}

function push(world: World, g: Glass, f: Fizzing): void {
  if ((f.bendsFor -= DT) <= 0) {
    f.bendsFor = between(world.dice, ...FIZZ.bendsFor);
    f.bends = between(world.dice, ...FIZZ.bends) * (roll(world.dice) < 0.5 ? -1 : 1);
  }
  f.way += f.bends * DT;
  turnBack(g, f);
  const left = Math.min(1, (f.lasts - f.off) / FIZZ.fades), c = Math.cos(f.way), s = Math.sin(f.way), gains = FIZZ.gains * left * DT;
  g.vx += (c * FIZZ.speed - g.vx) * gains;
  g.vy += (s * FIZZ.speed - g.vy) * gains - GRAVITY * FIZZ.carries * left * DT;
  // its foot goes first, as the foam leaves by its neck
  const to = Math.atan2(-c, s) + Math.sin(f.off * FIZZ.often * Math.PI * 2) * FIZZ.wags, turn = Math.atan2(Math.sin(to - g.a), Math.cos(to - g.a));
  g.w += (turn * FIZZ.turns - g.w) * Math.min(1, FIZZ.turns * left * DT);
}

/** Runs every bottle that is off on by one step. Its time passes wherever it is, and then it bursts from the blow that set it off. */
export function runFizz(world: World): void {
  for (const g of [...world.glass]) {
    const f = g.fizzing;
    if (!f || g.going) continue;
    if (!f.off) leave(world, g, f);
    f.off += DT;
    if (f.off < f.lasts) push(world, g, f);
    else hit(world, g, { ...f.blow, speed: g.toughness + g.struck + 1, x: g.x, y: g.y });
  }
}
