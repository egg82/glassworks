import { PANES } from '../../data/panes.ts';
import { ROSE } from '../../data/room.ts';
import { middleOf } from '../../rules/unlocking/places.ts';
import { compile, use, type GL, type Program } from '../gl.ts';
import type { Props } from '../props.ts';
import { LIBRARY } from '../shaders/library.ts';
import { DUST, FLOOR, FLOOR_VERTEX, PANE, PANE_VERTEX, SPOT, TINT } from '../shaders/window.ts';
import { piecesOf } from './cut.ts';
import { fillingOf, flare, FRAME, glowLeft, jolt, type Filling } from './flights.ts';
import { GONE, Pieces } from './pieces.ts';

/** How a pane looks when nothing is happening to it: how many of its parts are filled, how bright its glass is, and the light behind what is still open. */
export interface PaneLook { filled: number; light: number; open: number }
/** A pane that was pressed not long ago. */
export interface Fresh { pane: number; at: number; filling: Filling }

/** Seconds after its snap until a pane has stopped shining, and so looks like one that was always there. */
const SETTLED = 5;
/** How far a snap pushes what is beside it, in window units, and how near that has to be. */
const PUSH = 0.005, NEAR = 0.5;

/** The panes in the round window, the pieces on their way into it, and its colours on the floor. */
export class RoseWindow {
  fresh: Fresh[] = [];
  private state = new Float32Array(PANES.length * 4);
  private anySet = false;
  private looks: readonly PaneLook[] = [];
  private now = 0;
  private gl: GL;
  private programs: Record<'pane' | 'dust' | 'floor', Program>;
  private pieces: Pieces;
  private rest: Pieces;

  constructor(gl: GL) {
    this.gl = gl;
    this.programs = { pane: compile(gl, LIBRARY, PANE_VERTEX, PANE), dust: compile(gl, LIBRARY, PANE_VERTEX, DUST), floor: compile(gl, LIBRARY, FLOOR_VERTEX, FLOOR) };
    this.pieces = new Pieces(gl);
    this.rest = new Pieces(gl);
  }

  /** A pane was pressed: the pieces of this part of it set off now. Any that were still on their way to it are there. */
  fill(pane: number, part: number, calm: boolean): void {
    this.fresh = [...this.fresh.filter(f => f.pane !== pane), { pane, at: this.now, filling: fillingOf(pane, piecesOf(pane), part, part === PANES[pane]!.parts.length - 1, calm) }];
  }

  /** Takes in how every pane looks at this moment, in seconds. */
  advance(now: number, looks: readonly PaneLook[]): void {
    this.now = now;
    this.fresh = this.fresh.filter(f => this.sinceSnap(f) < (f.filling.whole ? SETTLED : 0));
    this.anySet = looks.some(l => l.filled);
    this.looks = looks;
    looks.forEach(({ filled, light, open }, i) => {
      const fresh = this.fresh.find(f => f.pane === i), since = fresh ? this.sinceSnap(fresh) : Infinity, { length } = PANES[i]!.parts, whole = filled >= length, lies = (this.laid(i, filled) / length) * light;
      // an opening that is filling goes dark once pieces land in it, so that they stand out
      if (fresh && since < 0) this.state.set([-9, 0.05 + 0.31 * glowLeft(fresh.filling, now - fresh.at), lies, 0], i * 4);
      else this.state.set(whole ? [Math.min(99, since), light, ...this.knockAt(...middleOf(PANES[i]!), NEAR)] : [-9, open, lies, 0], i * 4);
    });
  }

  /** How many of a pane's parts lie in it, without the one that is still on its way. */
  private laid(pane: number, filled: number): number { return this.fresh.some(f => f.pane === pane && this.sinceSnap(f) < 0) ? filled - 1 : filled; }

  private sinceSnap({ at, filling }: Fresh): number { return this.now - at - filling.home * FRAME; }

  /** Which way the panes just gone home push a place, and how far, in window units. Only what is within `reach` of them feels it. */
  private knockAt(x: number, y: number, reach: number): [number, number] {
    let kx = 0, ky = 0;
    for (const f of this.fresh) {
      if (f.filling.calm) continue;
      if (!f.filling.whole) continue;
      const [u, v] = middleOf(PANES[f.pane]!), far = Math.hypot(x - u, y - v), hard = PUSH * jolt(this.sinceSnap(f));
      if (far > 0 && far < reach) { kx += (hard * (x - u)) / far; ky += (hard * (y - v)) / far; }
    }
    return [kx, ky];
  }

  /** How far the whole picture is thrown by a snap, in play units. */
  get shake(): [number, number] {
    const [x, y] = this.knockAt(0, 0.01, 9);
    return [x * 500, y * 500];
  }

  /** The panes that are set and the light behind the others. `look` is 1 close up and 0 from the room, where they stay dim. */
  draw(look: number, calm: boolean): void {
    const { gl, programs } = this, values = { pane: this.state, tint: TINT, spot: SPOT, look, dust: 0 };
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    if (this.anySet) {
      gl.blendFunc(gl.DST_COLOR, gl.ONE);
      use(gl, programs.floor, values);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(gl, programs.pane, values);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, PANES.length);
    this.looks.forEach(({ filled, light }, i) => {
      const laid = this.laid(i, filled), [x, y] = this.knockAt(...middleOf(PANES[i]!), NEAR);
      if (filled && laid < PANES[i]!.parts.length) this.rest.lay(i, piecesOf(i), laid, light, [x * ROSE.r, y * ROSE.r]);
    });
    this.rest.draw(look, 0);
    if (calm || !this.fresh.length) return;
    // the pieces leave both of these changed, and without blending the dust would be a black square
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    use(gl, programs.dust, { ...values, dust: 1 });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, PANES.length);
  }

  /** What is still flying in, over everything on the back wall. */
  drawPieces(props: Props, look: number, calm: boolean): void {
    if (!this.fresh.length) return;
    for (const f of this.fresh) {
      const since = this.sinceSnap(f), [x, y] = this.knockAt(...middleOf(PANES[f.pane]!), NEAR);
      if (since < GONE) this.pieces.add(f.pane, f.filling, this.now - f.at, since, [x * ROSE.r, y * ROSE.r]);
      flare(props, this.now - f.at);
    }
    this.pieces.draw(look, calm ? 0 : 1);
  }
}
