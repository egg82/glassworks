import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { imports, linesIn, longFunctions, ROOT, sources, type Source } from './source.ts';

const FILE_LINES = 300;
const FUNCTION_LINES = 80;

/** What each folder may import, from the table in docs/engineering.md. */
const MAY_IMPORT: Record<string, string[]> = {
  'src/rules/': ['src/rules/', 'src/data/'],
  'src/data/': ['src/data/'],
  'src/draw/': ['src/draw/', 'src/rules/', 'src/data/'],
  'src/sound/': ['src/sound/', 'src/rules/', 'src/data/'],
  'src/app/': ['src/'],
  'bot/': ['bot/', 'src/rules/', 'src/data/', 'node:', 'vitest'],
  'gates/': ['gates/', 'node:', 'vite', 'vitest'],
};

const all = sources();

function crossings(source: Source): string[] {
  const folder = Object.keys(MAY_IMPORT).find(f => source.path.startsWith(f));
  if (!folder) return [`${source.path} is in no known folder`];
  return imports(source)
    .filter(i => !MAY_IMPORT[folder]!.some(ok => i.target.startsWith(ok)))
    .filter(i => !(folder === 'src/data/' && i.typeOnly))
    .map(i => `${source.path} imports ${i.target}`);
}

const missingPaths = (doc: string) =>
  [...doc.matchAll(/`((?:src|bot|gates|docs|toys)\/[\w./-]*)`/g)].map(m => m[1]!).filter(p => !existsSync(join(ROOT, p)));

test('there is something to check', () => expect(all.length).toBeGreaterThan(3));

test(`no file is over ${FILE_LINES} lines`, () =>
  expect(all.filter(s => linesIn(s.text) > FILE_LINES).map(s => s.path)).toEqual([]));

test(`no function is over ${FUNCTION_LINES} lines`, () =>
  expect(all.flatMap(s => longFunctions(s, FUNCTION_LINES))).toEqual([]));

test('nothing imports across a boundary', () => expect(all.flatMap(crossings)).toEqual([]));

test('every path in docs/systems.md exists', () =>
  expect(missingPaths(readFileSync(join(ROOT, 'docs/systems.md'), 'utf8'))).toEqual([]));

test('the gates can fail', () => {
  const body = 'let a = 1;\n'.repeat(FUNCTION_LINES);
  expect(longFunctions({ path: 'src/rules/x.ts', text: `const f = () => {\n${body}};\n` }, FUNCTION_LINES)).toHaveLength(1);
  const reach = "import { a } from '../draw/a.ts';\nexport * from '../app/b.ts';\nimport '../rules/c.ts';\n";
  expect(crossings({ path: 'src/rules/x.ts', text: reach })).toHaveLength(2);
  expect(missingPaths('`docs/none.md` and `docs/systems.md`')).toEqual(['docs/none.md']);
});
