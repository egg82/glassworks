/** What each pane costs, in glass. `node bot/prices.ts write` works these out and writes this file, so change the runs in `src/data/panes.ts` and not this. */
export const PRICES: Readonly<Record<string, number>> = {
  'Pegs': 12,
  'Steady arm': 170,
  'Fireball': 230,
  'Fourth burner': 285,
  'Steel balls': 285,
  'More hooks': 345,
  'Spikes': 425,
  'Hotter fire': 495,
  'Piercing bolt': 585,
  'Lamp oil': 585,
};
