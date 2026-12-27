/** Times what the graphics card spends on a frame. Null where the browser doesn't offer it. */
export interface GpuTimer {
  start(): void;
  /** Ends the frame and hands over, in milliseconds, whichever earlier frames have finished. */
  stop(done: (ms: number) => void): void;
}

const MOST_WAITING = 6;

export function gpuTimer(gl: WebGL2RenderingContext): GpuTimer | null {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return null;
  const waiting: WebGLQuery[] = [];
  let open: WebGLQuery | null = null;
  return {
    start() {
      if (waiting.length >= MOST_WAITING) return;
      open = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, open);
    },
    stop(done) {
      if (open) {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        waiting.push(open);
        open = null;
      }
      const spoiled = gl.getParameter(ext.GPU_DISJOINT_EXT) as boolean;
      while (waiting[0] && gl.getQueryParameter(waiting[0], gl.QUERY_RESULT_AVAILABLE)) {
        const query = waiting.shift()!;
        if (!spoiled) done((gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6);
        gl.deleteQuery(query);
      }
    },
  };
}
