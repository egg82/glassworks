import { CHAIR } from '../../data/story.ts';
import { compile, square, texture, type GL, type Program } from '../gl.ts';
import { CHAIR_FRAGMENT, CHAIR_VERTEX } from '../shaders/chair.ts';
import { LIBRARY } from '../shaders/library.ts';

/** Seconds the chair takes to come in once its picture is there. */
const COMES = 1.5;

/** The chair with the hat on it. Its picture is asked for when this is made, and until it has come, or if it never does, nothing is drawn. */
export class Chair {
  private gl: GL;
  private program: Program;
  private picture: WebGLTexture | null = null;
  /** How much of it is there, from 0 to 1. */
  private there = 0;

  constructor(gl: GL) {
    this.gl = gl;
    this.program = compile(gl, LIBRARY, CHAIR_VERTEX, CHAIR_FRAGMENT);
    const image = new Image();
    image.crossOrigin = 'anonymous'; // in a page opened as a file, the picture then fails to load, where it would throw when used
    image.src = `art/${CHAIR.picture}`;
    image.decode().then(() => this.take(image), () => {});
  }

  private take(image: HTMLImageElement): void {
    const { gl } = this;
    this.picture = texture(gl, image.naturalWidth, image.naturalHeight, gl.RGBA8, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** It comes in softly, and doesn't start to while `may` is false. */
  advance(seconds: number, may: boolean): void {
    if (this.picture && (may || this.there > 0)) this.there = Math.min(1, this.there + seconds / COMES);
  }

  draw(): void {
    if (this.picture && this.there > 0) square(this.gl, this.program, { picture: this.picture, there: this.there });
  }
}
