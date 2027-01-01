/** The change of speed a swing forces on glass: with the pointer inside it, and only near it. */
export const BLOW = { full: 800, clip: 440 } as const;
/** One press is one blow, and blows are at least this many seconds apart. */
export const BETWEEN_BLOWS = 0.08;
/** Seconds a press is held before a steady arm strikes again, so that a slow press is still one blow. */
export const HOLDS_AFTER = 0.4;
/** How far outside glass a swing still finds it, moving or lying still, and how slow counts as still. */
export const AIM = { moving: 92, still: 78, stillBelow: 140 } as const;
/** The help allows for where glass was and will be, this many seconds either way. */
export const LOOKS = [-0.1, -0.05, 0, 0.05, 0.1] as const;
/** Glass has moved on by the time a player who saw it presses. A blow aimed at where it was this many seconds ago still counts. */
export const SEEN = [0, 0.0125, 0.025, 0.0375, 0.05] as const;
/** After the nearest piece, a swing also hits any other this close to the pointer. */
export const ALSO_WITHIN = 34;
/** How fast it throws what survives. */
export const THROWN = { thin: 420, middle: 420, thick: 1280 } as const;
/**
 * The ring that a blow on the floor sends along it. How far it goes to each side is in the kit. `near` how far above the floor a blow still sends
 * one and glass still feels it, `runs` its speed, and `apart` the fewest seconds between two. `lifts` is how fast it throws glass up, in
 * full over the first part of its reach, `even`, and less and less after that. How hard it hits is a peg's bang.
 * Glass it has thrown feels `lands` of its speed when it comes down, where the floor alone would pass on less.
 */
export const SHOCK = { near: 170, runs: 1500, apart: 1 / 3, even: 2 / 3, lifts: { thin: 1300, middle: 1300, thick: 1030 }, along: 90, turns: 3, lands: 0.85 } as const;
