import { FLAT_GLASS_WAYS, FLAT_WAYS, type FlatWay } from '../../src/data/flat.ts';
import { GLASS } from '../../src/data/glass.ts';

export type Tool = 'ball' | 'jar' | 'hammer';
/** What each thing does to the sheet, which is the game's, and how small its bits are and how hard they fly. */
export const WAYS: Record<Tool, FlatWay & { bits: number; push: number }> = {
  ball: { ...FLAT_WAYS.ball!, bits: 80, push: 420 },
  jar: { ...FLAT_GLASS_WAYS.thick!, bits: 330, push: 620 },
  hammer: { ...FLAT_WAYS.hammer!, bits: 200, push: 560 },
};
export const SHEET = { ...GLASS.sheet.flat!, x: 1230, y: 420, weight: GLASS.sheet.weight } as const;
