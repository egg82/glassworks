import { Stage } from '../draw/stage.ts';
import { Meter } from './meter.ts';

/**
 * A frame that comes sooner than this after the last one is skipped, so a screen of 120 a second draws every other one, evenly.
 * Pressing F draws them all.
 */
const LEAST_MS = 9.5;

/** The canvas, the stage on it, and the frame loop. `more` is what else the P readout says, and `sharp` the share of the screen's points that is drawn each way. Returns null after telling the player why there is nothing to see. */
export function openScreen(frame: (stage: Stage, now: number) => void, more: () => string[] = () => [], sharp: () => number = () => 1): Stage | null {
  const canvas = document.querySelector<HTMLCanvasElement>('#room')!;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  let stage: Stage;
  try {
    if (!gl) throw new Error('This needs WebGL 2.');
    stage = new Stage(gl);
  } catch (e) {
    console.error(e);
    document.body.append('This game needs a browser with WebGL 2 and float textures.');
    return null;
  }
  const meter = new Meter(canvas, gl, document.querySelector<HTMLElement>('#meter')!, more);
  const fit = () => stage.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2) * sharp());
  let last = 0, held = true;
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (held && now - last < LEAST_MS) return;
    last = now;
    meter.around(now, () => frame(stage, now));
  };
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'f' && !e.repeat) held = !held; });
  addEventListener('resize', fit);
  fit();
  requestAnimationFrame(tick);
  return stage;
}

/** Where a pointer is, in play units. */
export function playPlace(stage: Stage, e: PointerEvent): [number, number] {
  const { scale, x, y, width, height } = stage.view;
  return [((e.clientX / innerWidth) * width - x) / scale, ((e.clientY / innerHeight) * height - y) / scale];
}
