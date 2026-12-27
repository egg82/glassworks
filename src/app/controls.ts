import type { World } from '../rules/world.ts';

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;

/** The words on the page and its two buttons. Space is the run button too, from anywhere. */
export class Controls {
  private title = find('title');
  private count = find('count');
  private again = find<HTMLButtonElement>('again');
  private shown = '';

  constructor(on: { again(): void; mute(): boolean }) {
    const mute = find<HTMLButtonElement>('mute');
    const isRun = (e: KeyboardEvent) => e.code === 'Space' && e.target !== mute;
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

  /** Brings the words up to date. The count can still rise after a stop. */
  show({ run }: World): void {
    const count = run.over ? `${run.smashed} of ${run.hung}` : '', state = `${count}|${run.begun !== null}`;
    if (state === this.shown) return;
    this.shown = state;
    this.title.hidden = run.begun !== null;
    this.count.textContent = count;
    this.again.textContent = run.over ? 'Again' : 'Stop';
    this.again.style.visibility = run.begun === null ? 'hidden' : 'visible';
  }
}
