import { fittings } from '../../src/draw/scene.ts';
import { drawPointer } from '../../src/draw/pointer.ts';
import { viewFor, type View } from '../../src/draw/view.ts';
import { openScreen } from '../../src/app/screen.ts';
import { Voices } from '../../src/sound/voices.ts';
import { PIECES } from './cut.ts';
import { fillingOf, flare, glowLeft, hear, isFilling, roar, type Filled } from './fill.ts';
import { Panes } from './glass.ts';
import { middleOf, paneAt, PANES, ROSE, touches } from './panes.ts';
import { GONE, Pieces } from './pieces.ts';
import { RINGS } from './rings.ts';
import { ENDS, fitting, homeAt, jolt, play, poseAt, type Fitting } from './ways.ts';

/** Does choosing a pane and setting it feel good? The round window from the game, ten panes, and how each goes home. */
const MOVES_FOR = 0.38;
const CLOSE = { top: 58, bottom: 1318 };
const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const voices = new Voices(), state = new Float32Array(PANES.length * 4), pose = new Float32Array(PANES.length * 4);
/** When each pane was pressed, how it goes home, and how many of a filling pane's sounds have been played. */
const set: { at: number; fit: Fitting | Filled; heard: number }[] = [];
let whole = false, now = 0, glass: Panes | null = null, pieces: Pieces | null = null, mouse: { x: number; y: number } | null = null, shown = -1, aimed = -1;
/** Close up or not, and when the view last began to move. */
let close = false, moved = -9, painted = false;
/** Which of the rings a set pane gives. */
let chosen = 0;
/** The note and the panes already set that a ring is tried out on. */
const TRY = { pane: 5, others: [0, 2, 4] };

const open = (i: number) => !set[i] && (PANES[i]!.ring === 0 || PANES.some((p, k) => set[k] && touches(p, PANES[i]!)));

function closeUp(width: number, height: number): View {
  const scale = Math.min(height / (CLOSE.bottom - CLOSE.top), width / (ROSE.r * 2.3));
  return { scale, x: width / 2 - ROSE.x * scale, y: height / 2 - ((CLOSE.top + CLOSE.bottom) / 2) * scale, width, height };
}
const middle = (v: View) => [(v.width / 2 - v.x) / v.scale, (v.height / 2 - v.y) / v.scale] as const;

/** How close the view is, from 0 in the room to 1 at the window. */
function nearness(): number {
  const t = Math.min(1, (now - moved) / (calm.matches ? 0.01 : MOVES_FOR)), k = t * t * (3 - 2 * t);
  return close ? k : 1 - k;
}
/** The view as it stands, part of the way between the two. */
function viewNow(width: number, height: number): View {
  const a = viewFor(width, height), b = closeUp(width, height), k = nearness(), scale = a.scale * (b.scale / a.scale) ** k;
  const [ax, ay] = middle(a), [bx, by] = middle(b), x = ax + (bx - ax) * k, y = ay + (by - ay) * k;
  return { scale, x: width / 2 - x * scale, y: height / 2 - y * scale, width, height };
}

function place(at: { x: number; y: number }): [number, number] {
  const { width, height } = find<HTMLCanvasElement>('#room'), v = viewNow(width, height);
  return [((at.x / innerWidth) * width - v.x) / v.scale, ((at.y / innerHeight) * height - v.y) / v.scale];
}

function turn(to: boolean): void {
  if (to === close) return;
  close = to;
  moved = now;
  painted = false;
  voices.hiss(0, 0.32, 0.03, to ? 500 : 380, 0.8, 'bandpass', 0.14);
  find('#turn').textContent = close ? 'Step back' : 'Look closer';
  look(-1);
}

/** Shows a pane on the brass plate, or puts the plate away. */
function look(i: number): void {
  aimed = i;
  const plate = find('#plate');
  plate.hidden = i < 0;
  if (i < 0) return;
  const p = PANES[i]!;
  plate.querySelector('b')!.textContent = p.name;
  plate.querySelector('span')!.textContent = set[i] || open(i) ? p.line : `${p.line}. ${p.ring === 1 ? 'Set the middle first' : 'Set the pane beside it first'}`;
  plate.querySelector('i')!.textContent = set[i] ? 'Set' : `${p.price} glass`;
}

function press(e: PointerEvent): void {
  const at = { x: e.clientX, y: e.clientY }, [x, y] = place(at), i = paneAt(x, y);
  mouse = at;
  if (!close) return turn(true);
  if (i < 0) { if (Math.hypot(x - ROSE.x, y - ROSE.y) > ROSE.r * 1.12) turn(false); return; }
  // a finger can't point first, so its first tap only shows the pane
  const read = e.pointerType !== 'touch' || shown === i;
  shown = i;
  look(i);
  if (!read) return;
  if (!open(i)) { if (!set[i]) voices.play('thud', 0.2, 1.6, 0); return; }
  const [u, v] = middleOf(PANES[i]!), out = Math.hypot(u, v), fit = whole ? fitting(i, PANES[i]!.ring === 1, out, calm.matches) : fillingOf(i, PIECES[i]!, out, calm.matches);
  set[i] = { at: now, fit, heard: 0 };
  if (whole) play(voices, fit, u * 0.4, ringOf(i)); else roar(voices);
  look(i);
}

/** Goes between setting a pane whole and filling it with pieces. */
function change(): void {
  whole = !whole;
  find('#way').innerHTML = `W &nbsp;${whole ? 'Fill it with pieces' : 'Set it whole'}`;
}

/** What rings pane `i` when it gets home, over the panes set before it, in the order they were set. */
function ringOf(i: number): (home: number) => void {
  return home => {
    const before = set.flatMap((s, k) => s && s.at < set[i]!.at ? [{ k, at: s.at }] : []).sort((a, b) => a.at - b.at);
    RINGS[chosen]!.sound(voices, i, home, before.map(s => s.k));
  };
}

/** Steps to the next ring and tries it out. */
function nextRing(): void {
  chosen = (chosen + 1) % RINGS.length;
  find('#ring').innerHTML = `E &nbsp;Ring: ${RINGS[chosen]!.name}`;
  voices.wake();
  RINGS[chosen]!.sound(voices, TRY.pane, 0, TRY.others);
}

function empty(): void { set.length = 0; shown = -1; look(aimed); }

/** Which way the panes just gone home knock what is at a place, and how hard, from 1. Only what is within `reach` of them feels it. */
function knock(x: number, y: number, reach: number): [number, number] {
  let kx = 0, ky = 0;
  if (!calm.matches) set.forEach((s, i) => {
    const [u, v] = middleOf(PANES[i]!), far = Math.hypot(x - u, y - v), hard = jolt(now - s.at - homeAt(s.fit));
    if (far > 0 && far < reach) { kx += (hard * (x - u)) / far; ky += (hard * (y - v)) / far; }
  });
  return [kx, ky];
}

/** Writes down how a pane is held just now, for the shader. */
function hold(i: number, glow: number): void {
  const s = set[i], p = PANES[i]!;
  if (!s) return state.set([-9, glow, 0, 0], i * 4);
  const age = Math.max(0, now - s.at);
  // an opening that is filling goes dark once pieces land in it, so that they stand out
  if (isFilling(s.fit) && age < homeAt(s.fit)) return state.set([-9, 0.05 + 0.31 * glowLeft(s.fit, age), 0, 0], i * 4);
  const { pivot } = s.fit, { turn, side, out, near, far, show } = poseAt(s.fit, age), [x, y] = middleOf(p), [kx, ky] = knock(x, y, 0.5);
  const r = Math.hypot(x, y), dx = r ? x / r : 0, dy = r ? y / r : -1;
  state.set([age - homeAt(s.fit), show, ...(pivot === ENDS[1] ? [far, near] : [near, far])], i * 4);
  pose.set([turn, side + 0.005 * (ky * dx - kx * dy), out + 0.005 * (kx * dx + ky * dy), pivot], i * 4);
}

/** Plays and draws the pieces of a pane that is filling. */
function fill(i: number): void {
  const s = set[i], [x, y] = middleOf(PANES[i]!);
  if (!s || !isFilling(s.fit)) return;
  const age = Math.max(0, now - s.at), since = age - homeAt(s.fit), [kx, ky] = knock(x, y, 0.5);
  s.heard = hear(voices, s.fit, i, x * 0.4, age, s.heard, ringOf(i));
  if (since < GONE) pieces!.add(i, s.fit.filling, age, since, [kx * 0.005 * ROSE.r, ky * 0.005 * ROSE.r]);
}

const screen = openScreen((stage, ms) => {
  now = ms / 1000;
  const arrived = now - moved >= (calm.matches ? 0.01 : MOVES_FOR), k = nearness();
  // the walls are painted for the room while the view moves, and once more, sharp, when it gets there
  if (!painted && (arrived || !close)) {
    stage.fit = close ? closeUp : viewFor;
    stage.resize(innerWidth, innerHeight, devicePixelRatio || 1);
    painted = arrived || !close;
  }
  const hover = mouse && close ? paneAt(...place(mouse)) : -1;
  if (hover !== aimed && !(hover < 0 && shown >= 0 && !mouse)) look(hover);
  PANES.forEach((_, i) => {
    const breath = calm.matches ? 1 : 0.85 + 0.15 * Math.sin(now * 2.1 + i);
    hold(i, open(i) ? (0.24 - 0.09 * k) * breath + (i === hover ? 0.20 : 0) : 0);
  });
  stage.begin({ seconds: now, furnace: 0.8, flames: mouse ? [{ x: place(mouse)[0], y: place(mouse)[1], strength: 0.5 }] : [] }, () => {});
  const gl = find<HTMLCanvasElement>('#room').getContext('webgl2')!, lively = calm.matches ? 0 : 1;
  glass ??= new Panes(gl);
  pieces ??= new Pieces(gl);
  glass.draw(state, pose, k, lively);
  PANES.forEach((_, i) => fill(i));
  pieces.draw(k, lively);
  fittings(stage.props, 0.7);
  for (const s of set) if (s && isFilling(s.fit)) flare(stage.props, now - s.at);
  if (mouse) drawPointer(stage.props, 'bolt', ...place(mouse), true, 0);
  stage.layer();
  const base = stage.view, v = viewNow(base.width, base.height), [cx, cy] = middle(v), [kx, ky] = knock(0, 0.01, 9);
  stage.finish({ zoom: base.scale / v.scale, shake: [cx - middle(base)[0] - kx * 2.5, middle(base)[1] - cy + ky * 2.5] });
});

if (screen) {
  const room = find('#room');
  find('#way').onclick = change;
  find('#ring').onclick = nextRing;
  find('#fresh').onclick = empty;
  find('#turn').onclick = () => turn(!close);
  find('#mute').onclick = () => { voices.mute(!voices.muted); find('#mute').setAttribute('aria-pressed', String(voices.muted)); };
  for (const type of ['pointerdown', 'pointerup']) addEventListener(type, () => voices.wake());
  document.addEventListener('visibilitychange', () => voices.pause(document.hidden));
  addEventListener('resize', () => { painted = false; });
  room.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
  room.addEventListener('pointerleave', () => { mouse = null; });
  room.addEventListener('pointerdown', press);
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.key.toLowerCase() === 'r') empty();
    else if (e.key.toLowerCase() === 'w') change();
    else if (e.key.toLowerCase() === 'e') nextRing();
    else if (e.key === 'Escape') turn(false);
  });
  Object.assign(window, { toy: { set, state } });
}
