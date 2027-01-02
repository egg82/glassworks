import type { KindName } from '../../data/glass.ts';
import type { Dice } from '../random.ts';
import type { World } from '../world.ts';

/** One piece that a set piece needs: what glass may go there and what never does, and whether it can hang low. The room fills in the rest. */
export interface Slot { takes: 'thick' | 'small' | 'thin' | 'any'; mayHangLow: boolean; without: readonly KindName[]; kind: KindName; low: boolean }

export type SetName = 'one' | 'pair' | 'chain' | 'knot' | 'counterweight' | 'rack' | 'swing' | 'still' | 'sheet' | 'garland' | 'racks' | 'clash' | 'mobile' | 'level' | 'ladder' | 'curtain' | 'plank' | 'stack' | 'bottleRack' | 'crate' | 'glasses' | 'flasks';
/** `noPegs` is a stretch, counted from its left, that it swings through. */
export interface Hung { width: number; noPegs?: readonly [number, number]; hang(w: World, left: number): void }
export interface SetPiece {
  /** How many panes must be set before it turns up in a room. */ after?: number;
  /** Glass it has besides what the room deals it. */ rungs?: number;
  /** The most of it in one room, where that is fewer than of other kinds. */ most?: number;
  /** It is a way to hang china, for a kit that has this much of it. */ china?: number;
  /** It is a way to hang corked bottles, for a kit that has this many of them. */ fizz?: number;
  /** It is a crate, for a kit that packs this many bottles in it. They take the place of as many pieces. */ crate?: number;
  /** Only for rooms with few pieces. */ small?: true;
  /** It is the big one, and a room that has one has only that. */ big?: true;
  /** It is a big one for a kit that has this many kinds of showpiece. The others need glass that is big. */ showpiece?: number;
  /** Glass that never hangs in it. */ without?: readonly KindName[];
  /** It keeps pegs off so long a stretch that, where there are any, it hangs at an end of the row. `only` never shares a room with another like that. */ pegsBesideIt?: true | 'only';
  /** Pieces hang one under the other in it, three at least, for an anvil to go down through. */ tower?: true;
  slots: readonly (readonly [takes: Slot['takes'], mayHangLow: boolean])[]; bolts: number; lay(dice: Dice, slots: Slot[]): Hung
}
