import { GLASS, type GlassClass } from '../../data/glass.ts';
import type { Kit } from '../../data/kit.ts';
import { PLAY } from '../../data/room.ts';
import { ROOM } from '../../data/rooms.ts';
import { SHAPES } from '../moving/shape.ts';
import { kindsFor } from './newcomers.ts';
import type { SetName, Slot } from './set-piece.ts';
import { SET_PIECES } from './sets.ts';

const CLASSES: Record<Slot['takes'], readonly GlassClass[]> = { thick: ['thick'], thin: ['thin'], small: ['thin', 'middle'], any: ['thin', 'middle', 'thick'] };

/** About how wide a set piece is, with the middling one of the kinds of glass that this kit has for each place. */
function widthOf(name: SetName, kit: Kit): number {
  const { slots, lay, without = [] } = SET_PIECES[name], kinds = kindsFor(kit);
  const middling = slots.map(([takes, mayHangLow]): Slot => {
    const may = kinds.filter(k => CLASSES[takes].includes(GLASS[k].class) && !without.includes(k)).sort((a, b) => SHAPES[a].halfWidth - SHAPES[b].halfWidth);
    return { takes, mayHangLow, without, low: false, kind: may[may.length >> 1] ?? 'bulb' };
  });
  return lay({ state: 1 }, middling).width;
}

/** Says of set pieces whether the room is wide enough for all of them side by side. Those that fit only with the narrowest glass take hundreds of tries to hang. */
export function roomFor(kit: Kit): (sets: readonly SetName[]) => boolean {
  const widths = new Map<SetName, number>();
  const of = (s: SetName) => { const width = widths.get(s) ?? widthOf(s, kit); widths.set(s, width); return width; };
  return sets => sets.reduce((sum: number, s) => sum + of(s) + ROOM.apart, ROOM.apart) <= PLAY.width;
}
