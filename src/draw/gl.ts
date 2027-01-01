export type GL = WebGL2RenderingContext;

export interface Program { program: WebGLProgram; at: Map<string, WebGLUniformLocation> }
export interface Target { frame: WebGLFramebuffer; textures: WebGLTexture[]; width: number; height: number }
export type Value = WebGLTexture | number | readonly number[] | Float32Array;

/** Every program reads its lights and its view from this one block. */
export const SHARED_BLOCK = 'Shared';

/** A triangle that covers the whole target. `v` runs from 0 to 1, upward. */
export const FULL = `out vec2 v;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=q;gl_Position=vec4(q*2.-1.,0,1);}`;

export function compile(gl: GL, library: string, vertex: string, fragment: string, attributes: string[] = []): Program {
  const program = gl.createProgram();
  for (const [type, body] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${library}\n${body}`);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`${gl.getShaderInfoLog(shader)}\n${body.slice(0, 160)}`);
    gl.attachShader(program, shader);
  }
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link failed');
  const block = gl.getUniformBlockIndex(program, SHARED_BLOCK);
  if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(program, block, 0);
  const at = new Map<string, WebGLUniformLocation>();
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(program, i)!.name, where = gl.getUniformLocation(program, name);
    if (where) at.set(name.replace('[0]', ''), where);
  }
  return { program, at };
}

export function use(gl: GL, p: Program, values: Record<string, Value>): void {
  gl.useProgram(p.program);
  let unit = 0;
  for (const [name, value] of Object.entries(values)) {
    const at = p.at.get(name);
    if (!at) continue;
    if (typeof value === 'number') gl.uniform1f(at, value);
    else if (value instanceof WebGLTexture) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, value);
      gl.uniform1i(at, unit++);
    } else {
      const v = value as readonly number[];
      if (v.length === 2) gl.uniform2fv(at, v);
      else if (v.length === 3) gl.uniform3fv(at, v);
      else gl.uniform4fv(at, v);
    }
  }
}

export function texture(gl: GL, width: number, height: number, format: number, mips = false): WebGLTexture {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1, format, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export function target(gl: GL, width: number, height: number, formats: number[], mips = false): Target {
  const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height)), frame = gl.createFramebuffer();
  const textures = formats.map(f => texture(gl, w, h, f, mips));
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { frame, textures, width: w, height: h };
}

export function discard(gl: GL, t: Target): void {
  t.textures.forEach(x => gl.deleteTexture(x));
  gl.deleteFramebuffer(t.frame);
}

export function into(gl: GL, t: Target | null): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.frame : null);
  gl.viewport(0, 0, t ? t.width : gl.canvas.width, t ? t.height : gl.canvas.height);
}

let nothing: WebGLVertexArrayObject | null = null;
/** Runs a program over a whole target. */
export function pass(gl: GL, p: Program, to: Target | null, values: Record<string, Value>): void {
  into(gl, to);
  use(gl, p, values);
  gl.bindVertexArray((nothing ??= gl.createVertexArray()));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/** Lays a square whose vertex shader knows its four corners over the target. Colours come multiplied by their cover. */
export function square(gl: GL, p: Program, values: Record<string, Value>): void {
  gl.bindVertexArray(null);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  use(gl, p, values);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.disable(gl.BLEND);
}

/** Triangles gathered through a frame and drawn together. Each vertex is one row of numbers, split into attributes by `sizes`. */
export class Batch {
  readonly rows: Float32Array;
  private used = 0;
  private width: number;
  private array: WebGLVertexArrayObject;
  private buffer: WebGLBuffer;
  private gl: GL;

  constructor(gl: GL, sizes: number[], most: number) {
    this.gl = gl;
    this.width = sizes.reduce((a, b) => a + b, 0);
    this.rows = new Float32Array(this.width * most);
    this.array = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.rows.byteLength, gl.DYNAMIC_DRAW);
    let offset = 0;
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, this.width * 4, offset);
      offset += size * 4;
    });
  }

  add(...row: number[]): void {
    if (this.used + this.width > this.rows.length) return;
    this.rows.set(row, this.used);
    this.used += this.width;
  }

  /** Adds vertices that were worked out before. Returns where they start in `rows`, so that what has changed can be written over them, or -1 if they don't fit. */
  addAll(vertices: Float32Array): number {
    const from = this.used;
    if (from + vertices.length > this.rows.length) return -1;
    this.rows.set(vertices, from);
    this.used += vertices.length;
    return from;
  }

  /** Draws what was gathered over the target, and starts again. Colours come multiplied by their cover. */
  flush(p: Program, values: Record<string, Value>): void {
    if (!this.used) return;
    const { gl } = this;
    use(gl, p, values);
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.rows.subarray(0, this.used));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, this.used / this.width);
    gl.disable(gl.BLEND);
    this.used = 0;
  }
}
