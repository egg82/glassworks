import { Stage } from '../draw/stage.ts';
import { Meter } from './meter.ts';

/** The canvas, the stage on it, and the frame loop. Returns null after telling the player why there is nothing to see. */
export function openScreen(frame: (stage: Stage, now: number) => void): Stage | null {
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
  const meter = new Meter(canvas, gl, document.querySelector<HTMLElement>('#meter')!);
  const fit = () => stage.resize(innerWidth, innerHeight, devicePixelRatio || 1);
  const tick = (now: number) => {
    meter.around(now, () => frame(stage, now));
    requestAnimationFrame(tick);
  };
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
