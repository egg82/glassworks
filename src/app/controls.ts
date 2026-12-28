import type { World } from '../rules/world.ts';

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;

/** Milliseconds in which a second tap on Stop ends the run. */
const ASKS = 2000;

/** The words on the page and its buttons. Space is the run button too, from anywhere. */
export class Controls {
  private title = find('title');
  private count = find('count');
  private again = find<HTMLButtonElement>('again');
  private turn = find<HTMLButtonElement>('turn');
  private steady = find<HTMLButtonElement>('steady');
  private shown = '';
  /** The words are the amount melted, or what is left of it as it fades. */
  private melts = false;
  /** A press on the run button would stop a run, and until when a tap there has asked for a second one. */
  private stops = false;
  private asks = 0;

  /** `steady` is whether the hammer keeps swinging from the start. */
  constructor(steady: boolean, on: { again(): void; turn(): void; steady(): boolean; mute(): boolean }) {
    const mute = find<HTMLButtonElement>('mute');
    const isRun = (e: KeyboardEvent) => e.code === 'Space' && e.target !== mute && e.target !== this.steady;
    this.turn.onclick = () => on.turn();
    let touched = false;
    this.again.onpointerdown = e => { touched = e.pointerType === 'touch'; };
    // On a small screen it lies beside the ropes, so by touch the first tap only asks. A key gives a click without a `detail`.
    this.again.onclick = e => {
      if (e.detail && touched && this.stops && performance.now() > this.asks) this.asks = performance.now() + ASKS;
      else on.again();
    };
    this.steady.setAttribute('aria-pressed', String(steady));
    for (const [button, turn] of [[mute, on.mute], [this.steady, on.steady]] as const) button.onclick = e => {
      button.setAttribute('aria-pressed', String(turn()));
      // a pointer leaves no focus behind, so Space is the run button again at once
      if (e.detail) button.blur();
    };
    // Held back both ways, so a focused button never answers Space as well.
    addEventListener('keydown', e => {
      if (!isRun(e)) return;
      e.preventDefault();
      if (!e.repeat) on.again();
    });
    addEventListener('keyup', e => { if (isRun(e)) e.preventDefault(); });
  }

  /**
   * Brings the words up to date. The count can still rise after a stop. `close` is while the player is at the window.
   * Once the floor is `swept` the count and the title are gone, and `melted` is shown in its place until it is 0 again.
   */
  show({ run, kit }: World, close: boolean, swept: boolean, melted: number): void {
    this.stops = run.begun !== null && !run.over;
    if (!this.stops) this.asks = 0;
    const asks = performance.now() < this.asks, count = melted ? `${melted} melted` : run.over && !swept ? `${run.smashed} of ${run.hung}` : '', state = `${count}|${run.begun !== null}|${close}|${kit.steady}|${swept}|${asks}`;
    if (state === this.shown) return;
    this.shown = state;
    this.title.hidden = run.begun !== null || close || swept;
    const fades = this.melts && !count && !close;
    this.melts = melted > 0 || fades;
    this.count.classList.toggle('fades', fades);
    if (!fades) this.count.textContent = close ? '' : count;
    this.steady.hidden = !kit.steady;
    this.turn.textContent = close ? 'Step back' : 'Window';
    this.turn.style.visibility = run.begun === null || run.over ? 'visible' : 'hidden';
    this.again.textContent = run.over ? 'Again' : asks ? 'Stop?' : 'Stop';
    this.again.style.visibility = run.begun === null ? 'hidden' : 'visible';
  }
}
