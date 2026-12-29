/** What the player is told once. */
const WORDS = {
  burn: ['Click a rope to burn it', 'Tap a rope to burn it'],
  swing: ['Click down here to swing the hammer', 'Tap down here to swing the hammer'],
  sweep: ['Drag the glass into the fire', 'Drag the glass into the fire'],
  window: ['Click the window to choose a pane', 'Tap the window to choose a pane'],
  choose: ['Choose a pane. It changes how you smash', 'Choose a pane. It changes how you smash'],
} as const;
export type Word = keyof typeof WORDS;

const SIDES = ['above', 'under', 'beside', 'top'] as const;
export type Side = (typeof SIDES)[number];

/** A few words beside the thing they are about, until the player has done it. */
export class Words {
  private out = document.querySelector<HTMLElement>('#word')!;

  /** `at` is on the page, in its own pixels, or null when there is nothing to say. The words stand on that side of it, inside the page. `top` is the top of the page, and points at nothing. */
  show(word: Word | null, at: readonly [number, number] | null, touches: boolean, side: Side = 'above'): void {
    const { out } = this, on = word !== null && at !== null;
    out.classList.toggle('on', on);
    if (!on) return;
    const say = WORDS[word][touches ? 1 : 0];
    if (out.textContent !== say) out.textContent = say;
    for (const s of SIDES) out.classList.toggle(s, s === side);
    const half = out.offsetWidth / 2 + 10, x = side === 'beside' ? Math.min(innerWidth - 2 * half, at[0]) : Math.max(half, Math.min(innerWidth - half, at[0]));
    out.style.left = `${x}px`;
    out.style.top = `${side === 'above' ? Math.max(out.offsetHeight + 20, at[1]) : at[1]}px`;
    out.style.setProperty('--tip', `${at[0] - x}px`);
  }
}
