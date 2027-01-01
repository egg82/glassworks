import { GLASS, type KindName } from './glass.ts';

/** A glass joint. It snaps when a hit or a jerk changes the speed between its two sides by more than `snaps`. */
export const JOINT = {
  snaps: 300,
  /** The share of any drift between its two sides that is taken back each step. */
  takesBack: 0.2,
} as const;

/** A part of the still: where its middle is from the belly's, its turn, and what it is joined to and where. */
interface Part { kind: KindName; at: readonly [x: number, y: number]; turn?: number; to: number; joint: readonly [x: number, y: number] }

/** The coil's rings: how far down each is, and the part it is joined to. The third is the one the belly holds. */
const RINGS = [[2, 0], [1, 6], [0, 7], [3, 6], [4, 9], [5, 10]] as const;

/** The still, from the middle of its belly. `to` counts parts from 1, and 0 is the belly. */
export const STILL = {
  /** Where the middle of the belly hangs, and how much of the room's width it all takes. */
  y: 432, ...GLASS.belly.big!,
  /** Where on the belly each rope is tied, how far to the side it meets the beam, and how far it slips when the one beside it goes. */
  ropes: [[-112, -81, -48, 120], [0, -135, 158, 120], [111, -82, -248, 120]],
  parts: [
    { kind: 'neck', at: [0, -226], to: 0, joint: [0, -172] },
    { kind: 'beak', at: [-88, -212], turn: 0.95, to: 1, joint: [-6, -274] },
    { kind: 'arm', at: [206, -4], turn: Math.PI / 2, to: 0, joint: [140, -4] },
    { kind: 'flask', at: [180, 68], to: 3, joint: [180, 6] },
    { kind: 'flask', at: [258, 68], to: 3, joint: [258, 6] },
    ...RINGS.map(([down, to]): Part => ({
      kind: 'ring', at: [-184, -84 + down * 25], turn: 0.14, to, joint: to ? [-184, -84 + (down + (down < 2 ? 0.5 : -0.5)) * 25] : [-145, -34],
    })),
    { kind: 'flask', at: [-184, 114], to: 11, joint: [-184, 54] },
  ] as readonly Part[],
} as const;
