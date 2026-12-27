import { Broken } from '../draw/broken.ts';
import { burners, Fires } from '../draw/fires.ts';
import { Jolt } from '../draw/jolt.ts';
import { drawWorld, fittings } from '../draw/scene.ts';
import { Sledge } from '../draw/sledge.ts';
import { Sparks } from '../draw/sparks.ts';
import { toyRoom } from '../rules/hanging/toy-room.ts';
import { step } from '../rules/step.ts';
import type { Point } from '../rules/world.ts';
import { Sound } from '../sound/sound.ts';
import { Clock } from './clock.ts';
import { Hand } from './hand.ts';
import { openScreen } from './screen.ts';

const asked = new URLSearchParams(location.search).get('seed');
const world = toyRoom(asked === null ? Math.floor(Math.random() * 2 ** 32) : Number(asked));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clock = new Clock(), broken = new Broken(), tool = new Sledge(), jolt = new Jolt(), fires = new Fires(new Sparks(() => calm.matches));
const sound = new Sound();
// Some phones let sound start only when the finger lifts.
for (const type of ['pointerdown', 'pointerup']) addEventListener(type, () => sound.wake());
/** Presses waiting for a step, one to each. */
const presses: Point[] = [];
let hand: Hand | null = null;

const screen = openScreen((stage, now) => {
  const part = clock.tick(now, () => step(world, presses.shift()), jolt.frozen), { passed, real } = clock, flame = hand?.flameAt ?? null;
  jolt.frozen = Math.max(0, jolt.frozen - real);
  jolt.advance(real);
  for (const seen of [broken, tool, fires, jolt, sound]) seen.hear(world.events);
  world.events = [];
  broken.advance(passed, world.glass);
  sound.shardsLanded(broken.shards.rested, broken.shards.restedX);
  sound.frame(passed);
  tool.advance(real);
  fires.advance(passed, world, part, flame);
  stage.begin({ seconds: now / 1000, furnace: 1, flames: fires.lights(world, part, flame, passed) }, () => {});
  fittings(stage.props, 1);
  burners(stage.props, world.heat.lit);
  drawWorld(stage, world, part, broken, fires);
  tool.draw(stage.props, hand?.hammerAt ?? null);
  fires.draw(stage.props, world, part, flame);
  stage.layer();
  stage.finish(jolt.view(calm.matches));
});
if (screen) hand = new Hand(screen, at => presses.push(at));
document.querySelector<HTMLElement>('#room')!.style.cursor = 'none';
