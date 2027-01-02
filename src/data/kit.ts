import type { KindName } from './glass.ts';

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
  /** The share of the pieces that are thick, and which kinds of thick glass are dealt. */
  readonly thick: number;
  readonly thickKinds: readonly KindName[];
  /** The big one hangs in every room. */
  readonly big: boolean;
  /** How many kinds of showpiece take turns with the still and the sheet: none, a rack of flasks from 1 on, a tower of glasses from 2 on, and from 3 on two big ones now and then hang at once. */
  readonly showpieces: number;
  /** How many iron pegs stand in the wall. */
  readonly pegs: number;
  /** How far the bang of one reaches, in play units. */
  readonly blast: number;
  /** How wide the strip of spikes in the floor is, in play units, or 0 when there is none. */
  readonly spikes: number;
  /** How far a bolt goes on past what it was aimed at, parting every rope on its way, or 0 when it stops there. */
  readonly pierces: number;
  /** How many ropes more a bolt jumps to from the one it parts, or 0 when it stops there. */
  readonly jumps: number;
  /** How far from an oil lamp its flare parts every rope, in play units, or 0 when no lamps hang. */
  readonly flares: number;
  /** Seconds between the blows of a hammer that is held down, or 0 when holding does nothing. */
  readonly steady: number;
  /** How far round the place it is aimed at a bolt parts every rope, or 0 when it takes only the nearest. */
  readonly fireball: number;
  /** Seconds that a jar of steel balls lasts, or 0 when no jar holds any. */
  readonly balls: number;
  /** The share of the jars that hold balls, once any does. */
  readonly ballJars: number;
  /** How far along the floor a blow on it sends a ring to each side, or 0 when it sends none. */
  readonly shock: number;
  /** How many pieces come down once the room is cleared, or 0 when none do. */
  readonly helping: number;
  /** How many rockets the one bottle of them in a room holds, or 0 when none hangs. */
  readonly rockets: number;
  /** Seconds from a shot of the crossbow until it is loaded again, or 0 when none is on the wall. */
  readonly crossbow: number;
  /** Its bolt goes on through thick glass. */
  readonly boltThrough: boolean;
  /** How many pieces of crystal hang in a room that has any, or 0 when none do, and how near to one that breaks thin glass goes with it, or 0 when none does. */
  readonly crystal: number;
  readonly hums: number;
  /** How many anvils hang in a room of theirs, or 0 when none do, and how far along the floor one that lands makes glass hop, or 0 when none does. */
  readonly anvil: number;
  readonly thuds: number;
  /** How much of the fine china hangs in a room of its own: cups among the glass from 1 on, stacks of plates from 2 on, and a plank with both from 3 on, or 0 when none does. */
  readonly china: number;
  /** How many corked bottles hang among the glass of a room of theirs, or 0 when none do, and from 2 on a rack of three hangs there in their place if it fits, and how many times as long as at first they shoot about. */
  readonly fizz: number;
  readonly fizzLasts: number;
  /** How many bottles are packed in a crate, which hangs in every third room, or 0 when none does, and whether one of them holds something. */
  readonly crate: number;
  readonly crateHolds: boolean;
  /** How many pieces of a room have a gold rim, and whether one that pays for it gilds another. */
  readonly gilded: number;
  readonly gildsOn: boolean;
  /** How far the burst of hot glass reaches, or 0 when fire makes none hot, and how hard it hits what is right beside it. */
  readonly hot: number;
  readonly hotHits: number;
  /** How big the hammer's head is, where 1 is the plain one. A bigger one lands deeper and shakes the picture more. */
  readonly head: number;
  /** How many times as fast as a plain hammer it throws what survives its blow. */
  readonly throws: number;
  /** How many blows one of the hammer's counts as on glass that stands a number of them. */
  readonly wears: number;
  /** How many times as hard the hammer hits thick glass, unless that is flat. */
  readonly onThick: number;
  /** The colours that the glass is dealt, by number. */
  readonly colours: readonly number[];
}

/** What a new game starts with: two or three small pieces, in the three plain colours. The panes climb from here back up to about the other one. */
export const START: Kit = { panes: 0, sets: [1, 5], pieces: [2, 3], thick: 0, thickKinds: [], big: false, showpieces: 0, burners: 3, relight: 2, pegs: 0, blast: 260, spikes: 0, steady: 0, fireball: 0, pierces: 0, jumps: 0, flares: 0, balls: 0, ballJars: 0.5, shock: 0, helping: 0, rockets: 0, crystal: 0, hums: 0, anvil: 0, thuds: 0, china: 0, fizz: 0, fizzLasts: 1, crate: 0, crateHolds: false, gilded: 0, gildsOn: false, hot: 0, hotHits: 1200, crossbow: 0, boltThrough: false, head: 1, throws: 1, wears: 1, onThick: 1, colours: [8, 9, 10] };

export const KIT: Kit = { panes: 0, burners: 5, relight: 1.5, sets: [4, 5], pieces: [16, 20], thick: 0.25, thickKinds: ['jar', 'demijohn', 'brick', 'paperweight'], big: true, showpieces: 0, pegs: 0, blast: 260, spikes: 0, steady: 0, fireball: 0, pierces: 0, jumps: 0, flares: 0, balls: 0, ballJars: 0.5, shock: 0, helping: 0, rockets: 0, crystal: 0, hums: 0, anvil: 0, thuds: 0, china: 0, fizz: 0, fizzLasts: 1, crate: 0, crateHolds: false, gilded: 0, gildsOn: false, hot: 0, hotHits: 1200, crossbow: 0, boltThrough: false, head: 1, throws: 1, wears: 1, onThick: 1, colours: [0, 1, 2, 3, 4, 5, 6, 7] };
