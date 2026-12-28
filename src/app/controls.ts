import type { World } from '../rules/world.ts';

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;

/** The words on the page and its two buttons. Space is the run button too, from anywhere. */
export class Controls {
  private title = find('title');
  private count = find('count');
  private again = find<HTMLButtonElement>('again');
  private turn = find<HTMLButtonElement>('turn');
  private shown = '';
  /** The words are the amount melted, or what is left of it as it fades. */
  private melts = false;

  constructor(on: { again(): void; turn(): void; mute(): boolean }) {
    const mute = find<HTMLButtonElement>('mute');
    const isRun = (e: KeyboardEvent) => e.code === 'Space' && e.target !== mute;
    this.turn.onclick = () => on.turn();
    this.again.onclick = () => on.again();
    mute.onclick = () => {
      const muted = on.mute();
      mute.setAttribute('aria-pressed', String(muted));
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
   * Once the floor is `swept` the count is gone, and `melted` is shown in its place until it is 0 again.
   */
  show({ run }: World, close: boolean, swept: boolean, melted: number): void {
    const count = melted ? `${melted} melted` : run.over && !swept ? `${run.smashed} of ${run.hung}` : '', state = `${count}|${run.begun !== null}|${close}`;
    if (state === this.shown) return;
    this.shown = state;
    this.title.hidden = run.begun !== null || close;
    const fades = this.melts && !count && !close;
    this.melts = melted > 0 || fades;
    this.count.classList.toggle('fades', fades);
    if (!fades) this.count.textContent = close ? '' : count;
    this.turn.textContent = close ? 'Step back' : 'Window';
    this.turn.style.visibility = run.begun === null || run.over ? 'visible' : 'hidden';
    this.again.textContent = run.over ? 'Again' : 'Stop';
    this.again.style.visibility = run.begun === null ? 'hidden' : 'visible';
  }
}
