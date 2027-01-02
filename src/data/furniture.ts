/** Something dark on the floor under a piece, or on the piece: its middle and its size, as shares of the picture, and how dark it is, from 0 to 1. */
export interface Shade { at: readonly [number, number]; size: readonly [number, number]; dark: number }

/** A piece of furniture at the back wall. `picture` is a file in the folder `art` beside the page, and without it the piece isn't there. `x` is its middle, and `foot` is where its picture ends. */
export interface Piece {
  picture: string; x: number; foot: number; width: number; height: number;
  /** How far down the picture its top part ends, and how much more moonlight falls on that than on what is under it. */
  top: { ends: number; more: number };
  /** How much of the window it sees outside the moonbeam. */
  sees: number;
  /** How far its dark parts are lifted, from 0. */
  lift: number;
  /** At most four. */
  shades: readonly Shade[];
}

/** The dresser, which stands flat on the floor. Its shelves are deep, and have to be seen to be empty. */
export const DRESSER: Piece = {
  picture: 'dresser-e3f8e11a.webp', x: 464, foot: 1150, width: 410, height: 650, top: { ends: 0.58, more: 1 }, sees: 0.55, lift: 0.55,
  shades: [{ at: [0.5, 0.985], size: [0.66, 0.055], dark: 0.8 }, { at: [0.5, 0.99], size: [0.53, 0.02], dark: 0.9 }],
};

/** The cabinet on its short feet. The marks on its velvet have to be seen. */
export const CABINET: Piece = {
  picture: 'cabinet-94673b97.webp', x: 464, foot: 1146, width: 375, height: 620, top: { ends: 0.24, more: 1 }, sees: 0.5, lift: 0.4,
  shades: [{ at: [0.5, 0.975], size: [0.62, 0.06], dark: 0.85 }, { at: [0.07, 0.99], size: [0.1, 0.02], dark: 0.9 }, { at: [0.93, 0.99], size: [0.1, 0.02], dark: 0.9 }],
};

/** The stump, with the nails that held the anvil and the pale mark where it stood, which have to be seen. */
export const STUMP: Piece = {
  picture: 'stump-649988ac.webp', x: 464, foot: 1146, width: 232, height: 220, top: { ends: 0.28, more: 1.2 }, sees: 0.6, lift: 0.5,
  shades: [{ at: [0.47, 0.95], size: [0.62, 0.13], dark: 0.85 }, { at: [0.47, 0.985], size: [0.46, 0.04], dark: 0.9 }],
};

/** The two barrels on their plank, with the empty rack on top of them, whose holes have to be seen. */
export const BARRELS: Piece = {
  picture: 'barrels-753f0830.webp', x: 440, foot: 1146, width: 424, height: 344, top: { ends: 0.28, more: 1.1 }, sees: 0.6, lift: 0.4,
  shades: [{ at: [0.5, 0.97], size: [0.62, 0.07], dark: 0.85 }, { at: [0.5, 0.99], size: [0.53, 0.025], dark: 0.9 }],
};

/** The chair with the hat on it, which is its top part. */
export const CHAIR: Piece = {
  picture: 'chair-34d01861.webp', x: 464, foot: 1148, width: 263, height: 434, top: { ends: 0.55, more: 1.35 }, sees: 0.18, lift: 0,
  shades: [{ at: [0.46, 0.95], size: [0.6, 0.075], dark: 0.7 }, { at: [0.08, 0.985], size: [0.13, 0.025], dark: 0.85 }, { at: [0.16, 0.908], size: [0.12, 0.02], dark: 0.85 }, { at: [0.76, 0.975], size: [0.33, 0.04], dark: 0.85 }],
};
