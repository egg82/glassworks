import { CLEAR_GLASS, LAMP_ROSE, SODA_GREEN } from './colours.ts';
import type { Rgb } from './light.ts';

export type GlassClass = 'thin' | 'middle' | 'thick';

/** What is in a piece, only for looks: its colour, and the height on the profile that it is filled up to. What is spilt of one liquid runs together. */
export interface Liquid {
  colour: Rgb;
  upTo: number;
  /** The height it goes down to, if that isn't the foot of the piece. */
  downTo?: number;
  /** In the glass it is big slow lumps, lit from below, that rise and sink among something darker. */
  lumps?: { among: Rgb };
  /** How much of what is behind it shows through it where it was spilt, from 0 to 1. */
  clear?: number;
  /** Snow of this colour lies at the bottom of it and sinks slowly through it. */
  snow?: Rgb;
}

export interface GlassKind {
  class: GlassClass;
  /** How many panes must be set before it turns up in a room. */
  after?: number;
  /** A room has one of it at most. */
  alone?: true;
  weight: number;
  /** What it pays when it breaks, if that isn't what its class pays. */
  worth?: number;
  /** The change of speed that shatters it, in units per second. */
  toughness: number;
  /** How many blows it stands, each cracking it further, before the next one finishes it. It then goes by that number and not by its toughness. */
  stands?: number;
  /** It isn't glass: nothing cracks or breaks it, no tool aims at it, no run waits for it, and it never goes to the heap. It still falls, rolls and is shoved. */
  notGlass?: true;
  /** How fast the hammer sends it off along the floor, and how fast up, if it isn't thrown as its class is. */
  driven?: { along: number; up: number };
  scale: number;
  /** Outline from lip to foot, as [height, radius]. Glassware is this profile spun round its axis. */
  profile: readonly (readonly [number, number])[];
  /** Fire that is aimed at it lights the oil in it. The rooms are dealt these by themselves. */
  oil?: true;
  liquid?: Liquid;
  /** The only colour it comes in, by number. */
  own?: number;
  /** So heavy that it goes through all glass it falls on, and breaks it. */
  smashes?: true;
  /** It is crystal: breaking, it rings, and that breaks all other such glass. */
  rings?: true;
  /** The rooms are never dealt it: it is hung in the place of another kind. */
  placed?: true;
  /** It is china: white with paint on it, whatever colour its glass is dealt. */
  painted?: true;
  /** It has a cork in it, and goes off where other glass would crack. */
  corked?: true;
  /** It has a handle at its side. Only for looks. */
  handle?: true;
  /** A ball meets things as a ball, whatever its profile. */
  ball?: number;
  /** It hangs on its side, with a rope round it near each end. */
  lies?: true;
  /** Only ever part of something bigger. */
  part?: true;
  /** A chunk cut from a bigger piece: its corners, on that piece's profile. */
  cut?: readonly (readonly [number, number])[];
  /** The parts it leaves when it breaks. */
  into?: readonly string[];
  /** What stands whole inside it, in a colour of its own, and how far below its middle. When it breaks, that is let out as it was. */
  holds?: { kind: string; at: number };
  /** What the first crack does to it: this part comes off, thrown at a speed between these two, and `aside` as well to its left or right, and the rest carries on as another kind. */
  sheds?: { off: string; leaves: string; push: readonly [number, number]; aside?: readonly [number, number] };
  /**
   * Glass drawn out of its side, held by a glass joint: where its middle is, its turn, and where it is joined. The first crack takes it off.
   * With a `tie` the piece hangs by its arm, from this height straight above its own middle, and the arm keeps the rope.
   * Where the arm has a tie as well, the rope is on the last of them.
   */
  arm?: { kind: string; at: readonly [number, number]; turn: number; joint: readonly [number, number]; tie?: number };
  /** It is a flat sheet in an iron frame: how wide and high the glass is, how big the cells of its mesh are, and how wide the iron round it. It breaks where it is hit, and the rest hangs on. */
  flat?: { width: number; height: number; spacing: number; frame: number };
  /** It is the big one in a room, and this far to its left and right belongs to it. */
  big?: { left: number; right: number };
  /** Snapped off something longer: the stretch of its profile that is left, from lip to foot. */
  keeps?: readonly [number, number];
  /** One of the like parts that a piece snaps into. Each counts towards it, and the piece pays when the last of them breaks. */
  alike?: true;
  /** When it goes, whatever is joined to it and runs on as well goes next. Nothing takes its arm off before that. */
  runsOn?: true;
  /** While it is joined to other glass, a blow that would crack or break it snaps the nearest joint instead of breaking it, unless it is one that `BREAKS_JOINED`. Nothing else snaps one. */
  snaps?: true;
  /** Flat, with six arms, and drawn that way. The profile is only what it breaks and meets things as. */
  sixArms?: true;
  /** It goes off when it breaks, and what would crack other glass breaks it. */
  goesOff?: true;
}

const BELLY = [[-92, 20], [-86, 24], [-80, 22], [-72, 28], [-60, 46], [-40, 64], [-10, 74], [20, 73], [45, 60], [62, 38], [70, 18], [72, 0]] as const;
const BOTTLE = [[-60, 12], [-58, 14.5], [-52, 14.5], [-49, 10.5], [-36, 10.5], [-29, 14], [-20, 27], [-10, 32], [0, 33], [44, 33], [54, 31.5], [59, 27], [61, 0]] as const;
const DECANTER = [[-70, 0], [-67, 9], [-58, 13.5], [-49, 9], [-46, 7], [-43, 15], [-39, 15], [-35, 9.5], [-24, 10], [-14, 20], [-2, 33], [10, 36], [44, 34], [52, 35], [58, 32], [60, 0]] as const;
const BRICK = [[-47, 0], [-46, 54], [-42, 60], [-36, 62], [36, 62], [42, 60], [46, 54], [47, 0]] as const;
const CHIMNEY = [[-76, 14], [-73, 16], [-66, 13.5], [-36, 13], [-12, 16], [6, 28], [22, 34], [36, 31], [52, 21], [62, 19], [70, 22], [74, 22]] as const;
const HOURGLASS = [[-68, 0], [-67, 27], [-60, 29], [-56, 22], [-49, 26], [-35, 33], [-21, 27], [-8, 9], [0, 5], [8, 9], [21, 27], [35, 33], [49, 26], [56, 22], [60, 29], [67, 27], [68, 0]] as const;
const LANTERN = [[-46, 25], [-43, 28], [-38, 25], [-26, 18], [-14, 22], [2, 38], [20, 46], [38, 43], [52, 33], [56, 31], [60, 32], [62, 0]] as const;
const LAMP = [[-86, 10], [-84, 12], [-80, 10.5], [-46, 11], [-34, 17], [-24, 18], [-15, 12], [-13, 20], [-8, 20], [-6, 14], [0, 30], [10, 40], [22, 40], [32, 28], [38, 13], [46, 13], [54, 30], [60, 36], [66, 36], [68, 0]] as const;
/** A handle is a hoop of three rods. */
const rod = (long: number, weight: number) => ({ class: 'thin', weight, toughness: 340, scale: 1, part: true, profile: [[-long, 0], [1 - long, 4], [4 - long, 5.5], [long - 4, 5.5], [long - 1, 4], [long, 0]] }) as const;
/** A coil is rings, each the arm of the one under it. The lowest is the piece, and the rope is on the highest. */
const coil = { class: 'middle', weight: 0.24, toughness: 550, scale: 1, runsOn: true, profile: [[-13, 12], [-10, 18], [-6, 27], [0, 31], [6, 27], [10, 18], [13, 12]] } as const;
const nextUp = (kind: string, rings: number) => ({ kind, at: [0, -24], turn: 0, joint: [0, -12], tie: -24 * rings - 11 }) as const;
/** A long tube is four lengths of one profile, each the arm of the one before. It hangs level, so each lies on its side, foot to the left. */
const TUBE = [[-100, 8], [-98.6, 9.8], [-96, 9.8], [-93.4, 8.6], [93.4, 8.6], [96, 9.8], [98.6, 9.8], [100, 8]] as const;
const length = (keeps: GlassKind['keeps']) => ({ class: 'middle', weight: 0.4, worth: 12, toughness: 400, scale: 1.52, profile: TUBE, part: true, alike: true, snaps: true, keeps }) as const;
const nextAlong = (kind: string) => ({ kind, at: [76, 0], turn: Math.PI / 2, joint: [38, 0] }) as const;
const half = (keeps: GlassKind['keeps']) => ({ class: 'thick', weight: 3, toughness: 900, scale: 0.92, profile: BRICK, part: true, keeps }) as const;
const bulbOf = (keeps: GlassKind['keeps']) => ({ class: 'middle', weight: 0.6, toughness: 480, scale: 1, profile: HOURGLASS, part: true, alike: true, keeps }) as const;
const chunk = (cut: GlassKind['cut']) => ({ class: 'thick', weight: 8, toughness: 900, scale: 1.9, profile: BELLY, part: true, cut }) as const;

const bottle = { class: 'middle', weight: 1.2, toughness: 550, scale: 1, profile: BOTTLE, sheds: { off: 'bottleNeck', leaves: 'bottleBody', push: [160, 300] } } as const;
const bottleBody = { class: 'middle', weight: 1, toughness: 550, scale: 1, profile: BOTTLE, part: true, keeps: [-31, 61] } as const;
/** A ribbed bottle with a waist, from its lip down. Its cap sits on that. */
const SODA = [[-66, 9], [-64, 10.5], [-60, 10.5], [-57, 8.5], [-46, 9], [-32, 13], [-14, 22], [2, 25], [20, 19], [38, 24], [54, 25], [64, 22], [70, 23.5], [72, 21], [73, 0]] as const;
const soda = { class: 'thin', weight: 0.8, toughness: 340, scale: 1, profile: SODA } as const;
const notGlass = { class: 'thin', toughness: 340, notGlass: true, scale: 1, part: true } as const;
const MILK: Liquid = { colour: [0.86, 0.84, 0.78], upTo: -27 };
/** A cap, a body that widens downwards, and a foot with a waist. Both ends are metal. */
const LAVA = [[-88, 0], [-87, 9], [-84, 10.5], [-66, 15], [-64, 14.5], [-40, 19], [-10, 25.5], [8, 29], [18, 30], [24, 28.5], [26, 29], [44, 20], [54, 17], [62, 19], [82, 32], [85, 32.5], [86, 0]] as const;
const WAX: Liquid = { colour: [1, 0.34, 0.04], upTo: -64, downTo: 25, lumps: { among: [0.07, 0.002, 0.012] } };
const lava = { class: 'middle', toughness: 550, scale: 1, profile: LAVA, own: LAMP_ROSE, liquid: WAX } as const;
/** A ball on a turned foot. */
const GLOBE = [[-68, 0], [-67, 10.3], [-63, 22.7], [-56, 33.9], [-46, 43.5], [-34, 50.2], [-21, 53.5], [-7, 53.5], [6, 50.2], [18, 43.5], [27, 35.1], [28, 36], [31, 40], [37, 42], [44, 39], [50, 40], [60, 48], [65, 49], [66, 0]] as const;
const WATER: Liquid = { colour: [0.1, 0.17, 0.24], upTo: -60, downTo: 27, clear: 0.5, snow: [0.9, 0.94, 1] };
const globe = { class: 'middle', toughness: 550, scale: 1.15, profile: GLOBE, own: CLEAR_GLASS, liquid: WATER } as const;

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
  bottle,
  milk: { ...bottle, placed: true, liquid: MILK, sheds: { ...bottle.sheds, leaves: 'milkBody' } },
  decanter: {
    class: 'middle', weight: 1.2, toughness: 550, scale: 1, profile: DECANTER,
    sheds: { off: 'stopper', leaves: 'decanterBody', push: [380, 560] },
  },
  chimney: {
    class: 'middle', weight: 1.2, toughness: 550, scale: 1, profile: CHIMNEY,
    sheds: { off: 'chimneyRing', leaves: 'chimneyBody', push: [160, 300] },
  },
  retort: {
    class: 'middle', weight: 1.2, toughness: 550, scale: 1,
    profile: [[-52, 0], [-50, 8], [-44, 11], [-36, 13], [-28, 24], [-12, 38], [6, 43], [24, 40], [38, 28], [46, 14], [49, 0]],
    arm: { kind: 'spout', at: [59, 30], turn: -0.95, joint: [40, 14] },
  },
  vials: {
    class: 'thin', weight: 0.8, toughness: 340, scale: 1,
    profile: [[-82, 7], [-79, 9], [-74, 6], [-68, 14], [-36, 15], [-30, 5], [-25, 5], [-19, 14], [13, 15], [19, 5], [24, 5], [30, 14], [62, 15], [68, 10], [70, 0]],
  },
  sodaBottle: {
    ...soda, after: 2, alone: true, own: SODA_GREEN, profile: [[-76, 0], [-75.5, 9], [-73, 12.5], [-67, 14], [-66.2, 14], ...SODA.slice(1)],
    sheds: { off: 'sodaCap', leaves: 'sodaOpen', push: [320, 460], aside: [260, 460] },
  },
  lavaLamp: { ...lava, after: 5, alone: true, weight: 1.3, sheds: { off: 'lavaFoot', leaves: 'lavaBody', push: [160, 300] } },
  snowGlobe: { ...globe, after: 8, alone: true, weight: 1.3, holds: { kind: 'tinyHouse', at: -5 }, sheds: { off: 'globeFoot', leaves: 'globeBody', push: [160, 300] } },
  hourglass: {
    class: 'middle', after: 2, weight: 1.2, toughness: 700, scale: 1, profile: HOURGLASS,
    sheds: { off: 'hourglassTop', leaves: 'hourglassFoot', push: [240, 380] },
  },
  oilLamp: {
    class: 'middle', weight: 1.4, toughness: 550, scale: 1, profile: LAMP, oil: true,
    sheds: { off: 'lampChimney', leaves: 'lampFoot', push: [160, 300] },
  },
  lantern: {
    class: 'middle', after: 4, weight: 1.1, toughness: 550, scale: 1, profile: LANTERN,
    arm: { kind: 'lanternGrip', at: [0, -88], turn: Math.PI / 2, joint: [0, -46], tie: -94 },
  },
  nest: {
    class: 'middle', after: 8, weight: 1.3, worth: 9, toughness: 480, scale: 1, alike: true, holds: { kind: 'nestSecond', at: 9.5 },
    profile: [[-78, 14], [-75, 17.5], [-69, 17.5], [-66, 14], [-54, 14.5], [-44, 24], [-28, 42], [-8, 52], [16, 55], [40, 51], [58, 40], [66, 28], [68, 0]],
  },
  coil: { ...coil, after: 5, arm: nextUp('coilFourth', 4) },
  jar: {
    class: 'thick', weight: 7, toughness: 900, scale: 0.85,
    profile: [[-98, 41], [-95, 46], [-86, 46], [-82, 40], [-74, 40], [-66, 48], [-54, 65], [-40, 72], [-26, 74], [66, 74], [82, 71], [92, 62], [96, 0]],
  },
  demijohn: {
    class: 'thick', weight: 7, toughness: 900, scale: 0.88,
    profile: [[-96, 15], [-93, 20], [-84, 20], [-80, 14.5], [-64, 15.5], [-54, 27], [-38, 54], [-18, 70], [6, 75], [36, 73], [62, 62], [80, 45], [88, 32], [91, 0]],
  },
  brick: { class: 'thick', weight: 6, toughness: 900, scale: 0.92, profile: BRICK, into: ['brickTop', 'brickFoot'] },
  paperweight: {
    class: 'thick', after: 3, weight: 9, toughness: 900, stands: 2, driven: { along: 2800, up: 600 }, scale: 1.05,
    profile: [[-38, 0], [-37, 10], [-33, 21], [-25, 31], [-12, 40], [4, 44], [18, 42], [28, 36], [32, 31], [34, 27.5], [35, 0]],
  },
  nestSecond: {
    class: 'middle', weight: 0.7, worth: 9, toughness: 480, scale: 1, part: true, alike: true, holds: { kind: 'nestLast', at: 14.5 },
    profile: [[-51.5, 12], [-49, 15], [-43, 15], [-40.5, 10], [-31, 10.5], [-24, 17], [-15, 30], [0, 36], [24.5, 36], [40.5, 30], [49.5, 20], [51.5, 0]],
  },
  nestLast: {
    class: 'thin', weight: 0.3, worth: 9, toughness: 340, scale: 1, part: true, alike: true,
    profile: [[-34, 9], [-32, 11], [-27, 11], [-25, 7], [-17, 7.5], [-11, 14], [-4, 20], [12, 21], [22, 19], [29, 13], [31, 0]],
  },
  brickTop: half([-47, 0]),
  brickFoot: half([0, 47]),
  hourglassTop: bulbOf([-68, 0]),
  hourglassFoot: bulbOf([0, 68]),
  bottleNeck: { class: 'thin', weight: 0.2, toughness: 200, scale: 1, profile: BOTTLE, part: true, keeps: [-60, -31] },
  bottleBody,
  milkBody: { ...bottleBody, liquid: MILK },
  chimneyRing: { class: 'thin', weight: 0.2, toughness: 200, scale: 1, profile: CHIMNEY, part: true, keeps: [-76, -44] },
  chimneyBody: { class: 'middle', weight: 1, toughness: 550, scale: 1, profile: CHIMNEY, part: true, keeps: [-44, 74] },
  spout: { class: 'thin', weight: 0.2, toughness: 200, scale: 1, part: true, profile: [[-75, 26], [-60, 27], [-42, 24], [-22, 17], [12, 9.5], [70, 5], [75, 6]] },
  sodaOpen: { ...soda, part: true },
  sodaCap: { ...notGlass, weight: 0.1, ball: 14, profile: [[-84, 0], [-83, 5.2], [-80, 9.8], [-75, 13.1], [-70, 14], [-65, 13.1], [-60, 9.8], [-57, 5.2], [-56, 0]], keeps: [-84, -56] },
  lavaBody: { ...lava, weight: 0.9, part: true, keeps: [-88, 26] },
  lavaFoot: { ...notGlass, weight: 0.4, profile: LAVA, keeps: [26, 86] },
  globeBody: { ...globe, weight: 1, part: true, keeps: [-68, 28], holds: { kind: 'tinyHouse', at: 15 } },
  globeFoot: { ...notGlass, scale: 1.15, weight: 0.3, profile: GLOBE, keeps: [28, 66] },
  tinyHouse: { ...notGlass, scale: 1.27, weight: 0.2, profile: [[-28, 0], [-27, 2], [-5, 27], [-4, 20], [17, 20], [18, 26], [23, 28], [24, 0]] },
  lampChimney: { class: 'thin', weight: 0.2, toughness: 200, scale: 1, profile: LAMP, part: true, keeps: [-86, -14] },
  lampFoot: { class: 'middle', weight: 1.2, toughness: 550, scale: 1, profile: LAMP, part: true, keeps: [-14, 68] },
  lanternGrip: { ...rod(25, 0.1), arm: { kind: 'lanternLeft', at: [-28, 43], turn: 0.2, joint: [-20, 0] } },
  lanternLeft: { ...rod(44, 0.1), arm: { kind: 'lanternRight', at: [56, 0], turn: -0.2, joint: [48, -43] } },
  lanternRight: rod(44, 0.1),
  rung: { class: 'middle', weight: 2, toughness: 420, scale: 1, part: true, lies: true, profile: [[-75, 0], [-73, 7], [-68, 10], [-62, 8.5], [62, 8.5], [68, 10], [73, 7], [75, 0]] },
  coilFourth: { ...coil, part: true, arm: nextUp('coilThird', 3) },
  coilThird: { ...coil, part: true, arm: nextUp('coilSecond', 2) },
  coilSecond: { ...coil, part: true, arm: nextUp('coilTop', 1) },
  coilTop: { ...coil, part: true },
  tube: { ...length([50, 100]), arm: nextAlong('tubeSecond') },
  tubeSecond: { ...length([0, 50]), arm: nextAlong('tubeThird') },
  tubeThird: { ...length([-50, 0]), arm: nextAlong('tubeLast') },
  tubeLast: length([-100, -50]),
  stopper: { class: 'thin', weight: 0.2, toughness: 200, scale: 1, profile: DECANTER, part: true, keeps: [-70, -46] },
  decanterBody: { class: 'middle', weight: 1, toughness: 550, scale: 1, profile: DECANTER, part: true, keeps: [-45, 60] },
  belly: { class: 'thick', weight: 40, worth: 40, toughness: 420, scale: 1.9, profile: BELLY, part: true, big: { left: 222, right: 296 }, into: ['crown', 'brow', 'hip', 'keel', 'cheek'] },
  /** Window glass. It is as wide as it can be and still find a place in every room. */
  sheet: { class: 'thick', weight: 70, worth: 40, toughness: 420, scale: 1, part: true, big: { left: 369, right: 369 }, flat: { width: 720, height: 440, spacing: 15, frame: 9 }, profile: [[-229, 369], [229, 369]] },
  crown: chunk([[-4, -8], [26, -14], [46, -60], [22, -88], [20, -92], [-20, -92], [-22, -88], [-46, -60]]),
  brow: chunk([[26, -14], [46, -60], [64, -40], [74, -10], [74, 12]]),
  hip: chunk([[-14, 22], [-4, -8], [26, -14], [74, 12], [73, 20], [60, 45], [38, 62], [14, 71]]),
  keel: chunk([[-14, 22], [14, 71], [0, 72], [-38, 62], [-60, 45], [-72, 24]]),
  cheek: chunk([[-4, -8], [-14, 22], [-72, 24], [-74, -10], [-64, -40], [-46, -60]]),
  neck: { class: 'thin', weight: 0.8, toughness: 340, scale: 1, part: true, profile: [[-56, 0], [-52, 11], [-42, 15], [-30, 13], [40, 14], [50, 18], [56, 24]] },
  beak: { class: 'thin', weight: 0.8, toughness: 340, scale: 1, part: true, profile: [[-102, 0], [-98, 9], [-88, 14], [-40, 12], [60, 8], [98, 6], [102, 7]] },
  arm: { class: 'thin', weight: 0.5, toughness: 340, scale: 1, part: true, profile: [[-72, 0], [-70, 6], [-64, 9], [-58, 6], [62, 6], [68, 9], [72, 7]] },
  ring: { class: 'thin', weight: 0.4, toughness: 340, scale: 1, part: true, runsOn: true, profile: [[-11, 0], [-10, 14], [-6, 27], [0, 31], [6, 27], [10, 14], [11, 0]] },
  // a touch is enough: twice what a slow swing gives it
  flake: { class: 'thin', weight: 0.06, toughness: 55, scale: 1, part: true, goesOff: true, sixArms: true, ball: 23, profile: [[-23, 0], [-21.7, 6.4], [-18, 14], [-11.5, 20], [0, 23], [11.5, 20], [18, 14], [21.7, 6.4], [23, 0]] },
  anvil: { class: 'thick', weight: 60, toughness: 900, notGlass: true, smashes: true, placed: true, scale: 0.86, profile: [[-40, 0], [-39.5, 64], [-36, 66], [-14, 66], [-12, 40], [-4, 30], [8, 27], [16, 31], [22, 46], [26, 49], [39.5, 50], [40, 0]] },
} satisfies Record<string, GlassKind>;

/** The same glass as crystal. It sheds nothing, so that what is left of it is never anything else. */
const crystal = <K extends object>(kind: K) => ({ ...kind, placed: true, own: CLEAR_GLASS, rings: true, sheds: undefined }) as const;
/** Fine china: the least touch breaks it. A plate stands on its edge, its face to the room. */
const china = {
  chinaPlate: { class: 'thin', weight: 1, toughness: 25, scale: 1, part: true, painted: true, own: CLEAR_GLASS, ball: 38, profile: [[-38, 0], [-36, 12.2], [-30, 23.3], [-20, 32.3], [-10, 36.7], [0, 38], [10, 36.7], [20, 32.3], [30, 23.3], [36, 12.2], [38, 0]] },
  chinaCup: { class: 'thin', weight: 0.8, toughness: 25, scale: 1, placed: true, painted: true, handle: true, own: CLEAR_GLASS, profile: [[-24, 31], [-20, 30], [-8, 27], [4, 21], [12, 14], [17, 12], [21, 15], [24, 16]] },
} as const;
/** A wide, shallow glass on a thin stem, full of something golden. It is only ever stacked. */
const stacked = {
  coupe: { class: 'thin', weight: 0.8, toughness: 340, scale: 1, part: true, own: CLEAR_GLASS, liquid: { colour: [0.96, 0.72, 0.3], upTo: -29, clear: 0.6 }, profile: [[-42, 38], [-40, 39.5], [-34, 39], [-24, 34], [-15, 22], [-9, 9], [-5, 4.5], [0, 3.6], [24, 3.8], [32, 6], [37, 17], [40, 22], [42, 23]] },
} as const;
/** What stands in a laboratory's rack. */
const labware = { class: 'thin', weight: 0.8, toughness: 260, scale: 1, part: true, own: CLEAR_GLASS } as const;
const flasks = {
  cone: { ...labware, liquid: { colour: [0.1, 0.5, 0.95], upTo: 8, clear: 0.2 }, profile: [[-56, 15], [-54, 16], [-50, 13], [-46, 11.5], [-26, 11.5], [-18, 15], [44, 43], [49, 44], [52, 40], [53, 0]] },
  smallCone: { ...labware, liquid: { colour: [0.95, 0.3, 0.12], upTo: 4, clear: 0.2 }, profile: [[-40, 13], [-38, 14], [-35, 11], [-31, 9.5], [-18, 9.5], [-12, 13], [30, 34], [34, 35], [37, 31], [38, 0]] },
  roundFlask: { ...labware, liquid: { colour: [0.25, 0.85, 0.25], upTo: 10, clear: 0.2 }, profile: [[-60, 13], [-58, 14], [-54, 11], [-50, 9.5], [-24, 9.5], [-18, 15], [-8, 29], [4, 37.5], [16, 40], [28, 37], [38, 29], [44, 20], [46, 0]] },
} as const;
/** What fizzes, in a bottle with a cork and in one that has lost it. */
const FIZZY: Liquid = { colour: [0.95, 0.42, 0.07], upTo: -34 };
const fizzy = {
  fizz: { ...bottle, placed: true, corked: true, own: CLEAR_GLASS, liquid: FIZZY, sheds: undefined, profile: [[-78, 0], [-77.5, 11], [-74, 13.5], [-68, 13], [-64, 9.5], [-60.2, 9.5], ...BOTTLE] },
  fizzOpen: { ...bottle, part: true, own: CLEAR_GLASS, liquid: { ...FIZZY, upTo: 0 }, sheds: undefined },
} as const;
const all = { ...kinds, crystalBulb: crystal(kinds.bulb), crystalFlask: crystal(kinds.flask), crystalWine: crystal(kinds.wine), crystalFloat: crystal(kinds.float), crystalBottle: crystal(kinds.bottle), ...china, ...fizzy, ...stacked, ...flasks };

export type KindName = keyof typeof all;
type Kind = Omit<GlassKind, 'into' | 'sheds' | 'arm' | 'holds'> & { holds?: { kind: KindName; at: number }; arm?: Omit<NonNullable<GlassKind['arm']>, 'kind'> & { kind: KindName }; into?: readonly KindName[]; sheds?: { off: KindName; leaves: KindName; push: readonly [number, number]; aside?: readonly [number, number] } };
export const GLASS: Record<KindName, Kind> = all as Record<KindName, Kind>;
export const KIND_NAMES = Object.keys(all) as KindName[];
/** A knot is a point where ropes meet. Much lighter than this, and a jar under it stretches its ropes. */
export const KNOT_WEIGHT = 2;
/** What can hang by itself, and a room can be dealt. */
export const WHOLE = KIND_NAMES.filter(k => !GLASS[k].part && !GLASS[k].placed);
export const SMALL = WHOLE.filter(k => GLASS[k].class !== 'thick');
export const THICK = WHOLE.filter(k => GLASS[k].class === 'thick');
/** How far above its lip the rope is tied. */
export const TIE_ABOVE: Record<GlassClass, number> = { thin: 24, middle: 24, thick: 40 };
