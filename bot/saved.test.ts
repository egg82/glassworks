import { expect, test } from 'vitest';
import { NEW_GAME, readSaved } from '../src/rules/paying/saved.ts';

// Saves as they were really written. Add one when the format changes, and never edit one.
const OLD = [
  { text: '{"floor":57.2,"melted":110,"panes":["Pegs","Steady arm"]}', reads: { floor: 57.2, melted: 110, panes: ['Pegs', 'Steady arm'], off: [], swings: false, swept: false } },
  { text: '{"floor":0,"melted":3,"panes":["Pegs"],"off":["Pegs"]}', reads: { floor: 0, melted: 3, panes: ['Pegs'], off: ['Pegs'], swings: false, swept: false } },
  { text: '{"floor":12,"melted":40,"panes":["Pegs","Steady arm"],"off":[],"swings":true}', reads: { floor: 12, melted: 40, panes: ['Pegs', 'Steady arm'], off: [], swings: true, swept: false } },
  { text: '{"floor":12,"melted":40,"panes":[],"off":[],"swept":true}', reads: { floor: 12, melted: 40, panes: [], off: [], swings: false, swept: true } },
  { text: '{"floor":12,"melted":40,"panes":["Pegs"],"off":[],"swings":false,"swept":true,"runs":[[null,31.4],[6.2,18]],"setAfter":{"Pegs":1}}', reads: { floor: 12, melted: 40, panes: ['Pegs'], off: [], swings: false, swept: true, runs: [[null, 31.4], [6.2, 18]], setAfter: { Pegs: 1 } } },
  { text: '{"floor":0,"melted":51,"panes":["Pegs"],"off":[],"swings":false,"swept":true,"told":["burn","window"],"runs":[[null,24]],"setAfter":{"Pegs":1}}', reads: { floor: 0, melted: 51, panes: ['Pegs'], off: [], swings: false, swept: true, told: ['burn', 'window'], runs: [[null, 24]], setAfter: { Pegs: 1 } } },
];

test('every save there has been still loads, and a broken one never does', () => {
  for (const { text, reads } of OLD) expect(readSaved(text)).toEqual({ parts: {}, spent: 0, told: [], runs: [], setAfter: {}, ...reads });
  expect(readSaved('{}')).toEqual(NEW_GAME);
  for (const times of ['"runs":[[1]]', '"runs":[[null,null]],"setAfter":{"Pegs":1}', '"runs":[[null,9]],"setAfter":{"Pegs":"1"}', '"runs":null', '"setAfter":[]']) expect(readSaved(`{"melted":40,"panes":["Pegs"],${times}}`)).toEqual({ ...NEW_GAME, melted: 40, panes: ['Pegs'] });
  for (const text of ['', 'null', '[]', '{"floor":', '{"floor":null}', '{"floor":-1}', '{"melted":"9"}', '{"panes":[1]}', '{"panes":"Pegs"}', '{"off":[1]}', '{"swings":1}', '{"swept":1}', '{"told":"burn"}', '{"spent":-1}', '{"parts":[]}']) expect(() => readSaved(text)).toThrow();
});
