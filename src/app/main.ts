import { Meter } from './meter.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#room')!;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });

if (gl) {
  const meter = new Meter(gl, document.querySelector<HTMLElement>('#meter')!);
  const fit = () => {
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * density);
    canvas.height = Math.round(innerHeight * density);
  };
  const frame = (now: number) => {
    meter.around(now, () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.09, 0.06, 0.05, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    });
    requestAnimationFrame(frame);
  };
  addEventListener('resize', fit);
  fit();
  requestAnimationFrame(frame);
} else {
  document.body.append('This needs WebGL 2.');
}
