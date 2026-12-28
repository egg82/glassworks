/** What each pane costs, in glass. `node bot/prices.ts write` works these out and writes this file, so change the runs in `src/data/panes.ts` and not this. */
export const PRICES: Readonly<Record<string, number>> = {
  'Pegs': 12,
  'Steady arm': 170,
  'Fireball': 230,
  'More hooks': 300,
  'Steel balls': 360,
  'Fourth burner': 435,
  'Spikes': 435,
  'Hotter fire': 505,
  'Piercing bolt': 580,
  'Lamp oil': 580,
};
