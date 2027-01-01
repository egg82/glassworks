import { COLOURS } from '../data/colours.ts';
import { WHOLE } from '../data/glass.ts';
import { COLOUR } from '../draw/props.ts';
import { Broken } from '../draw/broken.ts';
import { drawWorld, fittings } from '../draw/scene.ts';
import { sledge } from '../draw/sledge.ts';
import type { Flame } from '../draw/shared.ts';
import { drop } from '../rules/hanging/hang.ts';
import { step } from '../rules/step.ts';
import { emptyWorld } from '../rules/world.ts';
import { Clock } from './clock.ts';
import { openScreen, playPlace } from './screen.ts';

/** A bench for judging looks: every kind of glass and the hammer, and a flame that goes wherever the pointer does. */
const world = emptyWorld(5);
WHOLE.forEach((kind, i) => drop(world, kind, 230 + i * 250, 420 + (i % 3) * 110).hue = i % COLOURS.length);
const clock = new Clock(), broken = new Broken(), hand = { x: 1230, y: 700 };

const stage = openScreen((stage, now) => {
  const part = clock.tick(now, () => step(world));
  const flames: Flame[] = [{ x: hand.x, y: hand.y - 14, strength: 1 }];
  stage.begin({ seconds: now / 1000, furnace: 1, flames }, () => {
    stage.props.glow(hand.x, hand.y - 8, 130, COLOUR.flame, 0.34);
  });
  fittings(stage.props, 1);
  drawWorld(stage, world, part, broken);
  sledge(stage.props, 1230, 930);
  stage.props.glow(hand.x, hand.y - 6, 40, COLOUR.flame, 0.4);
  stage.props.flame(hand.x, hand.y + 9, 19, 0.3);
  stage.layer();
  stage.finish();
});
if (stage) addEventListener('pointermove', e => [hand.x, hand.y] = playPlace(stage, e));
