import { PANES, type Pane } from '../data/panes.ts';
import { canSet, hasSign, isOff } from '../rules/unlocking/panes.ts';
import type { Saved } from '../rules/paying/saved.ts';
import type { Loop } from './loop.ts';

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
/** Milliseconds in which a second tap on Stop ends the run. */
const ASKS = 2000;
/** Seconds after a run until the words come, until the plate can be pressed, and until the big words go when a pane glows behind them. */
const SAYS = 0.25, READY = 0.42, STEPS_ASIDE = 2.2;
/** How fast a number runs to where it belongs. */
const RUNS = 6;
const ENDS = { cleared: 'All of it!', out: 'The fire is out', stopped: 'Stopped' } as const;

const text = (e: HTMLElement, to: string) => { if (e.textContent !== to) e.textContent = to; };
const shows = (e: HTMLElement, on: boolean) => { if (e.hidden === on) e.hidden = !on; };
const runs = (from: number, to: number, seconds: number) => (Math.abs(to - from) < 0.5 ? to : from + (to - from) * (1 - Math.exp(-seconds * RUNS)));

/** What the frame says to the words on the page. `held` is how much of the run's glass has yet to reach the heap, from 0 to 1. */
export interface Now { loop: Loop; kept: Saved; run: { over: { how: keyof typeof ENDS } | null; hung: number; smashed: number; earned: number }; atWindow: boolean; steady: boolean; isNew: boolean; held: number }

/** The words and buttons on the page. Space is the brass plate between runs, and the stop sign in one. */
export class Signs {
  private next = find<HTMLButtonElement>('next');
  private stop = find<HTMLButtonElement>('stop');
  private steady = find<HTMLButtonElement>('steady');
  /** One for each pane that can be taken down or worn, shown only at the window. */
  private works = PANES.filter(p => p.trap || p.worn).map(pane => {
    const button = document.createElement('button');
    button.className = 'works';
    button.textContent = pane.name;
    button.hidden = true;
    find('works').append(button);
    return { pane, button };
  });
  private asks = 0;
  /** The numbers as they stand on the page: the glass of this run, and the glass to spend. */
  private counted = { earned: 0, purse: -1 };
  private ticked = 0;
  private tick: (share: number) => void;

  constructor(swings: boolean, on: { next(): void; stop(): void; steady(): boolean; turn(pane: Pane): void; mute(): boolean; fresh(): void; tick(share: number): void }) {
    this.tick = on.tick;
    this.next.onclick = () => on.next();
    const fresh = find('fresh');
    // it can't be undone, so the first press only asks
    fresh.onclick = () => { if (fresh.dataset.asked) on.fresh(); else fresh.textContent = fresh.dataset.asked = 'Lose the window and start over?'; };
    let touched = false;
    this.stop.onpointerdown = e => { touched = e.pointerType === 'touch'; };
    this.stop.onclick = e => {
      if (e.detail && touched && performance.now() > this.asks) this.asks = performance.now() + ASKS;
      else on.stop();
      this.stop.blur();
    };
    this.steady.setAttribute('aria-pressed', String(swings));
    for (const [button, turn] of [[find('mute'), on.mute], [this.steady, on.steady]] as const) button.onclick = e => {
      button.setAttribute('aria-pressed', String(turn()));
      if ((e as MouseEvent).detail) button.blur();
    };
    for (const { pane, button } of this.works) button.onclick = e => {
      on.turn(pane);
      if (e.detail) button.blur();
    };
    addEventListener('keydown', e => {
      if (e.code !== 'Space' || (e.target instanceof HTMLButtonElement && e.target !== this.next)) return;
      e.preventDefault();
      if (!e.repeat) (this.stop.hidden ? on.next : on.stop)();
    });
    addEventListener('keyup', e => { if (e.code === 'Space' && e.target === this.next) e.preventDefault(); });
  }

  show(seconds: number, { loop, kept, run, atWindow, steady, isNew, held }: Now): void {
    const start = loop.phase === 'start', over = loop.phase === 'over' && loop.since > SAYS, pays = PANES.some(p => canSet(kept, p));
    document.body.classList.toggle('aside', atWindow || !start);
    shows(find('title'), start && !atWindow);
    find('title').classList.toggle('bright', isNew);
    shows(find('fresh'), start && !isNew && !atWindow);
    shows(this.stop, loop.phase === 'run');
    this.stop.classList.toggle('asks', performance.now() < this.asks);
    shows(this.steady, steady);
    for (const { pane, button } of this.works) {
      shows(button, atWindow && hasSign(kept, pane));
      const up = String(!isOff(kept, pane));
      if (button.getAttribute('aria-pressed') !== up) button.setAttribute('aria-pressed', up);
    }
    shows(this.next, start || (loop.phase === 'over' && loop.since > READY));
    text(this.next, start ? (isNew ? 'Light the fire' : 'Go on') : 'Next room');
    this.ends(seconds, over && !atWindow && !(pays && loop.since > STEPS_ASIDE), run);
    this.purse(seconds, kept.melted, held * run.earned, atWindow, (over || start) && (kept.melted > 0 || kept.panes.length > 0 || atWindow));
  }

  private ends(seconds: number, on: boolean, { over, hung, smashed, earned }: Now['run']): void {
    const { counted: c } = this;
    find('end').classList.toggle('on', on);
    if (!over) {
      c.earned = 0;
      return;
    }
    if (!on) return;
    c.earned = runs(c.earned, earned, seconds);
    if (Math.floor(c.earned / 6) !== this.ticked && c.earned < earned) this.tick(c.earned / earned);
    this.ticked = Math.floor(c.earned / 6);
    text(find('how'), ENDS[over.how]);
    text(find('pieces'), `${smashed} of ${hung} pieces`);
    text(find('earned'), `${Math.round(c.earned)} glass`);
  }

  /** It goes up as the glass that is still `held` reaches the heap. At the window it is never less than there is to spend. */
  private purse(seconds: number, melted: number, held: number, atWindow: boolean, on: boolean): void {
    const { counted: c } = this, was = c.purse;
    c.purse = was < 0 || held || (atWindow && was < melted) ? melted - held : runs(was, melted, seconds);
    shows(find('purse'), on);
    text(find('purse'), `${Math.floor(c.purse)} glass to spend`);
    find('purse').classList.toggle('grows', was >= 0 && c.purse > was);
  }
}
