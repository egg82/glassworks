/** What each pane costs, in glass. `node bot/prices.ts write` works these out and writes this file, so change the runs in `src/data/panes.ts` and not this. */
export const PRICES: Readonly<Record<string, number>> = {
  'Pegs': 12,
  'Steady arm': 175,
  'Fireball': 235,
  'More hooks': 295,
  'Steel balls': 365,
  'Fourth burner': 440,
  'Spikes': 440,
  'Hotter fire': 510,
  'Piercing bolt': 585,
  'Lamp oil': 585,
};
