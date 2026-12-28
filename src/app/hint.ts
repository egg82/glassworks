/** Seconds without a press before the player is told. */
const WAITS = 4;

/** The words for somebody who has never swept. Once they are there they stay until they no longer apply, so a press on the floor doesn't take them away. */
export class Hint {
  private words = document.querySelector<HTMLElement>('#hint')!;
  private quiet = 0;

  constructor() {
    for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { if (this.words.hidden) this.quiet = 0; });
  }

  /** `fits` is while there is something to sweep, and nobody is sweeping it. */
  advance(seconds: number, fits: boolean): void {
    this.quiet = fits ? this.quiet + seconds : 0;
    this.words.hidden = this.quiet < WAITS;
  }
}
