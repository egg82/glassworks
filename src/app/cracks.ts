import { BLOW } from '../data/hammer.ts';
import type { KindName } from '../data/glass.ts';
import { Broken } from '../draw/broken.ts';
import { drawWorld, fittings } from '../draw/scene.ts';
import { viewFor, type View } from '../draw/view.ts';
import { hit } from '../rules/breaking/hit.ts';
import { drop } from '../rules/hanging/hang.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import { step } from '../rules/step.ts';
import { emptyWorld, type Glass } from '../rules/world.ts';
import { Clock } from './clock.ts';
import { openScreen, playPlace } from './screen.ts';

/** For judging cracks: a jar and a bottle to hit lightly, and the same two to hit hard. */
const HUNG: { kind: KindName; x: number; y: number; hue: number; speed: number }[] = [
  { kind: 'jar', x: 890, y: 430, hue: 2, speed: BLOW.clip }, { kind: 'bottle', x: 1070, y: 445, hue: 1, speed: BLOW.clip },
  { kind: 'jar', x: 1400, y: 430, hue: 0, speed: BLOW.full }, { kind: 'bottle', x: 1580, y: 445, hue: 3, speed: BLOW.full },
];
const CLOSE = { left: 760, right: 1700, middle: 430 };
const world = emptyWorld(Number(new URLSearchParams(location.search).get('seed') ?? Date.now() % 1e6));
const AGAIN_AFTER = 270;
const clock = new Clock(), broken = new Broken(), due: [number, number][] = [], hanging: (Glass | null)[] = HUNG.map(() => null);
let close = true;

function hang(i: number): void {
  const { kind, x, y, hue } = HUNG[i]!, g = drop(world, kind, x, y);
  g.hue = hue;
  hanging[i] = g;
}
HUNG.forEach((_, i) => hang(i));

function closeUp(width: number, height: number): View {
  if (!close) return viewFor(width, height);
  const scale = Math.min(width / (CLOSE.right - CLOSE.left), height / 420);
  return { scale, x: width / 2 - ((CLOSE.left + CLOSE.right) / 2) * scale, y: height / 2 - CLOSE.middle * scale, width, height };
}

const stage = openScreen((s, now) => {
  const part = clock.tick(now, () => step(world));
  broken.hear(world.events);
  for (const e of world.events) {
    const i = e.type === 'shattered' ? hanging.indexOf(e.glass) : -1;
    if (i >= 0) { hanging[i] = null; due.push([world.step + AGAIN_AFTER, i]); }
  }
  world.events = [];
  while (due[0] && due[0][0] <= world.step) hang(due.shift()![1]);
  broken.shards.advance(clock.passed);
  s.begin({ seconds: now / 1000, furnace: 1, flames: [] }, () => {});
  fittings(s.props, 1);
  drawWorld(s, world, part, broken);
  s.finish();
});

if (stage) {
  const refit = () => {
    stage.fit = closeUp;
    dispatchEvent(new Event('resize'));
    const { scale, x, width } = stage.view, at = (u: number) => `${((u * scale + x) / width) * 100}%`;
    document.querySelector<HTMLElement>('#light')!.style.left = at(980);
    document.querySelector<HTMLElement>('#hard')!.style.left = at(1490);
  };
  refit();
  document.querySelector('#room')!.addEventListener('pointerdown', e => {
    const [x, y] = playPlace(stage, e as PointerEvent);
    const i = hanging.findIndex(g => g && Math.abs(x - g.x) < SHAPES[g.kind].halfWidth && y > g.y + SHAPES[g.kind].top && y < g.y + SHAPES[g.kind].foot);
    const g = hanging[i];
    if (!g) return;
    g.spared = 0;
    hit(world, g, { speed: HUNG[i]!.speed, x, y, by: 'hammer' });
    g.vx += Math.sign(g.x - x || 1) * 60;
  });
  document.querySelector<HTMLButtonElement>('#size')!.onclick = e => {
    close = !close;
    (e.currentTarget as HTMLElement).textContent = close ? 'Show at game size' : 'Show close up';
    refit();
  };
  document.querySelector<HTMLButtonElement>('#fresh')!.onclick = () => {
    world.glass = []; world.ropes = []; due.length = 0;
    broken.sheets.clear();
    HUNG.forEach((_, i) => hang(i));
  };
}
