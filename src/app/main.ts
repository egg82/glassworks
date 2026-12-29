import { KIT, START } from '../data/kit.ts';
import { SIDE } from '../data/light.ts';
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
import { Game } from './game.ts';
import { Hand } from './hand.ts';
import { Guide } from './guide.ts';
import { Keep } from './keep.ts';
import { Loop } from './loop.ts';
import { paceOf } from './pace.ts';
import { openScreen } from './screen.ts';
import { Signs } from './signs.ts';
import { arrives, counts, doorOpens, doorShuts, flameCatches, platePressed, ropesRun, toolDown } from '../sound/scenes.ts';
import { Stopwatch } from './stopwatch.ts';
import { Visit } from './visit.ts';

const asked = new URLSearchParams(location.search), seed = asked.get('seed'), streak = asked.has('streak');
const keep = new Keep(), game = new Game(seed === null ? null : Number(seed), streak ? 'streak' : 'bolt', asked.has('slice1') ? KIT : null, keep.load());
/** How high the furnace burns while the player is at the window, between runs. */
const STIRS = 0.45;
const room = document.querySelector<HTMLCanvasElement>('#room')!, calm = matchMedia('(prefers-reduced-motion: reduce)');
const clock = new Clock(), stopwatch = new Stopwatch(), guide = new Guide(game), broken = new Broken(), tool = new Sledge(), jolt = new Jolt(), flash = new Flash(() => calm.matches), fires = new Fires(new Sparks(() => calm.matches)), steel = new Steel(() => calm.matches), sound = new Sound();
const save = () => { if (!game.isNew) keep.save(game.kept); };
let broom: Broom | null = null, hand: Hand | null = null, visit: Visit | null = null;

const overFloor = (): boolean => hand?.at != null && hand.at[1] >= SIDE.foot;

const loop = new Loop({
  doorOpens: () => sound.scene(doorOpens),
  // the loud one means that a run is over
  doorShuts: hard => sound.scene(v => doorShuts(v, loop.since < 0.6 ? hard : hard * 0.35)),
  catches: i => sound.scene(v => flameCatches(v, i)),
  lowers: seconds => sound.scene(v => ropesRun(v, seconds, true)),
  arrives: () => sound.scene(arrives),
  hoists: () => sound.scene(v => ropesRun(v, 0.4, false)),
}, {
  swap() {
    broom?.end();
    if (game.begun) game.next();
    game.coming = true;
    visit?.hang();
    broken.clear();
    broom?.heap.carried.clear();
    fires.clear();
    steel.clear();
    jolt.hang();
  },
  begin: () => game.begin(),
});

/** The brass plate, wherever the player is between runs. */
function goIn(): void {
  sound.wake();
  if (loop.moving) return loop.skip();
  if (!loop.between) return;
  sound.scene(platePressed);
  visit?.turn(false);
  if (loop.phase === 'start') game.coming = true;
  loop.goIn(game.world.glass.some(g => !g.free));
}

const signs = new Signs(game.kept.swings, {
  next: goIn,
  stop: () => game.stop(),
  steady() {
    game.turnSwings();
    save();
    return game.kept.swings;
  },
  mute() {
    sound.mute(!sound.muted);
    return sound.muted;
  },
  fresh() {
    localStorage.removeItem('glassworks-parts');
    location.reload();
  },
  tick: share => sound.scene(v => counts(v, share)),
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
  const part = clock.tick(now, () => game.step(calm.matches, loop.phase === 'run' ? held() : null), jolt.frozen, calm.matches ? 0 : jolt.slow), { passed, real } = clock, { world } = game;
  const run = stopwatch.tick(now, game.begun && !game.world.run.over);
  if (run) game.timed(run);
  jolt.advance(real);
  flash.advance(real);
  broom?.hear(world.events);
  guide.hear(world.events);
  if (world.run.over && loop.phase === 'run') {
    loop.end();
    sound.scene(toolDown);
  }
  for (const seen of [broken, tool, fires, flash, jolt, sound]) seen.hear(world.events);
  steel.hear(world);
  if (!calm.matches && world.events.some(e => e.type === 'over' && e.how === 'cleared')) stage.pile.jump(14);
  world.events = [];
  const away = visit?.here ?? false, holds = !!broom && broom.heap.back !== null && !broom.shows;
  guide.advance(real, loop, broom, holds || overFloor(), away, calm.matches);
  loop.advance(real, guide.opens(broom), world.kit.burners, visit?.approach.near ?? 0, calm.matches);
  if (visit) visit.up = loop.up;
  broom?.advance(real);
  fires.tails.sweep(broom?.heap.back ?? null);
  broom?.carry(real, visit?.here ? null : hand, calm.matches);
  broken.advance(passed, world.glass);
  sound.shardsLanded(broken.shards.rested, broken.shards.restedX);
  sound.frame(passed);
  sound.roar(loop.phase === 'opening' || loop.phase === 'run' ? fireAt(game.clock(part)).light * loop.door : STIRS * (visit?.approach.near ?? 0));
  tool.advance(real);
  fires.advance(passed, world, part, hand?.flameAt ?? null);
  steel.advance(passed, world, part);
  sound.balls(world, steel.cupped);
  if (visit) visit.may = loop.between && !game.isNew;
  visit?.advance(now / 1000);
  if (away) game.told('window');
  signs.show(real, { loop, kept: game.kept, run: world.run, atWindow: away, steady: world.kit.steady > 0, swept: broom?.done ?? false, isNew: game.isNew });
  if (visit) guide.show(loop, broom, away, visit.view, hand?.touches ?? false);
  const working = loop.phase === 'run' || away || (broom?.holds(hand?.at ?? null) ?? false);
  room.style.cursor = working ? 'none' : visit?.asked ? 'pointer' : 'default';
  if (game.between) save();
  return part;
}

/** Between runs the glass on the floor is lit a little, and more where the rake is, so that it is seen what there is to do. */
function lanterns(): { x: number; y: number; strength: number }[] {
  if (loop.phase !== 'over' || !broom?.ready || visit?.here) return [];
  const come = Math.min(1, loop.since / 0.6);
  return [380, 1000, 1620].map(x => ({ x, y: 1235, strength: 0.75 * come })).concat({ x: (broom.heap.back ?? 1080) + 120, y: 1220, strength: broom.heap.back === null ? 0 : 1.1 });
}

const screen = openScreen((stage: Stage, now) => {
  const part = advance(stage, now), { world } = game, inRun = loop.phase === 'run', flame = visit?.here || !inRun ? null : hand?.flameAt ?? null, stirs = STIRS * (visit?.approach.near ?? 0);
  const burning = fireAt(game.clock(part), calm.matches), coals = loop.between || loop.phase === 'leaving', furnace = coals ? { light: 0.4 * loop.door, height: 0.3, thrown: 0 } : { ...burning, light: burning.light * loop.door, thrown: burning.thrown * loop.door }, blaze = 1 + 0.5 * fires.flare(calm.matches), fed = broom?.heap.flare ?? 0, light = Math.max(loop.phase === 'over' ? 0.17 : 0.06, stirs, furnace.light * blaze) + fed * 1.3;
  stage.begin({ seconds: now / 1000, furnace: light, thrown: Math.max(furnace.thrown, fed * 0.8), flames: [...lanterns(), ...fires.lights(world, part, flame, clock.passed)].slice(0, 8) }, () => visit?.drawFar(), () => drawInside(stage.props, world, part, broken, visit?.lift));
  visit?.drawNear();
  const ring = calm.matches ? undefined : world.shocks?.at(-1);
  stage.pile.ring = ring ? [ring.x, ring.far, 22 * (1 - ring.far / ring.reach)] : [0, 0, 0];
  fittings(stage.props, Math.max(stirs, furnace.height * blaze) + fed * 0.8, Math.min(loop.flames, stirs ? world.heat.lit * (1 - stirs / STIRS) : world.heat.lit), world.kit.burners, steel.inPlace, loop.door, START.relight / world.kit.relight);
  drawWorld(stage, world, part, broken, fires, flash, visit?.lift, broom?.heap.carried.poses(), loop.pegs);
  guide.draw(stage.props, loop, broom, part, now / 1000, calm.matches);
  broom?.heap.draw(stage.vessels);
  stage.layer();
  broom?.rake.draw(stage.props);
  steel.draw(stage.props);
  tool.draw(stage.props, visit?.here || !inRun ? null : hand?.hammerAt ?? null);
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
  const press = (at: Point) => {
    if (loop.moving) return loop.skip();
    if (loop.phase === 'start') return goIn();
    sweeps.end();
    game.press(at);
  };
  visit = new Visit(screen, room.getContext('webgl2')!, game, sound.panes, () => calm.matches);
  hand = new Hand(screen, press, streak ? at => game.draw(at) : null, () => visit!.here, sweeps);
}
