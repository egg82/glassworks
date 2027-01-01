/** Where the anvil hangs: how long its rope may be, the shortest first, how far beside a rope its side may be, where less than nothing is in front of it, how far it keeps from glass and from a peg, and how much of a piece must hang under it for it to count. So many pieces one under the other are a `row`, and `fromWall` is from its side. */
export const ANVIL = { ropes: [30, 50, 75, 105, 140, 180, 230], beside: [7, 20, 35, 55, -12, -25], offGlass: 15, offPeg: 12, over: 10, row: 3, fromWall: 24 } as const;

/** What smashes: how fast it moves when it does, how much harder it hits than a piece can stand, and the share of its speed that it keeps when a piece goes, and when it lands. */
export const SMASH = { from: 60, over: 1.3, keeps: 0.94, lands: { up: 0.05, along: 0.25 } } as const;
