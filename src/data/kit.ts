/** What a run is started with: every number that a pane changes. The rules and the drawing read it from the world. */
export interface Kit {
  /** How many panes are set. It decides what has turned up in the rooms. */
  readonly panes: number;
  readonly burners: number;
  /** Seconds for one burner to relight. */
  readonly relight: number;
  /** The fewest and most set pieces in a room, besides the big one. */
  readonly sets: readonly [number, number];
  /** The fewest and most pieces in a room, besides the big one. */
  readonly pieces: readonly [number, number];
  /** How many iron pegs stand in the wall. */
  readonly pegs: number;
  /** How far the bang of one reaches, in play units. */
  readonly blast: number;
  /** How wide the strip of spikes in the floor is, in play units, or 0 when there is none. */
  readonly spikes: number;
  /** How far a bolt goes on past what it was aimed at, parting every rope on its way, or 0 when it stops there. */
  readonly pierces: number;
  /** How far from an oil lamp its flare parts every rope, in play units, or 0 when no lamps hang. */
  readonly flares: number;
  /** Seconds between the blows of a hammer that is held down, or 0 when holding does nothing. */
  readonly steady: number;
  /** How far round the place it is aimed at a bolt parts every rope, or 0 when it takes only the nearest. */
  readonly fireball: number;
  /** Seconds that a jar of steel balls lasts, or 0 when no jar holds any. */
  readonly balls: number;
  /** How far along the floor a blow on it sends a ring to each side, or 0 when it sends none. */
  readonly shock: number;
}

/** How full a room hangs, by how many panes are set. The last goes for every number after it. */
export const HANGS: readonly Pick<Kit, 'sets' | 'pieces'>[] = [
  { sets: [2, 2], pieces: [6, 8] },
  // a garland and the pegs seldom both find a place in fewer
  { sets: [2, 3], pieces: [7, 11] },
  { sets: [3, 3], pieces: [8, 12] },
  { sets: [3, 3], pieces: [9, 14] },
];

/** What a new game starts with. The panes climb from here back up to about the other one. */
export const START: Kit = { ...HANGS[0]!, panes: 0, burners: 3, relight: 2, pegs: 0, blast: 260, spikes: 0, steady: 0, fireball: 0, pierces: 0, flares: 0, balls: 0, shock: 0 };

export const KIT: Kit = { panes: 0, burners: 5, relight: 1.5, sets: [4, 5], pieces: [16, 20], pegs: 0, blast: 260, spikes: 0, steady: 0, fireball: 0, pierces: 0, flares: 0, balls: 0, shock: 0 };
