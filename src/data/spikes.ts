/** The strip of spikes in the floor, in play units. How wide it is, is in the kit. */
export const SPIKES = {
  /** How high the points stand, how far apart they are, and how far in from the strip's ends the first and the last stand. */
  tall: 66, apart: 34, inset: 12,
  /** How far it keeps from the walls at least, so that the widest jar can lie between and be reached, and from under the big one. */
  fromWall: 270, fromBig: 60,
  /** Seconds it takes to come up out of the floor, and to go down into it once the run is over. */
  comes: 0.4,
} as const;
