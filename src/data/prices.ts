/** What a whole pane costs once the panes before it are paid for, in glass, before its own share. The first number is the very first part alone. `node bot/prices.ts write` works these out and writes this file. */
export const STEPS: readonly number[] = [6, 35, 72, 163, 199, 215, 227, 227, 227, 234, 260, 290];
