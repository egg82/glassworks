import { LOOKS, type Look, type LookName } from '../../data/looks.ts';

const ALL = Object.entries(LOOKS) as [LookName, Look][];

/** The looks that new glass of these names brings. */
export const looksWith = (names: readonly string[]): LookName[] => ALL.filter(([, l]) => l.with !== null && names.includes(l.with)).map(([name]) => name);

/** How a room looks that the new glass of this name leads, or none. */
export const lookOf = (leads: string | null): LookName => (leads === null ? undefined : looksWith([leads])[0]) ?? 'workshop';
