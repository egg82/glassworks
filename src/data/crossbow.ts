import { HAMMER_LINE } from './room.ts';

/** The crossbow on the left wall, which shoots at glass that falls past it. In play units, seconds and radians. */
export const CROSSBOW = {
  /** What it turns on: a short post on the left wall's bracket. */
  x: -39, y: HAMMER_LINE - 26,
  /** How fast it turns, and how far up or down from level. */
  turns: 5, swings: 0.5,
  /** The highest place it hits glass at, up where ropes still hang in its way. It follows what is above that, and waits. */
  above: HAMMER_LINE - 260,
  /** How far the point of its bolt is from what it turns on, half as thick as the bolt is to glass, and how fast that flies. */
  point: 111, r: 7, flies: 3600,
  /** The change of speed a bolt forces on glass: thin and middle glass goes and the bolt flies on, thick glass cracks and stops it. The same on thick glass for a bolt that goes through that. And how fast what it doesn't break is pushed away. */
  hits: 800, drives: 1900, shoves: 220,
} as const;
