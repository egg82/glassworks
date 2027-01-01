import { compile, use, type GL, type Program } from '../../src/draw/gl.ts';
import { LIBRARY } from '../../src/draw/shaders/library.ts';
import type { Mesh } from '../../src/rules/breaking/mesh.ts';
import { BROKEN, CRACK, FACE, FACE_VERTEX, RIM, RIM_VERTEX, VERTEX } from './shaders.ts';

/** How a flat piece lies: where the place `middle` of the sheet is, its turn, and how far it has tipped over about an axis. */
export interface Lie { x: number; y: number; turn: number; axis: number; tilt: number; middle: readonly [number, number] }
/** Some of a piece's triangles, for one program. */
interface Part { array: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number }
/** A piece of the sheet on the graphics card. Its corners keep their places on the sheet, so nothing moves when it comes loose. */
export interface Slab { face: Part; rim: Part; broken: Part; cracks: Part }

const CRACK_WIDTH = 2.6, EDGE = [2, 2, 4], FACES = [2, 1];

/** Draws glass that is flat: the sheet in its frame, and the plates that fall out of it. */
export class Slabs {
  private gl: GL;
  private programs: Record<keyof Slab, Program>;
  constructor(gl: GL) {
    this.gl = gl;
    const made = (fragment: string) => compile(gl, LIBRARY, VERTEX, fragment, ['q', 'n', 'e']), face = (vertex: string, fragment: string) => compile(gl, LIBRARY, vertex, fragment, ['q', 'e']);
    this.programs = { face: face(FACE_VERTEX, FACE), rim: face(RIM_VERTEX, RIM), broken: made(BROKEN), cracks: made(CRACK) };
  }

  /** `born` says when the crack along a side is first seen. */
  make(mesh: Mesh, cells: number[], born: (side: number) => number): Slab {
    const mine = new Set(cells), edge = new Set<number>(), { corners, sides } = mesh, broken: number[] = [], cracks: number[] = [];
    const lone = (k: number) => { const [a, b] = sides[k]!.cells; return !mine.has(a) || !mine.has(b); };
    for (const i of cells) for (const k of mesh.cells[i]!.sides) if (lone(k)) { edge.add(sides[k]!.a); edge.add(sides[k]!.b); }
    const quad = (k: number, nx: number, ny: number, torn: boolean) => {
      const a = corners[sides[k]!.a]!, b = corners[sides[k]!.b]!;
      for (const [j, u] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
        const p = j ? b : a, off = torn ? 0 : (u * 2 - 1) * CRACK_WIDTH;
        (torn ? broken : cracks).push(p.x + nx * off, p.y + ny * off, nx, ny, torn ? 1 : 2, u * 2 - 1, torn ? u : 0, torn ? 0 : born(k));
      }
    };
    const seen = new Set<number>();
    for (const i of cells) for (const k of mesh.cells[i]!.sides) {
      if (seen.has(k) || (!lone(k) && !sides[k]!.cut)) continue;
      seen.add(k);
      const a = corners[sides[k]!.a]!, b = corners[sides[k]!.b]!, d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / d, ny = (a.x - b.x) / d, c = mesh.cells[i]!;
      const away = nx * (a.x - c.x) + ny * (a.y - c.y) > 0 ? 1 : -1;
      quad(k, nx * away, ny * away, lone(k));
    }
    const ends = (i: number) => mesh.cells[i]!.corners.some(c => edge.has(c));
    return { face: this.face(mesh, cells.filter(i => !ends(i)), edge), rim: this.face(mesh, cells.filter(ends), edge), broken: this.upload(broken, EDGE), cracks: this.upload(cracks, EDGE) };
  }

  /** The faces of some cells. Each corner is worked out once for all the cells that meet there, and is 0 where the piece ends. */
  private face(mesh: Mesh, cells: number[], edge: Set<number>): Part {
    const rows: number[] = [], index: number[] = [], known = new Map<number, number>();
    const add = (p: { x: number; y: number }, inside: number) => rows.push(p.x, p.y, inside) / 3 - 1;
    const corner = (k: number) => { if (!known.has(k)) known.set(k, add(mesh.corners[k]!, edge.has(k) ? 0 : 1)); return known.get(k)!; };
    for (const i of cells) {
      const c = mesh.cells[i]!, middle = add(c, 1);
      c.corners.forEach((k, j) => index.push(middle, corner(k), corner(c.corners[(j + 1) % c.corners.length]!)));
    }
    return this.upload(rows, FACES, index);
  }

  private upload(rows: number[], sizes: number[], index?: number[]): Part {
    const { gl } = this, array = gl.createVertexArray(), buffer = gl.createBuffer(), buffers = [buffer], width = sizes.reduce((a, b) => a + b);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows), gl.STATIC_DRAW);
    let at = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, width * 4, at); at += n * 4; });
    if (index) {
      buffers.push(gl.createBuffer());
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]!);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return { array, buffers, count: index?.length ?? rows.length / width };
  }

  drop(s: Slab): void {
    for (const { array, buffers } of Object.values(s) as Part[]) { buffers.forEach(b => this.gl.deleteBuffer(b)); this.gl.deleteVertexArray(array); }
  }

  draw(s: Slab, at: Lie, now: number, hue: number, behind: WebGLTexture): void {
    const { gl } = this, values = { S: behind, at: [at.x, at.y], mid: at.middle, ax: [Math.cos(at.axis), Math.sin(at.axis)], lie: [at.turn, at.tilt, hue, 5], now };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const name of ['face', 'rim', 'cracks', 'broken'] as const) {
      const { array, count } = s[name];
      if (!count) continue;
      use(gl, this.programs[name], values);
      gl.bindVertexArray(array);
      if (name === 'face' || name === 'rim') gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, count);
    }
    gl.disable(gl.BLEND);
  }
}
