import { expect, test } from 'vitest';
import { COLUMNS, PILE } from '../src/data/pile.ts';
import { PLAY } from '../src/data/room.ts';
import { melt, NEW_GAME } from '../src/rules/paying/saved.ts';
import { beginPush, burnt, dropped, emptySpread, letGo, pushOn, reaches, settle, spreadOver, stays, type Spread } from '../src/rules/paying/sweep.ts';
import { between, roll } from '../src/rules/random.ts';

const { width } = PLAY;
const held = ({ columns, falling }: Spread) => columns.reduce((a, b) => a + b, 0) + falling.reduce((a, f) => a + f.worth, 0);

test('no drag adds glass or loses any, and all the way burns all of it', () => {
  const dice = { state: 50 };
  for (let floors = 0; floors < 300; floors++) {
    const depths = Array.from({ length: COLUMNS }, () => between(dice, 0, 160)), spread = emptySpread();
    let saved = { ...NEW_GAME, floor: Math.floor(between(dice, 1, 3000)), melted: Math.floor(between(dice, 0, 500)) }, all = saved.floor + saved.melted;
    spreadOver(spread, saved.floor, depths);
    const drag = (from: number, stops: number[]) => {
      const push = beginPush(from), before = saved.melted, lay = held(spread);
      for (const to of stops) {
        pushOn(spread, push, reaches(to), depths);
        saved = melt(saved, burnt(spread, push, saved.floor));
        expect(burnt(spread, push, saved.floor)).toBe(0);
        expect(saved.floor + saved.melted).toBe(all);
        expect(saved.floor).toBeGreaterThanOrEqual(0);
      }
      letGo(spread, push);
      expect(held(spread)).toBeCloseTo(lay - push.worth * (1 - stays(push)), 6);
      for (let i = Math.ceil(push.from / PILE.column); i < push.next; i++) depths[i] = 0;
      return saved.melted - before;
    };
    for (let drags = 0; drags < 5; drags++) {
      if (roll(dice) < 0.3) {
        const worth = Math.floor(between(dice, 1, 40));
        saved = { ...saved, floor: saved.floor + worth };
        all += worth;
        dropped(spread, between(dice, 0, width), worth);
      }
      drag(between(dice, 0, width), Array.from({ length: 6 }, () => between(dice, 0, width)));
      settle(spread, between(dice, 0, 1));
    }
    settle(spread, 9);
    const left = saved.floor;
    expect(drag(width * 0.05, [width * 0.3, width * 0.95])).toBe(left);
    expect(saved.floor).toBe(0);
    expect(Math.max(...spread.columns)).toBe(0);
  }
});
