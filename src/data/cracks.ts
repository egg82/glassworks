/** How cracks grow. Lengths are shares of a piece's size: the side of a square with its area. */
export const CRACKS = {
  /** The hidden mesh has about this many cells along a piece's size. */
  fineness: 14,
  /** Crushed glass round the hit: its radius in cells, for the weakest and the hardest hit. */
  star: [0.9, 1.7],
  /** Cracks that run out from the hit. */
  runs: [3, 6],
  /** How far they run, for the weakest hit and for one that just shatters it, and how unequal they are. */
  reach: [0.42, 1.15],
  uneven: [0.4, 1.35],
  /** A run is made of straight facets this long, with a kink between them, in radians. */
  facet: [0.07, 0.24],
  kink: 0.62,
  /** Forks per size run, the angle they leave at, and how much of the rest of the run they get. */
  forks: 2.1,
  forkAngle: [0.42, 1.05],
  forkShare: [0.3, 0.75],
  /** Hairlines that splinter off and stop. They are seen but never part the glass. */
  hairs: 7,
  hairLength: [0.04, 0.2],
  /** Old cracks run on by this share of a new hit's reach. */
  growOn: [0.25, 0.8],
  /** Seconds a run takes. It starts fast and slows as it spends itself. */
  seconds: 0.1,
  /** When it shatters: extra short cracks between the long ones, so what lies near the hit goes to slivers. */
  slivers: [0.22, 0.6],
  /** When it shatters: rings of cross cracks at these distances from the hit, in star radii. */
  rings: [1.9, 3.4, 6, 10],
  ringChance: 0.8,
  /** No piece is left bigger than this share of the whole. */
  biggest: 0.16,
} as const;
