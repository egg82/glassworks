import type { Breaks } from './held.ts';

export type Tool = 'ball' | 'jar' | 'hammer';
/** What each thing does to the sheet. Guesses, for the owner to judge. */
export const WAYS: Record<Tool, Breaks & { bits: number; push: number }> = {
  ball: { hole: 21, ragged: 0, neat: true, runs: 5, reach: [50, 210], bend: 0.12, rings: [], growOn: 90, bits: 80, push: 420 },
  jar: { hole: 34, ragged: 0.4, neat: false, runs: 11, reach: [150, 460], bend: 0.3, rings: [75, 125, 200], growOn: 220, bits: 330, push: 620 },
  hammer: { hole: 26, ragged: 0.3, neat: false, runs: 9, reach: [100, 330], bend: 0.3, rings: [55, 105], growOn: 180, bits: 200, push: 560 },
};
/** The whole sheet landing: fans of cracks from several places along its lower edge. */
export const LANDS: Breaks = { hole: 24, ragged: 0.4, neat: false, runs: 11, reach: [260, 700], bend: 0.25, rings: [80, 150, 235, 330, 430], growOn: 0 };
/** As wide as the still, and hung with its middle about where the still's is. */
export const SHEET = { width: 518, height: 400, x: 1230, y: 420, spacing: 15, frame: 9, weight: 46 } as const;
