import { expect, test } from 'vitest';
import { NEW_GAME, readSaved } from '../src/rules/paying/saved.ts';

// Saves as they were really written. Add one when the format changes, and never edit one.
const OLD = [
  { text: '{"floor":57.2,"melted":110,"panes":["Pegs","Steady arm"]}', reads: { floor: 57.2, melted: 110, panes: ['Pegs', 'Steady arm'] } },
];

test('every save there has been still loads, and a broken one never does', () => {
  for (const { text, reads } of OLD) expect(readSaved(text)).toEqual(reads);
  expect(readSaved('{}')).toEqual(NEW_GAME);
  for (const text of ['', 'null', '[]', '{"floor":', '{"floor":null}', '{"floor":-1}', '{"melted":"9"}', '{"panes":[1]}', '{"panes":"Pegs"}']) expect(() => readSaved(text)).toThrow();
});
