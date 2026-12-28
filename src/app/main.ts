import { KIT } from '../data/kit.ts';
import { Broken } from '../draw/broken.ts';
import { Fires } from '../draw/fires.ts';
import { Flash } from '../draw/flash.ts';
import { Heap } from '../draw/heap.ts';
import { Jolt } from '../draw/jolt.ts';
import { refill } from '../draw/refill.ts';
import { drawInside, drawWorld, fittings } from '../draw/scene.ts';
import { Sledge } from '../draw/sledge.ts';
import { Sparks } from '../draw/sparks.ts';
import type { Stage } from '../draw/stage.ts';
import { Steel } from '../draw/steel.ts';
import { fireAt } from '../rules/paying/fire.ts';
import type { Hold, Point } from '../rules/world.ts';
import { Sound } from '../sound/sound.ts';
import { Broom } from './broom.ts';
import { Clock } from './clock.ts';
import { Controls } from './controls.ts';
import { Game } from './game.ts';
import { Hand } from './hand.ts';
import { Hint } from './hint.ts';
import { Keep } from './keep.ts';
import { paceOf } from './pace.ts';
import { openScreen } from './screen.ts';
import { Stopwatch } from './stopwatch.ts';
import { Visit } from './visit.ts';

const asked = new URLSearchParams(location.search), seed = asked.get('seed'), streak = asked.has('streak');
const keep = new Keep(), game = new Game(seed === null ? null : Number(seed), streak ? 'streak' : 'bolt', asked.has('slice1') ? KIT : null, keep.load());
/** How high the furnace burns while the player is at the window, between runs. */
const STIRS = 0.45;
const room = document.querySelector<HTMLCanvasElement>('#room')!, calm = matchMedia('(prefers-reduced-motion: reduce)');
const clock = new Clock(), stopwatch = new Stopwatch(), hint = new Hint(), broken = new Broken(), tool = new Sledge(), jolt = new Jolt(), flash = new Flash(() => calm.matches), fires = new Fires(new Sparks(() => calm.matches)), steel = new Steel(() => calm.matches), sound = new Sound();
const save = () => { if (!game.isNew) keep.save(game.kept); };
let broom: Broom | null = null, hand: Hand | null = null, visit: Visit | null = null;

const controls = new Controls(game.kept.swings, {
  again() {
    sound.wake();
    if (visit?.here && !game.begun) return visit.turn(false);
    broom?.end();
    if (!game.stopOrNext()) return;
    visit?.hang();
    broken.clear();
    broom?.heap.carried.clear();
    fires.clear();
    steel.clear();
    jolt.hang();
  },
  turn() { visit?.turn(!visit.here); },
  steady() {
    game.turnSwings();
    save();
    return game.kept.swings;
  },
  mute() {
    sound.mute(!sound.muted);
    return sound.muted;
  },
});
// Some phones let sound start only when the finger lifts.
for (const type of ['pointerdown', 'pointerup']) addEventListener(type, () => sound.wake());
document.addEventListener('visibilitychange', () => sound.pause(document.hidden));

/** Where the hammer swings on. For a hand that tires it does so wherever it is carried, but only at glass. */
function held(): Hold | null {
  const at = hand?.heldAt, carried = game.kept.swings ? hand?.hammerAt : null;
  return at ? { at, atAnything: true } : carried ? { at: carried, atAnything: false } : null;
}

/** Runs the rules up to now, and lets everything that is seen or heard take in what happened. */
function advance(stage: Stage, now: number): number {
  const part = clock.tick(now, () => game.step(calm.matches, held()), jolt.frozen, calm.matches ? 0 : jolt.slow), { passed, real } = clock, { world } = game;
  const run = stopwatch.tick(now, !game.between);
  if (run) game.timed(run);
  jolt.advance(real);
  flash.advance(real);
  broom?.hear(world.events);
  for (const seen of [broken, tool, fires, flash, jolt, sound]) seen.hear(world.events);
  steel.hear(world);
  if (!calm.matches && world.events.some(e => e.type === 'over' && e.how === 'cleared')) stage.pile.jump(14);
  world.events = [];
  broom?.advance(real);
  fires.tails.sweep(broom?.heap.back ?? null);
  broom?.carry(real, visit?.here ? null : hand, calm.matches);
  broken.advance(passed, world.glass);
  sound.shardsLanded(broken.shards.rested, broken.shards.restedX);
  sound.frame(passed);
  sound.roar(game.begun && !world.run.over ? fireAt(game.clock(part)).light : STIRS * (visit?.approach.near ?? 0));
  tool.advance(real);
  fires.advance(passed, world, part, hand?.flameAt ?? null);
  steel.advance(passed, world, part);
  sound.balls(world, steel.cupped);
  visit?.advance(now / 1000);
  controls.show(world, visit?.here ?? false, broom?.done ?? false, broom?.amount ?? 0);
  hint.advance(real, world.run.over !== null && !game.kept.swept && !visit?.here && !!broom?.ready && broom.heap.back === null);
  if (game.between) save();
  return part;
}

const screen = openScreen((stage: Stage, now) => {
  const part = advance(stage, now), { world } = game, flame = visit?.here ? null : hand?.flameAt ?? null, stirs = STIRS * (visit?.approach.near ?? 0);
  const furnace = fireAt(game.clock(part), calm.matches), blaze = 1 + 0.5 * fires.flare(calm.matches), fed = broom?.heap.flare ?? 0, light = Math.max(0.03, stirs, furnace.light * blaze) + fed * 1.3;
  stage.begin({ seconds: now / 1000, furnace: light, thrown: Math.max(furnace.thrown, fed * 0.8), flames: fires.lights(world, part, flame, clock.passed) }, () => visit?.drawFar(), () => drawInside(stage.props, world, part, broken, visit?.lift));
  visit?.drawNear();
  fittings(stage.props, Math.max(stirs, furnace.height * blaze) + fed * 0.8, stirs ? world.heat.lit * (1 - stirs / STIRS) : world.heat.lit, world.kit.burners, steel.inPlace);
  drawWorld(stage, world, part, broken, fires, flash, visit?.lift, broom?.heap.carried.poses());
  broom?.heap.draw(stage.vessels);
  stage.layer();
  broom?.rake.draw(stage.props);
  steel.draw(stage.props);
  tool.draw(stage.props, visit?.here || broom?.holds(hand?.at ?? null) ? null : hand?.hammerAt ?? null);
  flash.draw(stage.props);
  fires.draw(stage.props, world, part, flame, calm.matches);
  visit?.drawHand();
  stage.layer();
  const thrown = jolt.view(calm.matches);
  stage.finish(visit?.jolt(thrown) ?? thrown);
}, () => paceOf(game.kept));
if (screen) {
  const { bed } = broken.shards;
  refill(game.floor, bed, screen.pile, screen.vessels.profiles);
  const sweeps = broom = new Broom(game, bed, new Heap(bed, screen.pile, screen.vessels.profiles, fires.sparks), save);
  const press = (at: Point) => { sweeps.end(); game.press(at); };
  visit = new Visit(screen, room.getContext('webgl2')!, game, sound.panes, () => calm.matches);
  hand = new Hand(screen, press, streak ? at => game.draw(at) : null, () => visit!.here, sweeps);
}
room.style.cursor = 'none';
