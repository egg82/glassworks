export const STEPS_PER_SECOND = 180;
/** Seconds in one step. */
export const DT = 1 / STEPS_PER_SECOND;
export const GRAVITY = 2100;

/** How quickly air and rope slow things, as a share per second. */
export const DRAG = {
  loose: { move: 0.05, turn: 0.25 },
  hung: { move: 0.3, turn: 1.3 },
  onFloor: { move: 2.5, turn: 5 },
} as const;

/** e: how much of the speed comes back. mu: grip. passes: how much of a landing's speed the glass itself feels. */
export const SURFACE = {
  glass: { e: 0.25, mu: 0.2, passes: 1 },
  ball: { e: 0.3, mu: 0.1, passes: 1 },
  floor: { e: 0.12, mu: 0.6, passes: 0.31 },
  spikes: { e: 0.05, mu: 0.8, passes: 0.62 },
  peg: { e: 0.6, mu: 0.1, passes: 0.12 },
  wall: { e: 0.4, mu: 0.2, passes: 0.3 },
} as const;

/** The air never quite rests, so nothing hanging does either: the push, and how fast each of its two waves turns. */
export const SWAY = { push: 26, waves: [1.1, 1.9], across: 0.0021 } as const;

/** Thick glass comes back up off the floor at these speeds, once each. */
export const HOPS = [780, 420] as const;
