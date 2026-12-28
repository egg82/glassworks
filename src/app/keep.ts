import { readSaved, type Saved } from '../rules/paying/saved.ts';

const NAME = 'glassworks';

/** The game as it is kept in this browser. Without storage the game plays on, and forgets. */
export class Keep {
  private written: string | null = null;
  private refused = false;

  /** What was kept, or null for a new game. */
  load(): Saved | null {
    try {
      this.written = localStorage.getItem(NAME);
      if (this.written !== null) return readSaved(this.written);
      console.info('Nothing is saved here, so this is a new game.');
    } catch (e) {
      console.warn('The save could not be read, so this is a new game.', e);
    }
    return null;
  }

  /** Writes only what has changed, so it can be called every frame. */
  save(now: Saved): void {
    const text = JSON.stringify(now);
    if (this.refused || text === this.written) return;
    try {
      localStorage.setItem(NAME, text);
      this.written = text;
    } catch (e) {
      this.refused = true;
      console.warn('This browser would not save the game. It can still be played.', e);
    }
  }
}
