import { drawPlain } from '../draw/plain.ts';
import { viewFor } from '../draw/view.ts';
import { toyRoom } from '../rules/hanging/toy-room.ts';
import { move } from '../rules/moving/step.ts';
import { Clock } from './clock.ts';
import { Meter } from './meter.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#room')!;
const pen = canvas.getContext('2d')!;
const meter = new Meter(canvas, null, document.querySelector<HTMLElement>('#meter')!);
const asked = new URLSearchParams(location.search).get('seed');
const world = toyRoom(asked === null ? Math.floor(Math.random() * 2 ** 32) : Number(asked));
const clock = new Clock();
let view = viewFor(1, 1);

function fit(): void {
  const density = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * density);
  canvas.height = Math.round(innerHeight * density);
  view = viewFor(canvas.width, canvas.height);
}

function frame(now: number): void {
  meter.around(now, () => {
    const part = clock.tick(now, () => move(world));
    world.events = [];
    drawPlain(pen, view, world, part);
  });
  requestAnimationFrame(frame);
}

addEventListener('resize', fit);
fit();
requestAnimationFrame(frame);
