import { KIT, START } from '../data/kit.ts';
import { FURNACE } from '../data/light.ts';
import { openAll } from '../data/panes.ts';
import { PLAY } from '../data/room.ts';
import { drawBalls } from '../draw/balls.ts';
import { Broken } from '../draw/broken.ts';
import { Draught } from '../draw/draught.ts';
import { Fires } from '../draw/fires.ts';
import { Flash } from '../draw/flash.ts';
import { Jolt } from '../draw/jolt.ts';
import { drawInside, drawWorld, fittings } from '../draw/scene.ts';
import { Sledge } from '../draw/sledge.ts';
import { Sparks } from '../draw/sparks.ts';
import { Spills } from '../draw/spills.ts';
import type { Stage } from '../draw/stage.ts';
import { Note } from '../draw/story/note.ts';
import { WallClock } from '../draw/story/wall-clock.ts';
import { Steel } from '../draw/steel.ts';
import { pegsOut } from '../rules/hanging/coming.ts';
import { fireAt } from '../rules/paying/fire.ts';
import { canTurn } from '../rules/unlocking/panes.ts';
import type { Hold, Point } from '../rules/world.ts';
import { Sound } from '../sound/sound.ts';
import { Clock } from './clock.ts';
import { Game } from './game.ts';
import { Hand } from './hand.ts';
import { Guide } from './guide.ts';
import { Keep } from './keep.ts';
import { Looks } from './looks.ts';
import { Loop } from './loop.ts';
import { paceOf } from './pace.ts';
import { Panel } from './panel.ts';
import { openScreen } from './screen.ts';
import { Choices } from './settings.ts';
import { Signs } from './signs.ts';
import { arrives, counts, doorOpens, doorShuts, flameCatches, platePressed, ropesRun, toolDown } from '../sound/scenes.ts';
import { Stopwatch } from './stopwatch.ts';
import { Tale } from './tale.ts';
import { Visit } from './visit.ts';

const asked = new URLSearchParams(location.search), seed = asked.get('seed'), streak = asked.has('streak'), tries = asked.has('try');
// what is only tried out is never saved
if (tries) openAll();
const keep = new Keep(), game = new Game(seed === null ? null : Number(seed), streak ? 'streak' : 'bolt', asked.has('slice1') ? KIT : null, keep.load());
/** How high the furnace burns while the player is at the window, between runs. */
const STIRS = 0.45;
/** How bright it is in there until the glass of a run has reached the heap. */
const GATHERS = 0.5;
/** Where the picture is thrown from when the fire catches with a bang. */
const FURNACE_AT = [PLAY.width, FURNACE.foot] as const;
const room = document.querySelector<HTMLCanvasElement>('#room')!, calm = new Choices();
/** The share of the points each way in the lighter picture. */
const LIGHTER = 0.66;
const clock = new Clock(), stopwatch = new Stopwatch(), guide = new Guide(game), broken = new Broken(), tool = new Sledge(), jolt = new Jolt(), flash = new Flash(() => calm.matches), fires = new Fires(new Sparks(() => calm.matches)), steel = new Steel(() => calm.matches), spills = new Spills(() => calm.matches), sound = new Sound();
const save = () => { if (!game.isNew && !tries) keep.save(game.kept); };
let draught: Draught | null = null, hand: Hand | null = null, visit: Visit | null = null, note: Note | null = null, wallClock: WallClock | null = null, looks: Looks | null = null, tale: Tale | null = null;

const loop = new Loop({
  doorOpens: () => sound.scene(doorOpens),
  doorShuts: hard => sound.scene(v => doorShuts(v, hard)),
  catches: i => sound.scene(v => flameCatches(v, i)),
  lowers: seconds => sound.scene(v => ropesRun(v, seconds, true)),
  arrives: () => sound.scene(arrives),
  hoists: () => sound.scene(v => ropesRun(v, 0.4, false)),
}, {
  swap() {
    draught?.leave();
    if (game.begun) game.next();
    game.coming = true;
    visit?.hang();
    broken.clear();
    spills.clear();
    fires.clear();
    steel.clear();
    jolt.hang();
  },
  look: () => looks?.change(game.look) ?? 0,
  lower() { if (!calm.matches) game.comeIn(); },
  rest: () => game.comeToRest(),
  begin() {
    draught?.arrive();
    game.begin();
  },
});

/** The brass plate, wherever the player is between runs. */
function goIn(): void {
  sound.wake();
  if (loop.moving) return loop.skip();
  if (!loop.between) return;
  sound.scene(platePressed);
  visit?.turn(false);
  if (loop.phase === 'start') game.coming = true;
  loop.goIn(game.world.glass.some(g => !g.free), tale !== null);
}

const signs = new Signs(game.kept.swings, {
  next: goIn,
  stop: () => game.stop(),
  steady() {
    game.turnSwings();
    save();
    return game.kept.swings;
  },
  turn(pane) {
    if (!canTurn(game.kept, pane)) return;
    game.turnPane(pane);
    save();
    sound.panes.knock();
  },
  mute() {
    sound.mute(!sound.muted);
    return sound.muted;
  },
  tick: share => sound.scene(v => counts(v, share)),
});
/** Makes the page, the sound and the picture as the player has set them. */
function felt(): void {
  const { text, volume, glass, ambience, light } = calm.now, root = document.documentElement, drawn = light ? 'light' : 'full';
  root.style.setProperty('--text', String(text / 100));
  document.body.classList.toggle('calm', calm.matches);
  sound.level(volume, glass, ambience);
  if (root.dataset.drawn && root.dataset.drawn !== drawn) dispatchEvent(new Event('resize'));
  root.dataset.drawn = drawn;
}
felt();
const panel = new Panel(calm, () => ({ kept: game.kept, isNew: game.isNew, steady: game.world.kit.steady > 0 }), {
  felt,
  clink: () => sound.clink(),
  steady() {
    game.turnSwings();
    save();
    return game.kept.swings;
  },
  replace(saved) {
    keep.replace(saved);
    location.reload();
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
  const part = clock.tick(now, () => game.step(calm.matches, loop.phase === 'run' ? held() : null), jolt.frozen, calm.matches ? 0 : jolt.slow), { passed, real } = clock, { world } = game;
  const run = stopwatch.tick(now, game.begun && !game.world.run.over);
  if (run) game.timed(run);
  if (calm.matches && world.events.some(e => e.type === 'helped')) game.comeToRest();
  jolt.advance(real);
  flash.advance(real);
  guide.hear(world.events);
  if (world.run.over && loop.phase === 'run') {
    loop.end();
    draught?.begin(world);
    sound.scene(toolDown);
  }
  for (const seen of [broken, spills, tool, fires, flash]) seen.hear(world.events);
  for (const struck of [jolt, sound]) struck.hear(world.events, world.kit.head);
  steel.hear(world);
  if (!calm.matches && world.events.some(e => e.type === 'over' && e.how === 'cleared')) stage.pile.jump(14);
  world.events = [];
  const away = visit?.here ?? false;
  loop.advance(real, draught?.on ?? false, world.kit.burners, visit?.approach.near ?? 0, calm.matches);
  if (visit) visit.up = loop.up;
  if (visit) visit.falls = world.coming !== undefined;
  tale?.advance(real, loop);
  if (tale?.over) tale = null;
  note?.write(tale?.written ?? 1);
  looks?.advance(real, loop.phase !== 'telling');
  broken.advance(passed, world);
  spills.advance(passed, world.glass, loop.phase === 'over', loop.phase === 'leaving');
  draught?.advance(real);
  sound.shardsLanded(broken.shards.rested, broken.shards.restedX);
  sound.spilt(spills.landed());
  for (const { speed, x } of broken.flats.landed()) sound.ironLands(speed, x);
  sound.frame(passed);
  sound.roar(loop.phase === 'telling' || loop.phase === 'opening' || loop.phase === 'run' ? fireAt(game.clock(part)).light * loop.door : STIRS * (visit?.approach.near ?? 0));
  tool.advance(real);
  fires.advance(passed, world, part, hand?.flameAt ?? null);
  steel.advance(passed, world, part);
  sound.balls(world, steel.cupped);
  if (visit) visit.may = loop.between && !game.isNew;
  visit?.advance(now / 1000);
  if (away) game.told('window');
  if (away && draught) draught.held = 0;
  draught?.heap.advance(real, game.kept.melted, (draught?.held ?? 0) * world.run.earned, !loop.between);
  signs.show(real, { loop, kept: game.kept, run: world.run, atWindow: away, steady: world.kit.steady > 0, isNew: game.isNew, held: draught?.held ?? 0 });
  if (visit) guide.show(loop, away, visit.view, hand?.touches ?? false);
  room.style.cursor = loop.phase === 'run' || away ? 'none' : visit?.asked ? 'pointer' : 'default';
  if (game.between) {
    save();
    looks?.fetch(game.looks);
  }
  return part;
}

const screen = openScreen((stage: Stage, at) => {
  const now = panel.timeAt(at);
  const part = advance(stage, now), { world } = game, inRun = loop.phase === 'run', flame = visit?.here || !inRun ? null : hand?.flameAt ?? null, stirs = STIRS * (visit?.approach.near ?? 0);
  const burning = fireAt(game.clock(part), calm.matches), coals = loop.between || loop.phase === 'leaving', told = tale?.fire(burning), furnace = told ? { ...told, light: told.light * loop.door } : coals ? { light: 0.4 * loop.door, height: 0.3, thrown: 0 } : { ...burning, light: burning.light * loop.door, thrown: burning.thrown * loop.door }, blaze = 1 + 0.5 * fires.flare(calm.matches), fed = draught?.heap.burns ?? 0, gathers = loop.phase === 'over' ? GATHERS * loop.door : 0, light = told ? furnace.light : Math.max(loop.phase === 'over' ? 0.17 : 0.06, stirs, gathers, furnace.light * blaze) + fed * 0.7;
  draught?.heap.paint();
  stage.begin({ seconds: now / 1000, furnace: light, thrown: Math.max(furnace.thrown, fed * 0.5), flames: [...(tale ? [tale.lamp] : []), ...fires.lights(world, part, flame, clock.passed)].slice(0, 8), day: tale?.day ?? 0, lamps: looks?.light ?? 1 }, () => {
    visit?.drawFar();
    tale?.drawFar();
    wallClock?.draw();
    note?.draw();
    looks?.draw();
    draught?.heap.draw(false);
    drawBalls(stage.props, world.balls.filter(b => b.behind), part);
  }, to => spills.drawFlat(stage.wet, to), () => drawInside(stage, world, part, broken, spills, visit?.lift));
  wallClock?.draw();
  note?.draw();
  draught?.heap.draw(true);
  visit?.drawNear();
  const ring = calm.matches ? undefined : world.shocks?.at(-1);
  stage.pile.ring = ring ? [ring.x, ring.far, 22 * (1 - ring.far / ring.reach)] : [0, 0, 0];
  fittings(stage.props, Math.max(stirs, gathers, furnace.height * blaze) + fed * 0.5, loop.phase === 'start' && tale ? -1 : Math.min(loop.flames, stirs ? world.heat.lit * (1 - stirs / STIRS) : world.heat.lit), world.kit.burners, steel.inPlace, loop.door, START.relight / world.kit.relight);
  drawWorld(stage, world, part, broken, fires, flash, visit?.lift, draught?.carried.poses(), pegsOut(world) ?? loop.pegs, loop.door);
  guide.draw(stage.props, loop, part, now / 1000, calm.matches);
  draught?.draw(stage.vessels);
  stage.layer();
  steel.draw(stage.props);
  stage.splash(spills);
  tale?.drawNear(stage.props);
  tool.draw(stage.props, visit?.here || !inRun ? null : hand?.hammerAt ?? null, world.kit.head);
  flash.draw(stage.props);
  fires.draw(stage.props, world, part, flame, calm.matches, !!visit?.lift);
  visit?.drawHand();
  stage.layer();
  const thrown = jolt.view(calm.matches, calm.now.shake / 100);
  stage.finish(visit?.jolt(thrown) ?? thrown, tale?.bent);
}, () => paceOf(game.kept), () => (calm.now.light ? LIGHTER : 1));
if (screen) {
  const { bed } = broken.shards;
  const gl = room.getContext('webgl2')!;
  draught = new Draught(gl, bed, screen.pile, screen.vessels.profiles, () => calm.matches, broken, fires.tails);
  const press = (at: Point) => {
    if (loop.moving) return loop.skip();
    if (loop.phase === 'start') return goIn();
    game.press(at);
  };
  note = new Note(gl);
  wallClock = new WallClock(gl);
  if (game.isNew) tale = new Tale(gl, () => calm.matches, play => sound.scene(play), () => jolt.bang(...FURNACE_AT));
  visit = new Visit(screen, gl, game, sound.panes, () => calm.matches);
  hand = new Hand(screen, press, streak ? at => game.draw(at) : null, () => visit!.here);
  looks = new Looks(gl, screen, game.look);
}
