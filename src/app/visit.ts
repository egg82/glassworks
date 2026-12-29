import { PANES } from '../data/panes.ts';
import { drawPointer } from '../draw/pointer.ts';
import type { Stage } from '../draw/stage.ts';
import { Approach } from '../draw/window/approach.ts';
import { piecesOf } from '../draw/window/cut.ts';
import { FRAME } from '../draw/window/flights.ts';
import { RoseWindow, type PaneLook } from '../draw/window/rose.ts';
import { SIDE } from '../data/light.ts';
import { canSet, canTurn, isNext, isOff, isWhole, partsOf, sweepPays } from '../rules/unlocking/panes.ts';
import { middleOf, outOf, paneAt } from '../rules/unlocking/places.ts';
import type { PaneSounds } from '../sound/panes.ts';
import type { Game } from './game.ts';
import { Plate } from './plate.ts';

/** The window and the stones round it, in window units: a press inside goes closer, and one outside goes back. */
const EDGE = 1.12;
/** Seconds after a run in which a press on the window is taken for one more blow at the glass. */
const LATE = 0.8;
/** How bright the set panes are during a run, so that they aren't taken for glass that hangs, and about how many seconds the change takes. */
const IN_RUN = 0.62, CHANGES_IN = 0.4;

/** A finger can't point at anything without pressing it. */
const hovering = (e: PointerEvent): PointerEvent | null => (e.pointerType === 'touch' ? null : e);

/** The player's visits to the round window between runs: going there, choosing a pane, and setting it. */
export class Visit {
  readonly approach = new Approach();
  private rose: RoseWindow;
  private plate = new Plate();
  private stage: Stage;
  private game: Game;
  private sounds: PaneSounds;
  private calm: () => boolean;
  private now = 0;
  /** When the last run was seen to be over. */
  private over: number | null = null;
  private mouse: PointerEvent | null = null;
  /** The pane a finger has tapped, which it can't point at. */
  private tapped = -1;
  private hover = -1;
  /** How far up what still hung has been hoisted, from 0 to 1. After a run it stays up. */
  private hoisted = 0;
  /** How many panes have been cut into pieces ahead of a press, one a frame. */
  private cut = 0;
  /** How bright the set panes are now. */
  private bright = 1;

  constructor(stage: Stage, gl: WebGL2RenderingContext, game: Game, sounds: PaneSounds, calm: () => boolean) {
    this.stage = stage;
    this.game = game;
    this.sounds = sounds;
    this.calm = calm;
    this.rose = new RoseWindow(gl);
    const room = document.querySelector<HTMLElement>('#room')!;
    room.addEventListener('pointermove', e => { this.mouse = hovering(e); });
    room.addEventListener('pointerleave', () => { this.mouse = null; });
    room.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      // a press at the window is not for the hand as well, which would fire a bolt at the one that steps back
      if (this.here) e.stopImmediatePropagation();
      this.press(e);
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') this.turn(false); });
  }

  /** The player is at the window, or on the way there. */
  get here(): boolean { return this.approach.close; }
  /** A press on the window goes there now. */
  may = false;
  /** The mouse is over the window, which a press would go to. */
  get asked(): boolean { return !this.here && this.mouse !== null && this.opens(this.mouse); }
  /** A press there goes to the window: not in the middle of a change of rooms, nor right after a run, nor from the floor, where the rake is. */
  private opens(e: PointerEvent): boolean {
    const at = this.place(e);
    return this.may && at[1] < SIDE.foot && outOf(...at) < EDGE && (this.over === null || this.now - this.over > LATE);
  }
  /** Between two runs, or before the first. */
  get allowed(): boolean { return this.game.between; }

  turn(close: boolean): void {
    if (close === this.here || (close && !this.allowed)) return;
    this.approach.turn(close, this.now);
    this.sounds.turn(close);
    this.tapped = -1;
  }

  /** A new room is hung, which comes down as the view goes back. */
  hang(): void {
    this.turn(false);
    this.hoisted = this.approach.near;
  }

  private place(e: PointerEvent): [number, number] {
    const { scale, x, y, width, height } = this.approach.view(this.stage);
    return [((e.clientX / innerWidth) * width - x) / scale, ((e.clientY / innerHeight) * height - y) / scale];
  }

  /** The pane at a place, or -1. One that can't be had yet is only a dark opening. */
  private paneAt(at: readonly [number, number]): number {
    const i = paneAt(...at);
    return i < 0 || PANES[i]!.waits ? -1 : i;
  }

  /** The view as it stands. */
  get view(): ReturnType<Approach['view']> { return this.approach.view(this.stage); }

  private press(e: PointerEvent): void {
    this.mouse = hovering(e);
    if (!this.here) {
      if (this.opens(e)) this.turn(true);
      return;
    }
    const at = this.place(e);
    if (outOf(...at) >= EDGE) return this.turn(false);
    const i = this.paneAt(at), read = this.mouse !== null || this.tapped === i;
    this.tapped = this.mouse ? -1 : i;
    if (i >= 0 && read) this.choose(i);
  }

  private choose(i: number): void {
    const pane = PANES[i]!, { kept } = this.game;
    if (canSet(kept, pane)) {
      this.game.setPane(pane);
      this.rose.fill(i, partsOf(kept, pane), this.calm());
      this.sounds.press(i);
    } else if (canTurn(kept, pane)) {
      this.game.turnPane(pane);
      this.sounds.knock();
    } else if (!isWhole(kept, pane)) this.sounds.knock();
  }

  /** How each pane looks now. All that can be paid for glow alike, from the room as well, and more under the pointer. At the window all others that can come next show alike. */
  private looks(): PaneLook[] {
    const { kept } = this.game, { near } = this.approach, asked = this.asked ? 0.14 : 0, glows = (0.24 + 0.1 * near) * (this.calm() ? 1 : 0.85 + 0.15 * Math.sin(this.now * 2.1)) + asked;
    return PANES.map((pane, i) => {
      const pointed = i === this.hover ? 0.2 : 0;
      const filled = partsOf(kept, pane), look = { filled, light: this.bright * (isOff(kept, pane) ? 0.25 : 1), open: 0 };
      if (!isNext(kept, pane)) return look;
      // a fainter light that keeps still: the glass on the floor would pay for it
      if (!canSet(kept, pane)) return { ...look, open: (sweepPays(kept, pane) ? 0.1 * (1 - near) : 0) + (0.07 + pointed * 0.4) * near };
      // fainter beside glass that lies there already, which must stand out from it
      return { ...look, open: (glows + pointed) * (filled ? 0.45 : 1) };
    });
  }

  advance(now: number): void {
    const { approach, game, rose } = this, to = this.allowed ? 1 : IN_RUN;
    this.bright += (to - this.bright) * (this.calm() ? 1 : 1 - Math.exp((this.now - now) / CHANGES_IN));
    this.now = now;
    this.over = game.world.run.over ? this.over ?? now : null;
    approach.advance(this.stage, now, this.calm());
    this.hoisted = approach.near;
    if (this.here && this.cut < PANES.length) piecesOf(this.cut++);
    this.hover = !this.here ? -1 : this.mouse ? this.paneAt(this.place(this.mouse)) : this.tapped;
    this.plate.show(this.here, game.kept, this.hover < 0 ? null : PANES[this.hover]!);
    rose.advance(now, this.looks());
    for (const { pane, at, filling } of rose.fresh)
      this.sounds.fill(pane, middleOf(PANES[pane]!)[0] * 0.4, now - at, { home: filling.home * FRAME, whole: filling.whole, clinks: filling.clinks.map(c => ({ ...c, at: c.at * FRAME })) });
  }

  /** How far up what still hangs is, in play units. */
  get lift(): number { return Approach.lift(this.up > 0 ? Math.max(this.hoisted, this.up) : this.up || this.hoisted); }

  /** How far up the glass is for the change of rooms, from 0 to 1. */
  up = 0;

  /** In the room the window is drawn behind everything, so that glass in front of it bends it. Close up nothing is, and it is drawn sharp. */
  drawFar(): void { if (!this.approach.near) this.rose.draw(0, this.calm()); }

  drawNear(): void {
    const { approach: { near }, rose, stage: { props } } = this;
    if (near) rose.draw(near, this.calm());
    rose.drawPieces(props, near, this.calm());
  }

  drawHand(): void {
    if (this.here && this.mouse) drawPointer(this.stage.props, 'bolt', ...this.place(this.mouse), true, 0);
  }

  /** The room's own jolt, with the approach and what a snap adds to it. */
  jolt(room: { zoom: number; shake: [number, number]; waves?: number[] }): { zoom: number; shake: [number, number]; waves?: number[] } {
    const { zoom, shake: [x, y] } = this.approach.jolt(this.stage), [kx, ky] = this.rose.shake;
    return { ...room, zoom: room.zoom * zoom, shake: [room.shake[0] + x - kx, room.shake[1] + y + ky] };
  }
}
