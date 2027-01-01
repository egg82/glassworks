import { expect, test } from 'vitest';
import { NEW_GAME, readSaved } from '../src/rules/paying/saved.ts';

// Saves as they were really written. Add one when the format changes, and never edit one. Those from before panes came in parts are not read.
const OLD = [
  { text: '{"melted":146,"panes":["Pegs","Spikes"],"parts":{"Pegs":3,"Spikes":1},"spent":500,"off":[],"swings":false,"told":["burn","swing","window","choose"],"runs":[[null,9],[null,12.5]],"setAfter":{}}', reads: { melted: 146, panes: ['Pegs', 'Spikes'], parts: { Pegs: 3, Spikes: 1 }, spent: 500, off: [], swings: false, told: ['burn', 'swing', 'window', 'choose'], runs: [[null, 9], [null, 12.5]] } },
];

test('every save there has been still loads, and a broken one never does', () => {
  for (const { text, reads } of OLD) expect(readSaved(text)).toEqual({ setAfter: {}, ...reads });
  expect(readSaved('{}')).toEqual(NEW_GAME);
  for (const times of ['"runs":[[1]]', '"runs":[[null,null]],"setAfter":{"Pegs":1}', '"runs":[[null,9]],"setAfter":{"Pegs":"1"}', '"runs":null', '"setAfter":[]']) expect(readSaved(`{"melted":40,"panes":["Pegs"],"parts":{"Pegs":1},${times}}`)).toEqual({ ...NEW_GAME, melted: 40, panes: ['Pegs'], parts: { Pegs: 1 } });
  for (const text of ['', 'null', '[]', '{"melted":', '{"melted":null}', '{"melted":-1}', '{"panes":["Pegs"]}', '{"panes":["Pegs"],"parts":{"Pegs":0}}', '{"melted":"9"}', '{"panes":[1]}', '{"panes":"Pegs"}', '{"off":[1]}', '{"swings":1}', '{"told":"burn"}', '{"spent":-1}', '{"parts":[]}']) expect(() => readSaved(text)).toThrow();
});
