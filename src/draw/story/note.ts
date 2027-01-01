import { compile, texture, use, type GL, type Program } from '../gl.ts';
import { LIBRARY } from '../shaders/library.ts';
import { NOTE_FRAGMENT, NOTE_VERTEX } from '../shaders/note.ts';
import { write, type Hand } from './hand.ts';

const SIZE = 512;
const SPOUSE: Hand = { size: 46, leans: 0.24, climbs: -0.012, pen: 8, uneven: 1, ink: '#000' };
const MAGE: Hand = { size: 50, leans: 0.42, climbs: -0.075, pen: 11, uneven: 5, ink: '#000' };

/** The note from the one who is out, and what has been written in on it since. */
export class Note {
  private gl: GL;
  private program: Program;
  private ink: WebGLTexture;
  private paper: CanvasRenderingContext2D;
  private written = -1;

  constructor(gl: GL) {
    this.gl = gl;
    this.program = compile(gl, LIBRARY, NOTE_VERTEX, NOTE_FRAGMENT);
    this.ink = texture(gl, SIZE, SIZE, gl.RGBA8, true);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.paper = canvas.getContext('2d')!;
  }

  /** How much of what is written in is there, from 0 to 1. */
  write(part: number): void {
    if (part === this.written) return;
    this.written = part;
    const { gl, paper } = this;
    paper.clearRect(0, 0, SIZE, SIZE);
    write(paper, 'Back at six.', 34, 118, SPOUSE);
    write(paper, 'Please get', 34, 228, SPOUSE);
    write(paper, 'milk.', 52, 450, SPOUSE);
    write(paper, 'window +', 62, 356, MAGE, part);
    gl.bindTexture(gl.TEXTURE_2D, this.ink);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, paper.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  draw(): void {
    const { gl } = this;
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(gl, this.program, { ink: this.ink });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }
}
