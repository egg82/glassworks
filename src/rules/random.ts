/** Seeded random numbers. The whole state is one number, so a copied world carries on the same way. */
export interface Dice { state: number }

/** From 0 up to 1. */
export function roll(dice: Dice): number {
  let t = (dice.state = (dice.state + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const between = (dice: Dice, a: number, b: number): number => a + roll(dice) * (b - a);
export const pick = <T>(dice: Dice, from: readonly T[]): T => from[Math.floor(roll(dice) * from.length)]!;

export function shuffled<T>(dice: Dice, all: readonly T[]): T[] {
  const out = [...all];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(roll(dice) * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
