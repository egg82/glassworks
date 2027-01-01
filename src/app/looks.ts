import { CHANGE, LOOKS, type Look, type LookName } from '../data/looks.ts';
import type { GL, Program } from '../draw/gl.ts';
import type { Stage } from '../draw/stage.ts';
import { Furniture, furnitureProgram } from '../draw/story/furniture.ts';

/** How the room looks now, and its change to another look: the lights go out, the walls and the furniture change while it is black, and the lights come back. */
export class Looks {
  private gl: GL;
  private stage: Stage;
  private program: Program;
  private pieces = new Map<LookName, Furniture>();
  private shown: LookName;
  private wanted: LookName;
  /** How far out the lights are, from 0 to 1. */
  private dark = 0;
  /** How many strips of the room still have to be painted. */
  private left = 0;
  /** The look has changed since the page opened. From then on a picture that comes late waits for the next room. */
  private changed = false;

  constructor(gl: GL, stage: Stage, first: LookName) {
    this.gl = gl;
    this.stage = stage;
    this.program = furnitureProgram(gl);
    this.shown = this.wanted = first;
    this.fetch([first]);
    if (first !== 'workshop') stage.paint(this.look.wall);
  }

  private get look(): Look { return LOOKS[this.shown]; }

  /** Asks for the furniture of looks that can come, if it hasn't been asked for. */
  fetch(names: readonly LookName[]): void {
    for (const name of names) if (!this.pieces.has(name)) this.pieces.set(name, new Furniture(this.gl, this.program, LOOKS[name].piece));
  }

  /** The next room looks like this. Returns how long its glass has to wait, in seconds. */
  change(to: LookName): number {
    if (to === this.wanted) return 0;
    this.fetch([to]);
    this.wanted = to;
    return CHANGE.waits;
  }

  /** `may` is false while no furniture may come in. */
  advance(seconds: number, may: boolean): void {
    this.pieces.get(this.shown)!.advance(seconds, may && !this.changed);
    if (this.wanted === this.shown && !this.left) this.dark = Math.max(0, this.dark - seconds / CHANGE.lights);
    else {
      this.dark = Math.min(1, this.dark + seconds / CHANGE.dims);
      if (this.dark === 1) this.turn();
    }
  }

  /** One step of the change, in a frame that is drawn black. */
  private turn(): void {
    const { strips } = CHANGE;
    if (this.wanted !== this.shown) {
      this.shown = this.wanted;
      this.changed = true;
      this.pieces.get(this.shown)!.stand();
      this.left = strips;
    }
    this.stage.paint(this.look.wall, strips - this.left--, strips);
  }

  /** The share of their light that the lamps give, from 0 to 1. */
  get light(): number { return (1 - this.dark) ** 2; }

  draw(): void { this.pieces.get(this.shown)!.draw(); }
}
