import { CHINA } from '../../data/china.ts';
import { DT, GRAVITY } from '../../data/motion.ts';
import { letGo } from '../hanging/ropes.ts';
import type { Glass, Rack, World } from '../world.ts';

/** Where glass stands on a board, in the board's own frame, the seconds until it lets go once the board leans, and how fast it slides along that. */
export interface Stand { board: Rack; x: number; y: number; waits?: number; speed: number }
type Standing = Glass & { standsOn: Stand };

const standing = ({ glass }: World, board: Rack) => glass.filter((g): g is Standing => g.standsOn?.board === board);

/** Once a board leans far enough, what stands on it is to let go in turn, the lowest first. */
function slip({ a }: Rack, all: Standing[]): void {
  if (Math.abs(a) < CHINA.slips || all.some(g => g.standsOn.waits !== undefined)) return;
  all.sort((p, q) => (q.standsOn.x - p.standsOn.x) * Math.sign(a)).forEach((g, i) => { g.standsOn.waits = i * CHINA.apart; });
}

/** Slides what has let go a step further. Returns whether it is past the end. */
function slide({ a, half }: Rack, { standsOn: s }: Standing): boolean {
  if (s.waits === undefined || (s.waits -= DT) > 0) return false;
  s.speed += GRAVITY * (Math.sin(a) - Math.sign(a) * CHINA.grip * Math.cos(a)) * DT;
  s.x += s.speed * DT;
  return Math.abs(s.x) > half;
}

/** Its board has begun to lean, so it is on its way down. */
export const isSlipping = ({ standsOn: s }: Glass): boolean => !!s && Math.abs(s.board.a) > CHINA.leans;

/** Takes everything that stands on a board along with it, and lets go of what has slid off. Glass whose board is gone falls as it is. */
export function carry(world: World): void {
  for (const g of world.glass) if (g.standsOn && !world.racks.includes(g.standsOn.board)) delete g.standsOn;
  let off = false;
  for (const board of world.racks) {
    const all = standing(world, board), c = Math.cos(board.a), s = Math.sin(board.a);
    if (!all.length) continue;
    if (Math.abs(board.a) > CHINA.leans) board.w *= 1 - CHINA.calm * DT;
    slip(board, all);
    for (const g of all) {
      const gone = slide(board, g), { x, y, speed } = g.standsOn, dx = x * c - y * s, dy = x * s + y * c;
      Object.assign(g, { x: board.x + dx, y: board.y + dy, a: board.a, vx: board.vx - board.w * dy + speed * c, vy: board.vy + board.w * dx + speed * s, w: board.w });
      if (gone) delete (g as Glass).standsOn;
      off ||= gone;
    }
  }
  if (off) letGo(world);
}
