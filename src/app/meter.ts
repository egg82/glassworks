import { gpuTimer, type GpuTimer } from '../draw/timer.ts';

const KEEP = 180;

class Recent {
  private values: number[] = [];
  add(v: number): void {
    this.values.push(v);
    if (this.values.length > KEEP) this.values.shift();
  }
  text(): string {
    if (!this.values.length) return 'no reading yet';
    const s = [...this.values].sort((a, b) => a - b);
    const at = (p: number) => s[Math.min(s.length - 1, Math.floor(s.length * p))]!.toFixed(1);
    return `${at(0.5)} ms, 95th ${at(0.95)}`;
  }
}

/** The P readout: what a frame costs on this machine, and whatever `more` there is to say. */
export class Meter {
  private on: { frame: Recent; script: Recent; gpu: Recent; timer: GpuTimer | null; next: number } | null = null;
  private last = 0;
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null;
  private out: HTMLElement;
  private more: () => string[];

  constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext | null, out: HTMLElement, more: () => string[]) {
    this.canvas = canvas;
    this.gl = gl;
    this.out = out;
    this.more = more;
    addEventListener('keydown', e => {
      if (e.key.toLowerCase() === 'p' && !e.repeat) this.toggle();
    });
  }

  private toggle(): void {
    this.on = this.on ? null
      : { frame: new Recent(), script: new Recent(), gpu: new Recent(), timer: this.gl && gpuTimer(this.gl), next: 0 };
    this.last = 0;
    this.out.hidden = !this.on;
  }

  /** Runs one frame, timing it if the readout is open. */
  around(now: number, draw: () => void): void {
    const m = this.on;
    if (!m) return draw();
    if (this.last) m.frame.add(now - this.last);
    this.last = now;
    const from = performance.now();
    m.timer?.start();
    draw();
    m.timer?.stop(ms => m.gpu.add(ms));
    m.script.add(performance.now() - from);
    if (now < m.next) return;
    m.next = now + 500;
    const { width, height } = this.canvas;
    this.out.textContent = [
      `frame ${m.frame.text()}`, `script ${m.script.text()}`,
      m.timer ? `GPU ${m.gpu.text()}` : 'no GPU timer', `${width} x ${height}`,
      '', ...this.more(),
    ].join('\n');
  }
}
