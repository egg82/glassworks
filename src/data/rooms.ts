/** How rooms are hung. Lengths are play units, and feet are measured down from the top of the play area. */
export const ROOM = {
  /** The most set pieces of one kind. */
  alike: 2,
  /** A room that can hang more pieces than this has none of the set pieces that are for small rooms. */
  small: 8,
  /** How many rooms have a way to hang that a pane brought, and how many are sure of a kind of glass that one did, once there is one of those, two, and three or more. */
  oftenBrought: [1 / 3, 1 / 2, 2 / 3],
  /** How many of the pieces are middle. How many are thick is in the kit, and the rest are thin. */
  middle: 0.25,
  /** How many rooms have an oil lamp once those hang, and how many of these have two. */
  lamps: 2 / 3, twoLamps: 0.2,
  /** How many rooms hang without a crate after one that had it. */
  uncrated: 2,
  /** How many rooms have two big ones, once they may, and how many fewer pieces such a room has at most. */
  twoBig: 0.2, forSecondBig: 4,
  /** Space between one set piece and the next, and beside a side wall. */
  apart: 30,
  /** Pieces nearer than this from side to side hang beside each other, and never have the same colour. */
  beside: 90,
  /** Every foot starts at least this far above the hammer's line. */
  aboveLine: 40,
  /** Where feet hang, and where middle pieces have theirs, low enough to crack and live: one for every so many pieces, and no more than `lowPieces`. */
  feet: [390, 750], low: [660, 750], onePerLow: 3, lowPieces: 4,
  /** The shortest rope from the beam to a piece's tie. */
  shortest: 30,
} as const;

export const SETS = {
  chain: { gap: [14, 30] },
  /** One under the other with rope enough between them to aim at. */
  pair: { gap: [70, 120] },
  knot: { below: [60, 100], between: 28, topsFrom: 195 },
  counterweight: { between: 62, heavyFeet: [330, 420], lightFeet: [470, 700], heldAside: 34, wheelBelow: 26 },
  rack: { between: 24, y: [150, 260], ropes: [16, 90], weight: 3 },
  /** Where each neighbour hangs from the jar, and the middle of its long rope. */
  swing: { heavyFoot: [325, 342], tiedAside: 46, anchor: 302, neighbours: [162, 264, 366], feet: [425, 500] },
  /** Four on one slack rope. From hook to piece sideways and from piece to piece, how deep the rope sags, and the thin neighbour under one end: how far in from that hook, and where its foot hangs. No peg stands between the hooks, or nearer to them than `clear`. */
  garland: { end: 110, step: 170, sag: [500, 530], under: [100, 130], feet: [720, 750], clear: 150 },
  /** A bar on a chain: from the chain out to the nearest small piece, from small piece to small piece, their ropes, where the thick one's foot hangs, how far under the beam the far end of the bar stays when it stands on end, what the bar weighs (a light one hardly lowers the thick piece when it tips), and how far above its middle it is hung from. */
  mobile: { first: [120, 150], between: 24, ropes: [[20, 30], [60, 80], [100, 125]], heavyFoot: [744, 756], clear: 56, weight: 4, eye: 12 },
  /** A long tube on two ropes: how high it hangs, how far in from each end it is tied, and the glass at both ends of it: how far off, and how far below it a foot hangs. */
  level: { y: [330, 440], tiedIn: 18, off: 44, below: [215, 265] },
  /** Three rungs, one under the other: where the lowest hangs, how far apart they are, which is more than they are long, so that they don't meet when it swings over, and how far in from its ends each is tied. */
  ladder: { low: [680, 745], apart: [158, 172], tiedIn: 12 },
  /** Five on ropes close together: how far apart those are, and where feet hang, by turns high and low so that the glass has room. */
  curtain: { apart: 72, high: [470, 520], low: [700, 750] },
  /** Thin glass on both sides of the still: how far off, and how high its middle hangs. Pegs keep this clear of it, or they would finish it in nearly every room. */
  still: { off: 30, y: [455, 555], clear: 60 },
  /** The great sheet: where its middle hangs, how far out on it, and then on the beam, its two ropes are tied, as shares of half its width, and how far off its neighbours are. The thick one hangs as in `swing`, and a bolt at its short rope sends it into the glass. The thin one's middle hangs as the still's neighbours do. */
  sheet: { y: 420, tied: 0.72, beam: 0.82, off: 30, heavyFoot: [325, 342], tiedAside: 46, anchor: 330, thinY: [455, 555], clear: 60 },
  /** Two racks: the upper one's height, the ropes under each, the gap between its glass, how far below that glass the lower rack is, how far a rack runs past its glass, how far the lower one's ropes stand off the upper one's glass, and the least there is between the upper one's two ropes: more than a fireball is wide. */
  racks: { y: [105, 135], ropes: [16, 40], between: 12, under: [70, 100], lip: 24, clear: 32, apart: 200 },
  /** Two thick ones: the height of their ties, how far out the near side of each is held and how much further its short rope is tied, how far below the beam the ring is, and the thin glass: how far from the middle, and where its feet hang. The short ropes are long enough that a fireball at the upper half of one leaves the piece's other rope alone. */
  clash: { tieAt: [245, 250], aside: 205, tiedAside: 80, below: 10, between: 70, feet: [480, 530] },
} as const;

/** The new kinds of glass that have rooms of their own, by their names in the kit. */
export const NEW_GLASS = ['crystal', 'anvil', 'china', 'fizz'] as const;
