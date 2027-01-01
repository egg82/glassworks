import { readSaved, type Saved } from '../rules/paying/saved.ts';

/** Saves from before panes came in parts are under `glassworks`. They are left alone. */
const NAME = 'glassworks-parts';
/** The last save that could not be read is put aside here, since the new game writes over it. Nothing reads it back. */
const UNREAD = `${NAME}-unread`;

/** The game as it is kept in this browser. Without storage the game plays on, and forgets. */
export class Keep {
  private written: string | null = null;
  private refused = false;

  /** What was kept, or null for a new game. */
  load(): Saved | null {
    try {
      this.written = localStorage.getItem(NAME);
    } catch (e) {
      console.warn('This browser would not give up its save, so this is a new game.', e);
      return null;
    }
    if (this.written === null) {
      console.info('Nothing is saved here, so this is a new game.');
      return null;
    }
    try {
      return readSaved(this.written);
    } catch (e) {
      console.warn(`The save could not be read, so this is a new game. It is put aside as ${UNREAD}.`, e);
      this.write(UNREAD, this.written);
      return null;
    }
  }

  /** Writes only what has changed, so it can be called every frame. */
  save(now: Saved): void {
    const text = JSON.stringify(now);
    if (this.refused || text === this.written) return;
    this.written = text;
    this.write(NAME, text);
  }

  /** Puts another save in the place of this one, or none. Nothing is written after it, since the page is loaded again. */
  replace(saved: Saved | null): void {
    if (saved) this.write(NAME, JSON.stringify(saved));
    else localStorage.removeItem(NAME);
    this.refused = true;
  }

  private write(name: string, text: string): void {
    try {
      localStorage.setItem(name, text);
    } catch (e) {
      this.refused = true;
      console.warn('This browser would not save the game. It can still be played.', e);
    }
  }
}
