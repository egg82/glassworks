import type { Piece } from '../../data/furniture.ts';
import { compile, square, texture, type GL, type Program, type Value } from '../gl.ts';
import { PIECE_FRAGMENT, PIECE_VERTEX } from '../shaders/furniture.ts';
import { LIBRARY } from '../shaders/library.ts';

/** Seconds a piece takes to come in once its picture is there. */
const COMES = 1.5;
/** How much of the window a piece sees in the moonbeam. */
const BEAMS = 0.85;

/** The one program that draws every piece. */
export const furnitureProgram = (gl: GL): Program => compile(gl, LIBRARY, PIECE_VERTEX, PIECE_FRAGMENT);

/** What the program has to know of a piece. */
function numbersOf({ x, foot, width, height, top, sees, lift, shades }: Piece): Record<string, Value> {
  const four = [0, 1, 2, 3].map(i => shades[i] ?? { at: [0, 0], size: [1, 1], dark: 0 });
  return { place: [x, foot - height, width, height], lit: [top.ends, top.more, sees, BEAMS - sees], lift, shades: four.flatMap(s => [...s.at, ...s.size]), dark: four.map(s => s.dark) };
}

/** A piece of furniture at the back wall. Its picture is asked for when this is made, and until it has come, or if it never does, nothing is drawn. */
export class Furniture {
  private gl: GL;
  private program: Program;
  private numbers: Record<string, Value>;
  private picture: WebGLTexture | null = null;
  /** How much of it is there, from 0 to 1. */
  private there = 0;

  constructor(gl: GL, program: Program, piece: Piece) {
    this.gl = gl;
    this.program = program;
    this.numbers = numbersOf(piece);
    const image = new Image();
    image.crossOrigin = 'anonymous'; // in a page opened as a file, the picture then fails to load, where it would throw when used
    image.src = `art/${piece.picture}`;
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

  /** It is there at once, or not at all if its picture hasn't come. */
  stand(): void { this.there = this.picture ? 1 : 0; }

  draw(): void {
    if (this.picture && this.there > 0) square(this.gl, this.program, { ...this.numbers, picture: this.picture, there: this.there });
  }
}
