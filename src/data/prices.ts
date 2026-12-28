/** What each pane costs, in glass. `node bot/prices.ts write` works these out and writes this file, so change the runs in `src/data/panes.ts` and not this. */
export const PRICES: Readonly<Record<string, number>> = {
  'Pegs': 12,
  'Steady arm': 175,
  'Fireball': 235,
  'Fourth burner': 290,
  'Steel balls': 295,
  'More hooks': 350,
  'Spikes': 440,
  'Hotter fire': 515,
  'Piercing bolt': 595,
  'Lamp oil': 595,
};
