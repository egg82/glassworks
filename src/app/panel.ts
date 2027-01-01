import { readSaved, type Saved } from '../rules/paying/saved.ts';
import { LEVELS, type Choices } from './settings.ts';

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
const panes = (n: number) => `${n} ${n === 1 ? 'pane' : 'panes'}`;
/** What would be gone, in the words that ask for it. */
const loses = ({ panes: { length }, melted }: Saved) => `your window with ${panes(length)} and ${Math.floor(melted)} glass`;

export interface PanelActs {
  /** A setting has changed, and is to be felt at once. */
  felt(): void;
  clink(): void;
  /** Turns whether the hammer keeps swinging, and says whether it does. */
  steady(): boolean;
  /** Puts this save in the place of the one there is, or null for a new game. */
  replace(saved: Saved | null): void;
}

/** What the panel is opened on: the save, and whether the hammer can keep swinging by itself yet. */
export interface Opened { kept: Saved; isNew: boolean; steady: boolean }

/** The settings and the credits. The room stands still behind them. */
export class Panel {
  private settings = find<HTMLDialogElement>('settings');
  private credits = find<HTMLDialogElement>('credits');
  private ask = find('ask');
  private sure = find<HTMLButtonElement>('sure');
  private opened: () => Opened;
  /** What is done once the player is sure. */
  private then: (() => void) | null = null;
  /** When it was opened, and for how long it has been open in all, in milliseconds. */
  private since = 0;
  private stood = 0;
  private told = 0;

  constructor(choices: Choices, opened: () => Opened, on: PanelActs) {
    this.opened = opened;
    for (const id of ['gear', 'open-settings']) find(id).onclick = () => this.open(this.settings);
    find('open-credits').onclick = () => this.open(this.credits);
    for (const d of [this.settings, this.credits]) {
      // a press beside it closes it
      d.onclick = e => { if (e.target === d) d.close(); };
      d.onclose = () => { this.stood += performance.now() - this.since; this.since = 0; };
      d.querySelector<HTMLButtonElement>('.close')!.onclick = () => d.close();
    }
    this.levels(choices, on);
    this.turns(choices, on);
    this.saves(on);
  }

  get isOpen(): boolean { return this.settings.open || this.credits.open; }

  /** The game's own time, which stands still while this is open. */
  timeAt(now: number): number {
    // a frame can carry a time from just before the press that closed this, and time never goes back
    return (this.told = Math.max(this.told, (this.since ? Math.min(now, this.since) : now) - this.stood));
  }

  private open(dialog: HTMLDialogElement): void {
    if (this.isOpen) return;
    const { kept, isNew, steady } = this.opened();
    this.asks(null);
    find('swings-row').hidden = !steady;
    find<HTMLInputElement>('swings').checked = kept.swings;
    for (const id of ['download', 'over']) find<HTMLButtonElement>(id).disabled = isNew;
    dialog.showModal();
    this.since = performance.now();
  }

  private levels(choices: Choices, on: PanelActs): void {
    for (const name of LEVELS) {
      const slider = find<HTMLInputElement>(name), says = slider.parentElement!.querySelector('output')!;
      const shows = () => { says.textContent = slider.value; };
      slider.value = String(choices.now[name]);
      shows();
      slider.oninput = () => {
        choices.set({ [name]: Number(slider.value) });
        shows();
        on.felt();
      };
      if (name === 'glass' || name === 'volume') slider.onchange = () => on.clink();
    }
  }

  private turns(choices: Choices, on: PanelActs): void {
    const calm = find<HTMLInputElement>('calm'), light = find<HTMLInputElement>('light'), swings = find<HTMLInputElement>('swings');
    calm.checked = choices.matches;
    light.checked = choices.now.light;
    calm.onchange = () => { choices.set({ calm: calm.checked }); on.felt(); };
    light.onchange = () => { choices.set({ light: light.checked }); on.felt(); };
    swings.onchange = () => { swings.checked = on.steady(); };
  }

  private saves(on: PanelActs): void {
    const file = find<HTMLInputElement>('file');
    find('download').onclick = () => {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(this.opened().kept)], { type: 'application/json' }));
      a.href = url;
      a.download = 'glassworks-save.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    find('load').onclick = () => file.click();
    file.onchange = async () => {
      const chosen = file.files?.[0];
      file.value = '';
      if (!chosen) return;
      let saved: Saved;
      try { saved = readSaved(await chosen.text()); } catch (e) {
        console.warn('That file is no save.', e);
        return this.asks('That file isn’t a Glassworks save. Nothing has changed.');
      }
      const { kept, isNew } = this.opened(), has = `The file has ${panes(saved.panes.length)} and ${Math.floor(saved.melted)} glass.`;
      this.asks(isNew ? has : `${has} You will lose ${loses(kept)}.`, 'Load it', () => on.replace(saved));
    };
    find('over').onclick = () => this.asks(`You will lose ${loses(this.opened().kept)}.`, 'Start over', () => on.replace(null));
    this.sure.onclick = () => this.then?.();
    find('unsure').onclick = () => this.asks(null);
  }

  /** Says something under the save's buttons, with a button for the player who is sure. */
  private asks(words: string | null, sure = '', then: (() => void) | null = null): void {
    this.ask.hidden = words === null;
    find('asked').textContent = words;
    this.sure.hidden = !then;
    this.sure.textContent = sure;
    find('unsure').textContent = then ? 'Keep mine' : 'All right';
    this.then = then;
    if (words !== null) this.ask.scrollIntoView({ block: 'nearest' });
  }
}
