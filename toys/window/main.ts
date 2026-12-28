import { fittings } from '../../src/draw/scene.ts';
import { drawPointer } from '../../src/draw/pointer.ts';
import { viewFor, type View } from '../../src/draw/view.ts';
import { openScreen } from '../../src/app/screen.ts';
import { Voices } from '../../src/sound/voices.ts';
import { Panes } from './glass.ts';
import { middleOf, paneAt, PANES, ROSE, touches } from './panes.ts';
import { CHOICES, play, SNAPS, WAY } from './ways.ts';

/** Does choosing a pane and setting it feel good? The round window from the game, ten panes, and how each clicks home. */
const MOVES_FOR = 0.38;
const CLOSE = { top: 58, bottom: 1318 };
const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const voices = new Voices(), state = new Float32Array(PANES.length * 4);
const set: { at: number; way: number; calm: boolean }[] = [];
let now = 0, chosen = 0, snap = 0, glass: Panes | null = null, mouse: { x: number; y: number } | null = null, shown = -1, aimed = -1;
/** Close up or not, and when the view last began to move. */
let close = false, moved = -9, painted = false;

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
  const way = PANES[i]!.ring === 1 ? CHOICES[chosen]!.way : WAY.key;
  set[i] = { at: now, way, calm: calm.matches };
  play(voices, way, i, middleOf(PANES[i]!)[0] * 0.4, snap);
  look(i);
}

function choose(to: number): void {
  chosen = to;
  document.querySelectorAll<HTMLElement>('[data-way]').forEach((b, i) => b.setAttribute('aria-pressed', String(i === chosen)));
}
function nextSnap(to: number): void {
  snap = to % SNAPS.length;
  find('#snap').textContent = `S  Snap: ${SNAPS[snap]}`;
}
function empty(): void { set.length = 0; shown = -1; look(aimed); }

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
    const s = set[i], breath = calm.matches ? 1 : 0.85 + 0.15 * Math.sin(now * 2.1 + i);
    state.set(s ? [Math.max(0, now - s.at), s.way, 0, s.calm ? 1 : 0] : [-1, 0, open(i) ? (0.24 - 0.09 * k) * breath + (i === hover ? 0.20 : 0) : 0, 0], i * 4);
  });
  stage.begin({ seconds: now, furnace: 0.8, flames: mouse ? [{ x: place(mouse)[0], y: place(mouse)[1], strength: 0.5 }] : [] }, () => {});
  glass ??= new Panes(find<HTMLCanvasElement>('#room').getContext('webgl2')!);
  glass.draw(state, k);
  fittings(stage.props, 0.7);
  if (mouse) drawPointer(stage.props, 'bolt', ...place(mouse), true, 0);
  stage.layer();
  const base = stage.view, v = viewNow(base.width, base.height), [cx, cy] = middle(v);
  stage.finish({ zoom: base.scale / v.scale, shake: [cx - middle(base)[0], middle(base)[1] - cy] });
});

if (screen) {
  const room = find('#room');
  nextSnap(0);
  find('#snap').onclick = () => nextSnap(snap + 1);
  CHOICES.forEach(({ name }, i) => { const b = find<HTMLButtonElement>(`[data-way="${i}"]`); b.textContent = `${i + 1}  ${name}`; b.onclick = () => choose(i); });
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
    if (/^[123]$/.test(e.key)) choose(Number(e.key) - 1);
    else if (e.key.toLowerCase() === 's') nextSnap(snap + 1);
    else if (e.key.toLowerCase() === 'r') empty();
    else if (e.key === 'Escape') turn(false);
  });
  Object.assign(window, { toy: { set, state } });
}
