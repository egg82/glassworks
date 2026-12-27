import { PLAY } from '../data/room.ts';

/** Left to right across the play area, never all the way to one side. */
export const panAt = (x: number): number => Math.max(-.75, Math.min(.75, x / PLAY.width * 2 - 1));

/** A random factor within `spread` around 1, so that no two plays are quite alike. */
export const jitter = (spread: number): number => 1 + (Math.random() - .5) * spread;
