import { WINDOW_HUE } from './tint.ts';
import { Clock } from '../../src/app/clock.ts';
import { openScreen, playPlace } from '../../src/app/screen.ts';
import { Broken } from '../../src/draw/broken.ts';
import { Slabs } from '../../src/draw/flat/slabs.ts';
import { drawWorld, fittings } from '../../src/draw/scene.ts';
import { Sledge } from '../../src/draw/sledge.ts';
import type { Stage } from '../../src/draw/stage.ts';
import { hit } from '../../src/rules/breaking/hit.ts';
import { addGlass } from '../../src/rules/hanging/hang.ts';
import { part } from '../../src/rules/hanging/ropes.ts';
import { step } from '../../src/rules/step.ts';
import { emptyWorld, type Glass, type RuleEvent } from '../../src/rules/world.ts';
import { Sound } from '../../src/sound/sound.ts';
import { Pane } from './pane.ts';
import { Plates } from './plates.ts';
import { Throws } from './throws.ts';
import type { Tool } from './ways.ts';

const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const world = emptyWorld(Date.now() % 1e6), clock = new Clock(), sound = new Sound(), broken = new Broken(), sledge = new Sledge(), throws = new Throws();
let tool: Tool = 'ball', pane: Pane, plates: Plates, slabs: Slabs;

function fresh(): void {
  pane?.forget();
  world.glass = []; world.ropes = []; world.racks = [];
  broken.clear(); plates.clear(); throws.clear();
  pane = new Pane(world, slabs, plates, WINDOW_HUE);
}

/** Tells the sounds that flat glass broke, as if it were a piece of the game's that weighs this much. */
function heard(kind: 'jar' | 'bottle' | 'belly', x: number, y: number, speed: number): void {
  const glass = { ...addGlass(world, kind, x, y) }, blow = { speed, x, y, by: 'glass' } as const;
  world.glass.pop();
  sound.hear([{ type: 'shattered', glass, blow, chain: 1, into: [], counts: false }]);
}

throws.arrives = (jar, x, y) => {
  const met = pane.hit(jar ? 'jar' : 'ball', x, y, broken.shards);
  if (!jar) {
    throws.goOn(x, y);
    if (met) heard('bottle', x, y, 700);
    return;
  }
  Object.assign(jar, { x, y, ox: x, oy: y, vy: -60, free: true });
  world.glass.push(jar);
  if (met) { hit(world, jar, { speed: 1000, x, y, by: 'glass' }); heard('jar', x, y, 900); }
};
throws.lands = (speed, x, y) => sound.hear([{ type: 'knock', speed, x, y, a: null as unknown as Glass, b: null }]);

function press(x: number, y: number): void {
  if (tool === 'hammer') {
    const met = pane.hit('hammer', x, y, broken.shards), event: RuleEvent = { type: 'swung', x, y, struck: [] };
    sledge.hear([event]);
    if (met) heard('bottle', x, y, 900); else sound.hear([event]);
    return;
  }
  const jar = tool === 'jar' ? addGlass(world, 'jar', x, y) : null;
  if (jar) {
    world.glass.pop();
    jar.hue = Math.floor(Math.random() * WINDOW_HUE);
  }
  throws.throw(x, y, jar);
}

function cutRopes(): void { for (const r of [...world.ropes]) part(world, r, 1, r.a.x, 130); }

function onStep(): void {
  step(world);
  // the rules let go of a rack that nothing holds, and the pane goes on by itself
  if (!pane.rack.free && !world.racks.includes(pane.rack)) pane.rack.free = true;
  if (!pane.step()) return;
  const { x, y } = pane.rack;
  heard('belly', x, y, 1600);
  sound.hear([{ type: 'land', body: null as unknown as Glass, speed: 1900, x, y }]);
  pane.land();
}

function frame(s: Stage, now: number): void {
  const past = clock.tick(now, onStep), dt = clock.passed;
  throws.advance(dt);
  sledge.advance(dt);
  broken.sheets.work(throws.jars());
  broken.hear(world.events);
  sound.hear(world.events);
  world.events = [];
  broken.advance(dt, world.glass);
  plates.advance(dt);
  sound.shardsLanded(broken.shards.rested, broken.shards.restedX);
  sound.frame(dt);
  s.begin({ seconds: now / 1000, furnace: 1, flames: [] }, () => throws.drawBehind(s.props));
  fittings(s.props, 1);
  if (pane.fallen) pane.drawFrame(s.props, past);
  glass = past;
  s.layer();
  glass = null;
  if (!pane.fallen) pane.drawFrame(s.props, past);
  drawWorld(s, { ...world, racks: [] }, past, broken);
  throws.draw(s.props, s.vessels);
  sledge.draw(s.props, null);
  s.layer();
  s.finish();
}

/** Set while the flat glass is due in the next layer, to how far the frame lies past the last step. */
let glass: number | null = null;
function drawFlat(s: Stage): void {
  const { vessels } = s, flush = vessels.flush.bind(vessels);
  vessels.flush = behind => {
    if (glass !== null) {
      pane.drawGlass(glass, behind);
      for (const p of plates.all) slabs.draw(p.slab, p, 1e3, WINDOW_HUE, behind);
    }
    flush(behind);
  };
}

const stage = openScreen(frame);
function choose(to: Tool): void {
  tool = to;
  for (const b of document.querySelectorAll<HTMLElement>('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === to));
}
const does: Record<string, () => void> = {
  1: () => choose('ball'), 2: () => choose('jar'), 3: () => choose('hammer'), c: cutRopes, r: fresh,
  m: () => { sound.mute(!sound.muted); find('#mute').setAttribute('aria-pressed', String(sound.muted)); },
};

if (stage) {
  slabs = new Slabs(find<HTMLCanvasElement>('#room').getContext('webgl2')!);
  plates = new Plates(slabs, broken.shards, WINDOW_HUE);
  plates.broke = (p, x) => { if (p.area > 2500) heard(p.area > 16000 ? 'jar' : 'bottle', x, p.y, 500 + p.vy * 0.4); };
  drawFlat(stage);
  fresh();
  choose(tool);
  // inside another page the keys go to that page until this one has the focus
  focus();
  document.addEventListener('pointerenter', () => focus());
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => sound.wake());
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
  find('#room').addEventListener('pointerdown', e => press(...playPlace(stage, e as PointerEvent)));
  for (const b of document.querySelectorAll<HTMLElement>('[data-key]')) b.onclick = () => does[b.dataset.key!]!();
  addEventListener('keydown', e => { if (!e.repeat && !e.ctrlKey && !e.metaKey) does[e.key.toLowerCase()]?.(); });
  Object.assign(window, { toy: { world, broken, stage, plates, throws, press, choose, cutRopes, fresh, pane: () => pane } });
}
