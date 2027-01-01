import { GLASS, KIND_NAMES, type KindName } from '../../data/glass.ts';

export interface Profile {
  top: number; foot: number; widest: number;
  /** Where a neck meets the body, if it has one. */
  neck: number | null;
  radius(y: number): number;
}

/** A monotone cubic through the points, so shoulders are round and nothing overshoots. */
function spun({ profile: points, keeps }: { profile: readonly (readonly [number, number])[]; keeps?: readonly [number, number] }): Profile {
  const n = points.length;
  const Y = points.map(p => p[0]), R = points.map(p => p[1]);
  const slope = Y.slice(1).map((y, i) => (R[i + 1]! - R[i]!) / (y - Y[i]!));
  const tangent = Y.map((_, i) => {
    if (i === 0) return slope[0]!;
    if (i === n - 1) return slope[n - 2]!;
    const a = slope[i - 1]!, b = slope[i]!;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const [top, foot] = keeps ?? [Y[0]!, Y[n - 1]!];
  const radius = (y: number) => {
    if (y < top || y > foot) return 0;
    let i = 0;
    while (i < n - 2 && y > Y[i + 1]!) i++;
    const h = Y[i + 1]! - Y[i]!, t = (y - Y[i]!) / h, t2 = t * t, t3 = t2 * t;
    return Math.max(0, (2 * t3 - 3 * t2 + 1) * R[i]! + (t3 - 2 * t2 + t) * h * tangent[i]!
      + (3 * t2 - 2 * t3) * R[i + 1]! + (t3 - t2) * h * tangent[i + 1]!);
  };
  let neck: number | null = null, widest = Math.max(...R.filter((_, i) => Y[i]! >= top && Y[i]! <= foot));
  if (keeps) widest = Math.max(widest, radius(top), radius(foot));
  for (let y = top + 8; y < foot; y++) {
    if (radius(y) <= widest * 0.62) continue;
    if (y - top > 22) neck = y - 3;
    break;
  }
  return { top, foot, widest, neck, radius };
}

export const PROFILES = Object.fromEntries(
  KIND_NAMES.map(k => [k, spun(GLASS[k])])) as Record<KindName, Profile>;

/** Whether a kind that sheds a part keeps its lip, and with it the rope it hangs by. */
export function keepsLip(kind: KindName): boolean {
  const { sheds } = GLASS[kind];
  return !!sheds && PROFILES[sheds.leaves].top <= PROFILES[kind].top;
}
