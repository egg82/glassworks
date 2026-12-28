import { COLOURS } from '../../src/data/glass.ts';

/** Window glass, one more colour than the game has. This has to run before any shader is put together, so it is imported first. */
const all = COLOURS as { glass: [number, number, number]; fleck: [number, number, number] }[];
export const WINDOW_HUE = all.push({ glass: [0.5, 0.8, 0.7], fleck: [0.7, 0.95, 0.88] }) - 1;
