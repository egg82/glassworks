import { expect, test } from 'vitest';
import { PANES } from '../src/data/panes.ts';
import { NEW_GAME, type Saved } from '../src/rules/paying/saved.ts';
import { pick, roll, type Dice } from '../src/rules/random.ts';
import { setPane, turnPane } from '../src/rules/unlocking/panes.ts';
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
      const pane = pick(dice, PANES), had = { ...kept, melted: kept.melted + more }, paid = setPane(had, pane);
      // what is paid for works at once, even if it was taken down
      if (paid !== had) expect(paid.off).not.toContain(pane.name);
      kept = turnPane(paid, pick(dice, PANES));
      expect(kept.melted).toBeGreaterThanOrEqual(0);
    }
    const set = kept.panes.map(named);
    bought += set.length;
    expect(new Set(kept.panes).size).toBe(set.length);
    expect(kept.melted + kept.spent).toBe(earned);
    set.forEach((p, i) => expect(!p.waits && (i === 0 ? p.ring === 0 : set.slice(0, i).some(q => touches(p, q)))).toBe(true));
    expect(kept.off.every(name => kept.panes.includes(name) && (named(name).trap || named(name).worn))).toBe(true);
    const fires = set.filter(p => p.worn === 'fire');
    expect(fires.filter(p => !kept.off.includes(p.name)).length).toBe(Math.min(1, fires.length));
  }
  expect(bought).toBeGreaterThan(400);
});
