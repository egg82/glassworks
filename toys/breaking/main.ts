import { Clock } from '../../src/app/clock.ts';
import { openScreen, playPlace } from '../../src/app/screen.ts';
import { BLOW } from '../../src/data/hammer.ts';
import { GLASS, type KindName } from '../../src/data/glass.ts';
import { DT } from '../../src/data/motion.ts';
import { PLAY } from '../../src/data/room.ts';
import { Broken } from '../../src/draw/broken.ts';
import { drawWorld, fittings } from '../../src/draw/scene.ts';
import type { View } from '../../src/draw/view.ts';
import { hit } from '../../src/rules/breaking/hit.ts';
import { drop } from '../../src/rules/hanging/hang.ts';
import { part } from '../../src/rules/hanging/ropes.ts';
import { SHAPES } from '../../src/rules/moving/shape.ts';
import { step } from '../../src/rules/step.ts';
import { emptyWorld, type Glass } from '../../src/rules/world.ts';
import { Sound } from '../../src/sound/sound.ts';
import { Deep } from './deep.ts';
import { TwoWays } from './sides.ts';

/** The same four pieces twice. What is done to one is done to its twin, and only where the cracks run differs. */
const KINDS: readonly { kind: KindName; hue: number }[] = [{ kind: 'flask', hue: 3 }, { kind: 'float', hue: 5 }, { kind: 'bottle', hue: 2 }, { kind: 'chimney', hue: 1 }];
const FIRST = [430, 1435] as const, APART = 200, HANGS = 520;
/** Seconds until a broken piece hangs again. */
const AGAIN = 2.6;
/** What is shown: enough of the room to see glass fall and land, and no more. */
const SEEN = { left: 270, right: 2190, top: 215 };
const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;

const world = emptyWorld(Date.now() % 1e6), clock = new Clock(), sound = new Sound(), broken = new Broken();
/** Which side is real: 0 is the left. Picked at random, so nobody knows until they ask. */
let real = Math.random() < 0.5 ? 0 : 1, how = 1, slow = false, told = false;
const sideOf = (g: { x: number }) => (g.x < PLAY.width / 2 ? 0 : 1);
const homes = new Map<number, number>(), sheets = new TwoWays(g => homes.get(g.seed) === real);
Object.assign(broken, { sheets });

const hung: (Glass | null)[][] = [[], []], due: { at: number; i: number }[] = [];
/** Hangs a piece on both sides. Twins have seeds one apart: near enough to tell the sides by, and each way draws its own cracks anyway. */
function hang(i: number): void {
  const { kind, hue } = KINDS[i]!, seed = Math.floor(Math.random() * 2 ** 30) * 2;
  for (const side of [0, 1] as const) {
    const g = drop(world, kind, FIRST[side] + i * APART, HANGS);
    g.hue = hue;
    g.seed = seed + side;
    homes.set(g.seed, side);
    hung[side]![i] = g;
  }
}
function fresh(): void {
  world.glass = []; world.ropes = []; world.joints = [];
  due.length = 0;
  homes.clear();
  broken.clear();
  broken.shards.all = [];
  KINDS.forEach((_, i) => hang(i));
}

/** Knocks a piece and its twin at the same place on each, equally hard. */
function strike(i: number, dx: number, dy: number): void {
  for (const g of [hung[0]![i], hung[1]![i]]) {
    if (!g || !world.glass.includes(g)) continue;
    if (how === 2) {
      const rope = world.ropes.find(r => r.a.on === g || r.b.on === g);
      if (rope) part(world, rope, 1, g.x, g.y + SHAPES[g.kind].tie - 60);
      continue;
    }
    g.spared = 0;
    hit(world, g, { speed: how ? BLOW.full : Math.min(BLOW.clip, g.toughness * 0.8), x: g.x + dx, y: g.y + dy, by: 'hammer' });
    g.vx += Math.sign(-dx || 1) * (how ? 120 : 45);
  }
}

/** Both twins hang again together, once neither is left. */
function rehang(): void {
  KINDS.forEach((_, i) => {
    const pair = [hung[0]![i], hung[1]![i]], up = pair.filter(g => g && world.glass.includes(g) && !(g.free && g.onFloor));
    if (up.length || due.some(d => d.i === i)) return;
    due.push({ at: world.step + AGAIN / DT, i });
  });
  while (due[0] && due[0].at <= world.step) {
    const { i } = due.shift()!;
    world.glass = world.glass.filter(g => g !== hung[0]![i] && g !== hung[1]![i]);
    hang(i);
  }
}

function fit(width: number, height: number): View {
  // the floor stands clear of the buttons
  const under = height * (66 / innerHeight), scale = Math.min(width / (SEEN.right - SEEN.left), (height - under) / (PLAY.height - SEEN.top));
  return { scale, x: width / 2 - PLAY.width / 2 * scale, y: height - under - PLAY.height * scale, width, height };
}

function words(): void {
  for (const [side, id] of [[0, '#a'], [1, '#b']] as const) {
    // the number of pieces would give the real side away, so it waits for the answer too
    const w = Number(side === real), out = find(`${id} span`), cost = sheets.left[w] ? `. ${sheets.left[w]} pieces last time. Cracks took ${sheets.worst[w]!.toFixed(1)} ms of the slowest frame` : '';
    const text = told ? (w ? 'Real' : 'Ours') + cost : '';
    if (out.innerText !== text) out.innerText = text;
  }
}

let owed = 0;
const stage = openScreen((s, now) => {
  // slow motion lets every sixth step through
  const past = clock.tick(now, () => { if (slow && ++owed % 6) return; step(world); }), dt = slow ? clock.passed / 6 : clock.passed;
  broken.hear(world.events);
  sound.hear(world.events);
  world.events = [];
  rehang();
  broken.advance(dt, world.glass);
  sound.shardsLanded(broken.shards.rested, broken.shards.restedX);
  sound.frame(clock.passed);
  words();
  s.begin({ seconds: now / 1000, furnace: 1, flames: [] }, () => {});
  fittings(s.props, 1);
  drawWorld(s, world, slow ? 1 : past, broken);
  s.finish();
});

/** Both sides get it at once, so it never gives the real side away. */
const deep = stage && new Deep(document.querySelector<HTMLCanvasElement>('#room')!.getContext('webgl2')!, stage);
const pressed = (q: string, on: boolean) => find(q).setAttribute('aria-pressed', String(on));
function choose(to: number): void { how = to; for (const i of [0, 1, 2]) pressed(`[data-how="${i}"]`, i === how); }
const does: Record<string, () => void> = {
  1: () => choose(0), 2: () => choose(1), 3: () => choose(2),
  s: () => { slow = !slow; pressed('#slow', slow); },
  d: () => { if (deep) { deep.depth = deep.depth === 'flat' ? 'deep' : 'flat'; pressed('#deep', deep.depth !== 'flat'); } },
  t: () => { told = !told; pressed('#tell', told); },
  m: () => { sound.mute(!sound.muted); pressed('#mute', sound.muted); },
  x: () => {
    real = Math.random() < 0.5 ? 0 : 1;
    told = false;
    pressed('#tell', false);
    sheets.worst.fill(0);
    sheets.left.fill(0);
    fresh();
  },
};

if (stage) {
  stage.fit = fit;
  const refit = () => { for (const [side, id] of [[0, '#a'], [1, '#b']] as const) find(id).style.left = `${(((FIRST[side] + 1.5 * APART) * stage.view.scale + stage.view.x) / stage.view.width) * 100}%`; };
  addEventListener('resize', refit);
  dispatchEvent(new Event('resize'));
  choose(how);
  fresh();
  for (const type of ['pointerdown', 'pointerup']) addEventListener(type, () => sound.wake());
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
  find('#room').addEventListener('pointerdown', e => {
    const [x, y] = playPlace(stage, e as PointerEvent), pieces = hung[sideOf({ x })]!;
    const i = pieces.findIndex(g => g && world.glass.includes(g) && Math.abs(x - g.x) < SHAPES[g.kind].halfWidth + 14 && y > g.y + SHAPES[g.kind].top - 14 && y < g.y + SHAPES[g.kind].foot + 14), g = pieces[i];
    if (g) strike(i, x - g.x, y - g.y);
  });
  for (const [id, key] of [['#slow', 's'], ['#deep', 'd'], ['#swap', 'x'], ['#tell', 't'], ['#mute', 'm'], ['[data-how="0"]', '1'], ['[data-how="1"]', '2'], ['[data-how="2"]', '3']] as const) find(id).onclick = () => does[key]!();
  addEventListener('keydown', e => { if (!e.repeat && !e.ctrlKey && !e.metaKey) does[e.key.toLowerCase()]?.(); });
  Object.assign(window, { toy: { world, hung, sheets, broken, deep, stage, GLASS, isReal: () => real } });
}
