import { expect, test } from 'vitest';
import { PANES } from '../src/data/panes.ts';
import { NEW_GAME, type Saved } from '../src/rules/paying/saved.ts';
import { pick, roll, type Dice } from '../src/rules/random.ts';
import { costOf, setPane, turnPane } from '../src/rules/unlocking/panes.ts';
import { touches } from '../src/rules/unlocking/places.ts';

const named = (name: string) => PANES.find(p => p.name === name)!;

test('however panes are bought, each is paid for once, from glass there was, and touches one set before it', () => {
  let bought = 0;
  for (let seed = 0; seed < 200; seed++) {
    const dice: Dice = { state: seed };
    let kept: Saved = NEW_GAME, earned = 0;
    for (let k = 0; k < 80; k++) {
      const more = Math.floor(roll(dice) * 90);
      earned += more;
      kept = turnPane(setPane({ ...kept, melted: kept.melted + more }, pick(dice, PANES)), pick(dice, PANES));
      expect(kept.melted).toBeGreaterThanOrEqual(0);
    }
    const set = kept.panes.map(named);
    bought += set.length;
    expect(new Set(kept.panes).size).toBe(set.length);
    expect(kept.melted + set.reduce((all, p, i) => all + costOf(i, p), 0)).toBe(earned);
    set.forEach((p, i) => expect(!p.waits && (i === 0 ? p.ring === 0 : set.slice(0, i).some(q => touches(p, q)))).toBe(true));
    expect(kept.off.every(name => kept.panes.includes(name) && (named(name).trap || named(name).worn))).toBe(true);
    const fires = set.filter(p => p.worn === 'fire');
    expect(fires.filter(p => !kept.off.includes(p.name)).length).toBe(Math.min(1, fires.length));
  }
  expect(bought).toBeGreaterThan(400);
});
