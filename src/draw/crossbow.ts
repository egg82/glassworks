import { CROSSBOW } from '../data/crossbow.ts';
import type { Rgb } from '../data/light.ts';
import { STEPS_PER_SECOND } from '../data/motion.ts';
import { HAMMER_LINE, PLAY } from '../data/room.ts';
import type { Crossbow, Shot } from '../rules/acting/crossbow.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Point, World } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

/** Lighter than the brackets' iron and the racks' wood, as the left wall is the darkest. */
const IRON: Rgb = [0.46, 0.45, 0.46], BOW: Rgb = [0.58, 0.57, 0.58], WOOD: Rgb = [0.84, 0.5, 0.25], DARK: Rgb = [0.38, 0.22, 0.11], CORD: Rgb = [1, 0.9, 0.7];
const SHAFT: Rgb = [0.95, 0.72, 0.42], HEAD: Rgb = [1.1, 1.14, 1.2], FEATHER: Rgb = [0.95, 0.2, 0.12], TRAIL: Rgb = [0.75, 0.72, 0.66];
/** The bolt: how long it is, and its head. */
const LONG = 159, TIP = 30;
/** The bow: where it sits on the stock, how far its ends are out to each side and back from there, and how much further both go as it is drawn. */
const AT = 69, HALF = 132, BACK = 24, BENDS = [20, 33] as const;
/** Where the string is caught, and how far the shot has pushed the stock back at first. */
const NUT = -45, KICK = 22;
/** The shares of the time it loads in between which the string is drawn, and from when the next bolt slides in. */
const DRAWS = [0.16, 0.78] as const, SLIDES = 0.82;
/** Seconds that the string trembles and the stock comes forward again after a shot, and that a stopped bolt is seen for, in the wall and off glass. */
const TREMBLES = 0.3, STAYS = 1.2, DROPS = 0.5;
/** How light it is between runs, against 1 in one: as dark as the bracket it stands on. */
const IN_THE_DARK = 0.3;
/** Seconds of its flight that a bolt is smeared over. */
const SMEAR = 0.045;

type Draws = Pick<Props, 'bar' | 'disc'>;
/** Draws every colour so much darker. */
const shaded = (props: Props, lit: number): Draws => {
  const dark = (c: Rgb): Rgb => [c[0] * lit, c[1] * lit, c[2] * lit];
  return { bar: (x0, y0, x1, y1, r, c, kind, cover) => props.bar(x0, y0, x1, y1, r, dark(c), kind, cover), disc: (x, y, r, c, dished) => props.disc(x, y, r, dark(c), dished) };
};

/** A bolt with its point at a place, `c`, `s` the way it points. */
function bolt(props: Draws, x: number, y: number, c: number, s: number, cover = 1): void {
  const at = (back: number, off = 0): Point => [x - c * back - s * off, y - s * back + c * off];
  props.bar(...at(TIP), ...at(LONG), 6, SHAFT, 'bar', cover);
  for (const side of [-1, 1]) props.bar(...at(LONG - 39, side * 3), ...at(LONG + 4, side * 13), 5.4, FEATHER, 'bar', cover);
  for (let i = 0; i < 4; i++) props.bar(...at(i * 7.5), ...at((i + 1) * 7.5 + 0.5), 2.7 + i * 3.3, HEAD, 'bar', cover);
}

/** From 0 to 1, slow at both ends. */
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** The crossbow on its bracket, `part` of the way to the next step. It takes `loads` seconds to load. It lies on its side, so that its bow is seen from the front of the room. It is as light as the furnace's `door` is open. */
export function drawCrossbow(on: Props, bow: Crossbow, loads: number, part: number, calm: boolean, door = 1): void {
  const props = shaded(on, IN_THE_DARK + (1 - IN_THE_DARK) * door);
  const full = loads * STEPS_PER_SECOND, left = Math.max(0, bow.rests - part), loaded = bow.rests ? 1 - left / full : 1, since = bow.rests ? (full - left) / STEPS_PER_SECOND : Infinity;
  const way = bow.was + (bow.way - bow.was) * part, c = Math.cos(way), s = Math.sin(way), pull = ease((loaded - DRAWS[0]) / (DRAWS[1] - DRAWS[0]));
  const shakes = calm ? 0 : Math.max(0, 1 - since / TREMBLES), kick = KICK * shakes ** 2, { x, y } = CROSSBOW;
  const at = (along: number, off: number): Point => [x + c * (along - kick) - s * off, y + s * (along - kick) + c * off];
  // the post it turns on, and its foot on the bracket
  props.bar(x - 20, HAMMER_LINE - 6, x + 20, HAMMER_LINE - 6, 7, IRON);
  props.bar(x, HAMMER_LINE - 6, x, y, 9, IRON);
  // the stock, with a darker groove for the bolt
  props.bar(...at(-114, 10), ...at(-66, 3), 18, WOOD, 'wood');
  props.bar(...at(-75, 3), ...at(AT + 18, 0), 15, WOOD, 'wood');
  props.bar(...at(NUT, -3), ...at(AT + 18, -3), 5, DARK, 'wood');
  // the bow
  const endAlong = AT - BACK - BENDS[1] * pull, endOff = HALF - BENDS[0] * pull, bent = (k: number): Point => at(AT - (AT - endAlong) * k * k, endOff * k);
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) props.bar(...bent((side * i) / 6), ...bent((side * (i + 1)) / 6), 12 - i * 1.2, BOW);
  props.bar(...at(AT - 7, -22), ...at(AT - 7, 22), 9, COLOUR.brass);
  // the string, which runs on a little past where it rests, and back
  const rest = endAlong + (shakes && 8 * shakes * Math.sin(since * 95)), middle = at(rest + (NUT - rest) * pull, 0);
  for (const side of [-1, 1]) props.bar(...bent(side), ...middle, 3.4, CORD, 'rope');
  if (loaded > SLIDES) {
    const slid = ease((loaded - SLIDES) / (1 - SLIDES)), [px, py] = at(CROSSBOW.point - 51 * (1 - slid), -3);
    bolt(props, px, py, c, s, slid);
  }
  // the nut that holds the string, and the winch that draws it
  props.disc(...at(NUT, 4), 10, COLOUR.brass);
  const turn = 1 + pull * Math.PI * 6, hub = at(-87, 6);
  props.disc(...hub, 16, IRON, 1);
  props.bar(hub[0] - Math.cos(turn) * 31, hub[1] - Math.sin(turn) * 31, hub[0] + Math.cos(turn) * 31, hub[1] + Math.sin(turn) * 31, 4.5, BOW);
  props.disc(x, y, 13, COLOUR.brass, 1);
}

interface Stopped { x: number; y: number; way: number; age: number; inWall: boolean }

/** The crossbow's bolts: in the air, and for a moment after they have stopped, in the right wall or falling off thick glass. Only for looks. */
export class Shots {
  private stopped: Stopped[] = [];
  private calm: () => boolean;
  constructor(calm: () => boolean) { this.calm = calm; }

  hear(events: RuleEvent[]): void {
    for (const e of events) if (e.type === 'stopped') this.stopped.push({ x: e.shot.x, y: e.shot.y, way: e.shot.way, age: 0, inWall: e.on === null });
  }

  advance(dt: number): void {
    for (const s of this.stopped) s.age += dt;
    this.stopped = this.stopped.filter(s => s.age < (s.inWall ? STAYS : DROPS));
  }

  clear(): void { this.stopped = []; }

  draw(props: Props, world: World, part: number): void {
    for (const { x, y, way, age, inWall } of this.stopped) {
      const fades = Math.min(1, ((inWall ? STAYS : DROPS) - age) / 0.3), still = this.calm();
      if (inWall) {
        const a = way + (still ? 0 : 0.1 * Math.exp(-age * 9) * Math.sin(age * 70)), px = Math.min(x, PLAY.width) + 16;
        bolt(props, px, y, Math.cos(a), Math.sin(a), fades);
      } else {
        const t = still ? 0 : age, a = way - t * 9;
        bolt(props, x - t * 190, y - 120 * t + 1050 * t * t, Math.cos(a), Math.sin(a), fades);
      }
    }
    for (const s of world.crossbow?.shots ?? []) flying(props, s, part);
  }
}

/** One in the air, with a pale smear along the line it has come. */
function flying(props: Props, s: Shot, part: number): void {
  const x = s.ox + (s.x - s.ox) * part, y = s.oy + (s.y - s.oy) * part, c = Math.cos(s.way), d = Math.sin(s.way);
  const come = Math.min(CROSSBOW.flies * SMEAR, Math.max(0, Math.hypot(x - CROSSBOW.x, y - CROSSBOW.y) - LONG));
  for (const [back, cover] of [[1, 0.2], [0.7, 0.24], [0.4, 0.3]] as const) props.bar(x - c * (LONG + come * back), y - d * (LONG + come * back), x - c * LONG, y - d * LONG, 6.7 * (1.3 - back * 0.5), TRAIL, 'bar', cover);
  bolt(props, x, y, c, d);
}
