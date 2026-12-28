import type { GlassClass } from './glass.ts';

/** From this share of its toughness upward, a hit cracks a piece. */
export const CRACKS_FROM = 0.42;
/** The first crack leaves this much of its toughness. */
export const CRACKED_KEEPS = 0.5;
/** Seconds after a crack in which only a harder blow hurts it. */
export const SPARED = 0.1;
/** How a piece goes once it is finished. */
export interface Way {
  /** Seconds it is still seen, cracked through, before it flies apart. */
  after: number;
  /** Cells of its hidden mesh in each bit, for glass that goes to fine bits. 0: it breaks along the cracks that were seen. */
  crumbs: number;
  /** How fast the break runs out from where it was hit, in units per second. */
  runs: number;
  /** How hard its pieces are thrown, and whether from where it was hit, 0, or from its middle, 1. */
  push: number; outward: number;
}
export const WAYS: Record<GlassClass, Way> = {
  thin: { after: 0.015, crumbs: 6, runs: Infinity, push: 0.85, outward: 1 },
  middle: { after: 0.04, crumbs: 0, runs: 2600, push: 1, outward: 0 },
  thick: { after: 0.1, crumbs: 0, runs: Infinity, push: 1.35, outward: 0.6 },
};
/** A piece that comes apart: how fast its parts are pushed out, how fast they turn at most, and how hard each is cracked. */
export const APART = { push: [70, 210], spin: 2.2, force: 0.6 } as const;
/** Glass snatched up into a wheel: how near, how fast, and how much harder than its speed the wheel bites. */
export const WHEEL = { near: 24, speed: 60, bite: 1.4 } as const;
/** Glass stuck in the air this many seconds, slower than this, gives way. */
export const JAM = { seconds: 0.35, speed: 45 } as const;
