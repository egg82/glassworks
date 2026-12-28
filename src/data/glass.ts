export type GlassClass = 'thin' | 'middle' | 'thick';

export interface GlassKind {
  class: GlassClass;
  weight: number;
  /** The change of speed that shatters it, in units per second. */
  toughness: number;
  scale: number;
  /** Outline from lip to foot, as [height, radius]. Glassware is this profile spun round its axis. */
  profile: readonly (readonly [number, number])[];
  /** A ball meets things as a ball, whatever its profile. */
  ball?: number;
  /** Only ever part of something bigger. */
  part?: true;
  /** A chunk cut from a bigger piece: its corners, on that piece's profile. */
  cut?: readonly (readonly [number, number])[];
  /** The parts it leaves when it breaks. */
  into?: readonly string[];
  /** When it goes, whatever of its own kind is joined to it goes next. */
  runsOn?: true;
}

const BELLY = [[-92, 20], [-86, 24], [-80, 22], [-72, 28], [-60, 46], [-40, 64], [-10, 74], [20, 73], [45, 60], [62, 38], [70, 18], [72, 0]] as const;
const chunk = (cut: GlassKind['cut']) => ({ class: 'thick', weight: 8, toughness: 900, scale: 1.9, profile: BELLY, part: true, cut }) as const;

const kinds = {
  bulb: {
    class: 'thin', weight: 0.8, toughness: 340, scale: 1,
    profile: [[-46, 10], [-44, 13], [-30, 13], [-24, 14.5], [-11, 26], [4, 33], [18, 32.5], [30, 24], [37, 12], [39, 0]],
  },
  flask: {
    class: 'thin', weight: 0.8, toughness: 340, scale: 1,
    profile: [[-60, 11], [-58, 13], [-54, 12], [-51, 8], [-28, 8.5], [-14, 14], [2, 28], [18, 36], [32, 37], [45, 31], [54, 20], [57, 0]],
  },
  wine: {
    class: 'thin', weight: 0.8, toughness: 380, scale: 1,
    profile: [[-74, 8], [-72, 10.5], [-66, 10.5], [-64, 8], [-34, 9], [-22, 13], [-8, 23], [4, 25.5], [58, 25.5], [66, 24.5], [70, 20], [72, 0]],
  },
  float: {
    class: 'thin', weight: 0.8, toughness: 340, scale: 1, ball: 40,
    profile: [[-41, 0], [-40, 8], [-36, 17], [-28, 28], [-16, 37], [0, 41], [16, 37], [28, 28], [36, 17], [40, 8], [41, 0]],
  },
  bottle: {
    class: 'middle', weight: 1.2, toughness: 550, scale: 1,
    profile: [[-60, 12], [-58, 14.5], [-52, 14.5], [-49, 10.5], [-36, 10.5], [-29, 14], [-20, 27], [-10, 32], [0, 33], [44, 33], [54, 31.5], [59, 27], [61, 0]],
  },
  decanter: {
    class: 'middle', weight: 1.2, toughness: 550, scale: 1,
    profile: [[-70, 0], [-67, 9], [-58, 13.5], [-49, 9], [-46, 7], [-43, 15], [-39, 15], [-35, 9.5], [-24, 10], [-14, 20], [-2, 33], [10, 36], [44, 34], [52, 35], [58, 32], [60, 0]],
  },
  jar: {
    class: 'thick', weight: 7, toughness: 900, scale: 0.85,
    profile: [[-98, 41], [-95, 46], [-86, 46], [-82, 40], [-74, 40], [-66, 48], [-54, 65], [-40, 72], [-26, 74], [66, 74], [82, 71], [92, 62], [96, 0]],
  },
  demijohn: {
    class: 'thick', weight: 7, toughness: 900, scale: 0.88,
    profile: [[-96, 15], [-93, 20], [-84, 20], [-80, 14.5], [-64, 15.5], [-54, 27], [-38, 54], [-18, 70], [6, 75], [36, 73], [62, 62], [80, 45], [88, 32], [91, 0]],
  },
  brick: {
    class: 'thick', weight: 6, toughness: 900, scale: 0.92,
    profile: [[-47, 0], [-46, 54], [-42, 60], [-36, 62], [36, 62], [42, 60], [46, 54], [47, 0]],
  },
  belly: { class: 'thick', weight: 40, toughness: 420, scale: 1.9, profile: BELLY, part: true, into: ['crown', 'brow', 'hip', 'keel', 'cheek'] },
  crown: chunk([[4, 2], [46, -60], [22, -88], [20, -92], [-20, -92], [-22, -88], [-46, -60]]),
  brow: chunk([[4, 2], [46, -60], [64, -40], [74, -10], [74, 12]]),
  hip: chunk([[4, 2], [74, 12], [73, 20], [60, 45], [38, 62], [14, 71]]),
  keel: chunk([[4, 2], [14, 71], [0, 72], [-38, 62], [-60, 45], [-72, 24]]),
  cheek: chunk([[4, 2], [-72, 24], [-74, -10], [-64, -40], [-46, -60]]),
  neck: { class: 'thin', weight: 0.8, toughness: 340, scale: 1, part: true, profile: [[-56, 0], [-52, 11], [-42, 15], [-30, 13], [40, 14], [50, 18], [56, 24]] },
  beak: { class: 'thin', weight: 0.8, toughness: 340, scale: 1, part: true, profile: [[-102, 0], [-98, 9], [-88, 14], [-40, 12], [60, 8], [98, 6], [102, 7]] },
  arm: { class: 'thin', weight: 0.5, toughness: 340, scale: 1, part: true, profile: [[-72, 0], [-70, 6], [-64, 9], [-58, 6], [62, 6], [68, 9], [72, 7]] },
  ring: { class: 'thin', weight: 0.4, toughness: 340, scale: 1, part: true, runsOn: true, profile: [[-11, 0], [-10, 14], [-6, 27], [0, 31], [6, 27], [10, 14], [11, 0]] },
} satisfies Record<string, GlassKind>;

export type KindName = keyof typeof kinds;
type Kind = Omit<GlassKind, 'into'> & { into?: readonly KindName[] };
export const GLASS: Record<KindName, Kind> = kinds as Record<KindName, Kind>;
export const KIND_NAMES = Object.keys(kinds) as KindName[];
/** A knot is a point where ropes meet. Much lighter than this, and a jar under it stretches its ropes. */
export const KNOT_WEIGHT = 2;
/** What can hang by itself. */
export const WHOLE = KIND_NAMES.filter(k => !GLASS[k].part);
export const SMALL = WHOLE.filter(k => GLASS[k].class !== 'thick');
export const THICK = WHOLE.filter(k => GLASS[k].class === 'thick');
/** How far above its lip the rope is tied. */
export const TIE_ABOVE: Record<GlassClass, number> = { thin: 24, middle: 24, thick: 40 };
