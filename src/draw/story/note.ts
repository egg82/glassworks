import { NOTE } from '../../data/story.ts';
import { compile, texture, use, type GL, type Program } from '../gl.ts';
import { LIBRARY } from '../shaders/library.ts';
import { NOTE_FRAGMENT, NOTE_VERTEX } from '../shaders/note.ts';
import { write, type Hand } from './hand.ts';

const WIDTH = 512, HEIGHT = Math.round((WIDTH * NOTE.height) / NOTE.width);
const SPOUSE: Hand = { size: 33, leans: 0.24, climbs: -0.012, pen: 8, uneven: 1, ink: '#000' };
const MAGE: Hand = { size: 29, leans: 0.42, climbs: -0.07, pen: 7, uneven: 5, ink: '#000' };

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
    this.ink = texture(gl, WIDTH, HEIGHT, gl.RGBA8, true);
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.paper = canvas.getContext('2d')!;
  }

  /** How much of what is written in is there, from 0 to 1. */
  write(part: number): void {
    if (part === this.written) return;
    this.written = part;
    const { gl, paper } = this;
    paper.clearRect(0, 0, WIDTH, HEIGHT);
    write(paper, 'Back at six.', 28, 118, SPOUSE);
    write(paper, 'Please get milk.', 28, 278, SPOUSE);
    write(paper, '^', 309, 303, MAGE, part * 8);
    write(paper, 'window +', 200, 219, MAGE, (part * 8 - 1) / 7);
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
