import { Broken } from '../draw/broken.ts';
import { drawWorld, fittings } from '../draw/scene.ts';
import { toyRoom } from '../rules/hanging/toy-room.ts';
import { step } from '../rules/step.ts';
import { Clock } from './clock.ts';
import { openScreen } from './screen.ts';

const asked = new URLSearchParams(location.search).get('seed');
const world = toyRoom(asked === null ? Math.floor(Math.random() * 2 ** 32) : Number(asked));
const clock = new Clock(), broken = new Broken();

openScreen((stage, now) => {
  const part = clock.tick(now, () => step(world));
  broken.hear(world.events);
  world.events = [];
  broken.shards.advance(clock.passed);
  stage.begin({ seconds: now / 1000, furnace: 1, flames: [] }, () => {});
  fittings(stage.props, 1);
  drawWorld(stage, world, part, broken);
  stage.finish();
});
