/** From this share of its toughness upward, a hit cracks a piece. */
export const CRACKS_FROM = 0.42;
/** The first crack leaves this much of its toughness. */
export const CRACKED_KEEPS = 0.5;
/** Seconds after a crack in which only a harder blow hurts it. */
export const SPARED = 0.1;
/** Seconds a finished piece is still seen, cracked through, before it flies apart. */
export const GOES_AFTER = { thin: 0.04, middle: 0.04, thick: 0.075 } as const;
/** A piece that comes apart: how fast its parts are pushed out, how fast they turn at most, and how hard each is cracked. */
export const APART = { push: [70, 210], spin: 2.2, force: 0.6 } as const;
/** Glass snatched up into a wheel: how near, how fast, and how much harder than its speed the wheel bites. */
export const WHEEL = { near: 24, speed: 60, bite: 1.4 } as const;
/** Glass stuck in the air this many seconds, slower than this, gives way. */
export const JAM = { seconds: 0.35, speed: 45 } as const;
