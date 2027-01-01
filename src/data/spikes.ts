/** The strip of spikes in the floor, in play units. How wide it is, is in the kit. */
export const SPIKES = {
  /** How high the points stand, so that they show above a deep pile, how far apart they are, and how far in from the strip's ends the first and the last stand. */
  tall: 100, apart: 40, inset: 18,
  /** How far it keeps from a wall that it doesn't run up to, so that the widest jar can lie between and be reached, and from under the big one, and how far in from its ends the piece it lies under hangs. */
  fromWall: 170, fromBig: 60, within: 65,
  /** Seconds it takes to come up out of the floor, and to go down into it once the run is over. Any faster and glass on them drops, tumbles, and is still rolling when the furnace draws it in. */
  comes: 0.7,
} as const;
