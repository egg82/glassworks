import type { Rgb } from '../data/light.ts';
import { FLOOR } from '../data/room.ts';
import { COLOUR, type Props } from './props.ts';

/** The head runs slantwise from the back of the pile to its front: half of it, across and down. Its teeth reach the floor below it. */
const HEAD = { across: 84, down: 36, thick: 14 } as const;
const TEETH = { many: 8, long: 68, thick: 5.5 } as const;
/** The handle: how long it is, and where it points while the rake stands and while it lies. */
const HANDLE = { long: 500, thick: 9, stands: -1.95, lies: 0.1 } as const;
/** Two braces go from this far up the handle to this far along each half of the head. */
const BRACES = { up: 140, out: 0.72, thick: 5 } as const;
const PALE: Rgb = [0.5, 0.31, 0.16];
/** Where the foot of its middle tooth stands, and how far that is behind the heap's back, which the front of the head then just touches. */
const STANDS = FLOOR - 8, BEHIND = 50;
/** How far left it is still seen whole, and still clear of the buttons on a wide screen once it lies. */
const LEFTMOST = { stands: -40, lies: 190 } as const;
/** How fast it gets to where it should be and lies down, and the seconds it takes to come. It goes at once, as the hammer is back in the hand. */
const FOLLOWS = 28, TURNS = 14, COMES = 0.12;

/** Where the rake is to be. `pushes` is while the heap is ahead of it, which it never overtakes. */
export interface Stand { x: number; lies: boolean; pushes: boolean }

/** The wooden rake that pushes the pile. It takes the hammer's place between runs. */
export class Rake {
  private at: { x: number; lies: number } | null = null;
  private size = 0;

  /** `to` is null when it is not to be seen. */
  advance(seconds: number, to: Stand | null, calm: boolean): void {
    if (!to) {
      this.at = null;
      this.size = 0;
      return;
    }
    this.size = calm ? 1 : Math.min(1, this.size + seconds / COMES);
    const x = Math.max(to.lies ? LEFTMOST.lies : LEFTMOST.stands, to.x), lies = Number(to.lies), at = (this.at ??= { x, lies });
    at.x = to.pushes && x >= at.x ? x : x + (at.x - x) * Math.exp(-seconds * FOLLOWS);
    at.lies = calm ? lies : lies + (at.lies - lies) * Math.exp(-seconds * TURNS);
  }

  draw(props: Props): void {
    if (this.at) rake(props, this.at.x, this.at.lies, this.size);
  }
}

/** The rake with its teeth on the floor at `x`. `lies` is 0 while it stands and 1 once its handle is down. */
function rake(props: Props, x: number, lies: number, size: number): void {
  const at = (u: number, v: number) => [x - BEHIND + u * size, STANDS + (v - TEETH.long) * size] as const;
  const turn = HANDLE.stands + (HANDLE.lies - HANDLE.stands) * lies, c = Math.cos(turn), s = Math.sin(turn);
  const bar = (from: readonly [number, number], to: readonly [number, number], thick: number, colour: Rgb) => props.bar(...from, ...to, thick * size, colour, 'wood');
  for (let i = 0; i < TEETH.many; i++) {
    const u = (i / (TEETH.many - 1)) * 1.84 - 0.92;
    bar(at(u * HEAD.across, u * HEAD.down), at(u * HEAD.across + 5, u * HEAD.down + TEETH.long), TEETH.thick, PALE);
  }
  for (const u of [-BRACES.out, BRACES.out]) bar(at(u * HEAD.across, u * HEAD.down), at(c * BRACES.up, s * BRACES.up), BRACES.thick, PALE);
  bar(at(0, 0), at(c * HANDLE.long, s * HANDLE.long), HANDLE.thick, PALE);
  bar(at(-HEAD.across, -HEAD.down), at(HEAD.across, HEAD.down), HEAD.thick, COLOUR.wood);
}
