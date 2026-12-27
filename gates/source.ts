import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseSync } from 'vite';

export const ROOT = resolve(import.meta.dirname, '..');

export interface Source { path: string; text: string }

/** Every TypeScript file the gates hold to account. The toys are throwaway and are not among them. */
export function sources(): Source[] {
  const found: Source[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const at = join(dir, name);
      if (statSync(at).isDirectory()) walk(at);
      else if (name.endsWith('.ts')) found.push({ path: relative(ROOT, at), text: readFileSync(at, 'utf8') });
    }
  };
  for (const dir of ['src', 'bot', 'gates']) walk(join(ROOT, dir));
  return found;
}

export const linesIn = (text: string): number => text.trimEnd().split('\n').length;

interface Node { type: string; start: number; end: number; [key: string]: unknown }
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && typeof (v as Node).type === 'string';

function visit(node: Node, see: (n: Node) => void): void {
  see(node);
  for (const value of Object.values(node)) {
    for (const child of Array.isArray(value) ? value : [value]) if (isNode(child)) visit(child, see);
  }
}

function parse({ path, text }: Source): Node {
  const { program, errors } = parseSync(path, text);
  if (errors.length) throw new Error(`${path}: ${errors[0]!.message}`);
  return program as unknown as Node;
}

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

export function longFunctions(source: Source, most: number): string[] {
  const long: string[] = [];
  visit(parse(source), n => {
    if (!FUNCTIONS.has(n.type)) return;
    const lines = linesIn(source.text.slice(n.start, n.end));
    if (lines > most) long.push(`${source.path}:${linesIn(source.text.slice(0, n.start) + 'x')} is ${lines} lines`);
  });
  return long;
}

interface Import { target: string; typeOnly: boolean }

export function imports(source: Source): Import[] {
  const found: Import[] = [];
  const add = (from: unknown, typeOnly: boolean) => {
    if (!isNode(from) || typeof from.value !== 'string') return;
    const spec = from.value;
    const target = spec.startsWith('.') ? relative(ROOT, resolve(ROOT, dirname(source.path), spec)) : spec;
    found.push({ target, typeOnly });
  };
  visit(parse(source), n => {
    if (n.type === 'ImportDeclaration') add(n.source, n.importKind === 'type');
    else if (n.type === 'ExportNamedDeclaration' || n.type === 'ExportAllDeclaration') add(n.source, n.exportKind === 'type');
    else if (n.type === 'ImportExpression') add(n.source, false);
  });
  return found;
}
