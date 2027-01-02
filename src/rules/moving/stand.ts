import { CHINA } from '../../data/china.ts';
import { FLASKS } from '../../data/flasks.ts';
import { TOWER } from '../../data/tower.ts';
import { DT, GRAVITY } from '../../data/motion.ts';
import { letGo } from '../hanging/ropes.ts';
import type { Glass, Rack, World } from '../world.ts';
import { stopAtEnd } from './shelves.ts';

/** Where glass stands on a board, in the board's own frame, the seconds until it lets go once the board leans, and how fast it slides along that. */
export interface Stand { board: Rack; x: number; y: number; waits?: number; speed: number;
  /** Which row of a tower it is in, from 0 on the tray, and what it stands on there. */ row?: number; on?: Glass[];
  /** Which shelf of a rack it is on, and whether the board at its low end holds it. */ shelf?: number; caught?: boolean }
type Standing = Glass & { standsOn: Stand };

const standing = ({ glass }: World, board: Rack) => glass.filter((g): g is Standing => g.standsOn?.board === board);

/** Once a board leans far enough, what stands on it is to let go in turn, the lowest first. */
function slip({ a, tray, shelves }: Rack, all: Standing[]): void {
  const { slips, apart } = tray ? TOWER : shelves ? FLASKS : CHINA;
  if (Math.abs(a) < slips || all.some(g => g.standsOn.waits !== undefined)) return;
  all.sort((p, q) => (q.standsOn.row ?? 0) - (p.standsOn.row ?? 0) || (q.standsOn.x - p.standsOn.x) * Math.sign(a)).forEach((g, i) => { g.standsOn.waits = i * apart; });
}

/** In a tower, what has lost one of those under it goes soon after. */
function follow(all: Standing[]): void {
  for (const { standsOn: s } of all) if (s.on?.some(u => !all.some(g => g === u))) s.waits = Math.min(s.waits ?? TOWER.follows, TOWER.follows);
}

/** Glass out of a higher row sets off by itself once it goes. */
function topple(g: Glass, { a }: Rack): void {
  const [speed, turn] = TOWER.topples, way = Math.sign(a) * Math.min(1, Math.abs(a) / TOWER.slips);
  g.vx += speed * way;
  g.w += turn * way;
}

/** Whether both stand on the same board, where they never press on each other. */
export const standTogether = (a: Glass, b: Glass): boolean => !!a.standsOn && a.standsOn.board === b.standsOn?.board;

/** Slides what has let go a step further. Returns whether it is past the end. */
function slide({ a, half }: Rack, { standsOn: s }: Standing): boolean {
  if (s.waits === undefined || (s.waits -= DT) > 0) return false;
  if (s.row) return true;
  s.speed += GRAVITY * (Math.sin(a) - Math.sign(a) * CHINA.grip * Math.cos(a)) * DT;
  s.x += s.speed * DT;
  return Math.abs(s.x) > half;
}

/** Its board has begun to lean, so it is on its way down. */
export const isSlipping = ({ standsOn: s }: Glass): boolean => !!s && !s.caught && Math.abs(s.board.a) > CHINA.leans;

/** Takes everything that stands on a board along with it, and lets go of what has slid off. Glass whose board is gone falls as it is. */
export function carry(world: World): void {
  for (const g of world.glass) if (g.standsOn && !world.racks.includes(g.standsOn.board)) delete g.standsOn;
  let off = false;
  for (const board of world.racks) {
    const all = standing(world, board), c = Math.cos(board.a), s = Math.sin(board.a);
    if (!all.length) continue;
    if (Math.abs(board.a) > CHINA.leans) board.w *= 1 - (board.shelves ? FLASKS : CHINA).calm * DT;
    slip(board, all);
    follow(all);
    for (const g of all) {
      if (board.shelves && g.standsOn.waits !== undefined) stopAtEnd(board, g, all);
      const gone = slide(board, g), { x, y, speed } = g.standsOn, dx = x * c - y * s, dy = x * s + y * c;
      Object.assign(g, { x: board.x + dx, y: board.y + dy, a: board.a, vx: board.vx - board.w * dy + speed * c, vy: board.vy + board.w * dx + speed * s, w: board.w });
      if (gone && g.standsOn.row) topple(g, board);
      if (gone) delete (g as Glass).standsOn;
      off ||= gone;
    }
  }
  if (off) letGo(world);
}
