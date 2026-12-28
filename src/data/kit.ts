/** What a run is started with: every number that a pane can change. The rules and the drawing read it from the world. */
export interface Kit {
  readonly burners: number;
  /** Seconds for one burner to relight. */
  readonly relight: number;
  /** The fewest and most set pieces in a room, besides the big one. */
  readonly sets: readonly [number, number];
  /** The fewest and most pieces in a room, besides the big one. */
  readonly pieces: readonly [number, number];
}

export const KIT: Kit = { burners: 5, relight: 1.5, sets: [4, 5], pieces: [16, 20] };
