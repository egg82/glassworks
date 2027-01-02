import type { GlassClass, KindName } from './glass.ts';

/** From this share of its toughness upward, a hit cracks a piece. */
export const CRACKS_FROM = 0.42;
/** The first crack leaves this much of its toughness. */
export const CRACKED_KEEPS = 0.5;
/** What uses up a blow that a kind `stands`, however weak it is. Only these and the next mark such glass, so its cracks show how many it has left. */
export const WEARS = ['hammer', 'jam', 'ball', 'rocket', 'crossbow', 'anvil'] as const;
/** These use one up only when they hit as hard as would crack its glass, so a landing counts and lying there doesn't. */
export const WEARS_IF_HARD = ['spikes'] as const;
/** What breaks glass that `snaps` as it would any other. Every other blow only takes a joint while there is one. */
export const BREAKS_JOINED = ['floor', 'spikes', 'hammer', 'anvil'] as const;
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
/**
 * Glass that first parts into long pieces, along cracks that run straight on the curved wall. `cells` of the hidden mesh lie along its
 * size, and `crushed` is how many of them the hit crushes round it. `rays` cracks run out from a blow that shatters it, and `between`
 * starts more where they have grown far apart. `snaps` is how often the strips between them break across. `foot` is the share of its
 * height that stays in one piece. At the heights in `rings`, on its profile, it snaps right across. `staves` cracks run the whole length of a tube. `bits` is how many bits the whole of it would burst into.
 */
export interface Strips { cells: number; crushed: number; rays: number; between: boolean; snaps: readonly [number, number]; foot: number; rings: readonly number[]; staves: number; bits: number }
const THIN: Strips = { cells: 19, crushed: 1.9, rays: 15, between: true, snaps: [1, 2.6], foot: 0, rings: [], staves: 0, bits: 66 };
const FOOTED: Strips = { cells: 16, crushed: 1.7, rays: 10, between: false, snaps: [0.6, 1.8], foot: 0.2, rings: [], staves: 0, bits: 30 };
const TUBE: Strips = { cells: 17, crushed: 1.5, rays: 5, between: false, snaps: [0.3, 1.2], foot: 0, rings: [], staves: 7, bits: 16 };
const LENGTH: Strips = { ...TUBE, rays: 4, staves: 4, bits: 12 };
export const STRIPS: Partial<Record<KindName, Strips>> = {
  flask: THIN, float: THIN, bottleNeck: THIN, chimneyRing: THIN, bottle: FOOTED, bottleBody: FOOTED, milk: FOOTED, milkBody: FOOTED, fizz: FOOTED, fizzOpen: FOOTED, chimney: TUBE, chimneyBody: TUBE,
  bulb: { ...THIN, bits: 50 }, wine: { ...THIN, rays: 13, bits: 60 }, vials: { ...THIN, rings: [-27.5, 21.5], staves: 3, bits: 60 },
  sodaBottle: { ...THIN, foot: 0.12, bits: 56 }, sodaOpen: { ...THIN, foot: 0.12, bits: 56 },
  lavaLamp: FOOTED, lavaBody: FOOTED, snowGlobe: THIN, globeBody: THIN,
  retort: { ...THIN, cells: 17, crushed: 1.7, rays: 12, snaps: [0.8, 2], bits: 34 }, spout: { ...TUBE, rays: 4, rings: [-28, 22], staves: 3, bits: 20 },
  nest: { ...FOOTED, foot: 0.12 }, nestSecond: { ...FOOTED, foot: 0.12, bits: 24 }, nestLast: { ...THIN, cells: 12, rays: 9, bits: 24 },
  oilLamp: { ...FOOTED, foot: 0.12 }, lampChimney: { ...TUBE, rays: 4, staves: 4, bits: 16 }, lampFoot: { ...FOOTED, foot: 0.12, bits: 26 },
  lantern: { ...FOOTED, foot: 0.15 }, lanternGrip: { ...TUBE, rays: 3, staves: 2, bits: 8 }, lanternLeft: { ...TUBE, rays: 3, staves: 2, bits: 10 }, lanternRight: { ...TUBE, rays: 3, staves: 2, bits: 10 },
  rung: { ...TUBE, rays: 4, staves: 2, bits: 14 },
  tube: LENGTH, tubeSecond: LENGTH, tubeThird: LENGTH, tubeLast: LENGTH,
  flake: { ...THIN, cells: 9, rays: 6, bits: 16 },
  hourglass: { ...FOOTED, foot: 0.12 }, hourglassTop: { ...FOOTED, foot: 0, bits: 24 }, hourglassFoot: { ...FOOTED, bits: 24 },
  decanter: { ...FOOTED, rays: 9, bits: 26 }, decanterBody: { ...FOOTED, rays: 9, bits: 26 }, stopper: { ...FOOTED, cells: 9, rays: 5, snaps: [0, 1], foot: 0, bits: 10 },
  crystalBulb: THIN, crystalFlask: THIN, crystalWine: THIN, crystalFloat: THIN, crystalBottle: THIN, chinaPlate: THIN, chinaCup: THIN,
};
/** The long pieces, and the bits they burst into. */
export const BEATS = {
  /** Seconds a long piece flies before it bursts, how fast the bursting runs out from the hit, in units per second, and how uneven it is. */
  after: 0.025, runs: 1500, uneven: 0.012,
  /** The share of long pieces that never burst, and the share of the whole above which one always does. */
  survive: 0.2, big: 0.25,
  /** The share of its class's push that a long piece parts with. Its bits get all of it on top. */
  parts: 0.5,
} as const;
/** A piece that comes apart: how fast its parts are pushed out, how fast they turn at most, and how hard each is cracked. */
export const APART = { push: [70, 210], spin: 2.2, force: 0.6 } as const;
/** Glass snatched up into a wheel: how near, how fast, and how much harder than its speed the wheel bites. */
export const WHEEL = { near: 24, speed: 60, bite: 1.4 } as const;
/** Glass stuck in the air this many seconds, slower than this, gives way. */
export const JAM = { seconds: 0.35, speed: 45 } as const;
