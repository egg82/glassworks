import { LOOKS, type Look, type LookName } from '../../data/looks.ts';

const ALL = Object.entries(LOOKS) as [LookName, Look][];

/** The looks that go with these names, which are those of `hangsIn`. */
export const looksWith = (names: readonly string[]): LookName[] => ALL.filter(([, l]) => l.with !== null && names.includes(l.with)).map(([name]) => name);

/** How a room looks with this in it. Where two looks would do, its seed decides, so that it always looks the same. */
export function lookOf(hangs: readonly string[], seed: number): LookName {
  const fit = looksWith(hangs);
  return fit[seed % fit.length] ?? 'workshop';
}
