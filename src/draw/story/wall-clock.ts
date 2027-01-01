import { compile, square, type GL, type Program } from '../gl.ts';
import { LIBRARY } from '../shaders/library.ts';
import { CLOCK_FRAGMENT, CLOCK_VERTEX } from '../shaders/wall-clock.ts';

/** The clock on the back wall. It has stopped. */
export class WallClock {
  private gl: GL;
  private program: Program;

  constructor(gl: GL) {
    this.gl = gl;
    this.program = compile(gl, LIBRARY, CLOCK_VERTEX, CLOCK_FRAGMENT);
  }

  draw(): void { square(this.gl, this.program, {}); }
}
