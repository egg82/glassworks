// What each part of a pane costs, from bot runs, and how three ways of buying compare: node bot/prices.ts [write] [processes]
import { writeFileSync } from 'node:fs';
import { isMainThread, parentPort } from 'node:worker_threads';
import type { Kit } from '../src/data/kit.ts';
import { PANES, PART_RUNS, type Pane } from '../src/data/panes.ts';
import { STEPS } from '../src/data/prices.ts';
import { WORTH } from '../src/data/worth.ts';
import { firstRoom } from '../src/rules/hanging/first-room.ts';
import { puzzleRoom } from '../src/rules/hanging/puzzle-room.ts';
import { clockOf } from '../src/rules/run.ts';
import { costOf, kitOf } from '../src/rules/unlocking/panes.ts';
import { CLUMSY, misser, QUICK, withBalls, withHammer } from './players.ts';
import { shareOut } from './pool.ts';
import { playOut } from './whole-run.ts';

/** Always the same rooms, so the same rules always give the same prices. */
const ROOMS = 40;
/** The first part costs what this many small pieces are worth, so anybody who hits a rope or two can have it. */
const FIRST_COSTS = 2;
const EACH = 3, ALL = PANES.length * EACH;

/** The two panes that fill the rooms, part by part in turn. */
const FILL = PANES.filter(p => p.parts.some(q => q.hangsMore || q.changes?.pieces));
const REST = PANES.filter(p => !FILL.includes(p));
/** Begins each of these panes, then fills the second part of each, then the third. */
const evenly = (panes: readonly Pane[]) => Array.from({ length: EACH }, () => panes).flat();
/** The orders of buying that prices are the mean of. The middle one is always first. */
const WAYS: Record<string, readonly Pane[]> = { first: [...evenly(FILL), ...evenly(REST)], even: evenly(PANES), last: [FILL[0]!, ...evenly(REST), ...evenly(FILL).slice(1)] };

const countIn = (bought: readonly Pane[], pane: Pane) => bought.filter(p => p === pane).length;
const kitAfter = (bought: readonly Pane[]): Kit => { const begun = PANES.filter(p => bought.includes(p)); return kitOf(begun, begun.length, p => countIn(bought, p)); };

interface Paid { earned: number; seconds: number }
interface Job { kit: Kit; seed: number }

function earns({ kit, seed }: Job): Paid {
  const world = (kit.panes ? puzzleRoom : firstRoom)(seed, kit);
  playOut(world, withHammer(withBalls(misser(seed, { shots: 0, heldUp: 0, waited: 0 }, QUICK), seed, QUICK), seed, CLUMSY));
  return { earned: world.run.earned, seconds: clockOf(world) };
}

const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;

/** After which run each part is bought in this order, by somebody who always saves for the next one. `earned` is what a run pays with so many parts. */
function pace(order: readonly Pane[], steps: readonly number[], earned: (parts: number) => number): number[] {
  let run = 1, held = earned(0), spent = 0;
  return order.map((pane, i) => {
    const price = costOf(spent, countIn(order.slice(0, i), pane), pane, steps);
    for (; held < price; run++) held += earned(i);
    held -= price;
    spent += price;
    return run;
  });
}

async function work(write: boolean, processes: number): Promise<void> {
  const found = new Map<string, Paid[]>(), key = (kit: Kit) => JSON.stringify(kit);
  const kits = [...new Map(Object.values(WAYS).flatMap(order => Array.from({ length: ALL + 1 }, (_, n) => kitAfter(order.slice(0, n)))).map(k => [key(k), k])).values()];
  await shareOut<Job, Paid>(import.meta.url, kits.flatMap(kit => Array.from({ length: ROOMS }, (_, i) => ({ kit, seed: i + 1 }))), processes, ({ kit }, got) => { found.set(key(kit), [...(found.get(key(kit)) ?? []), got]); });
  const runs = (way: string, parts: number) => found.get(key(kitAfter(WAYS[way]!.slice(0, parts))))!, earned = (way: string, parts: number) => mean(runs(way, parts).map(r => r.earned));
  // one whole pane is three parts, and the very first part has a step of its own
  const steps = Array.from({ length: PANES.length + 1 }, (_, i) => (i ? Math.round(EACH * PART_RUNS * mean(Object.keys(WAYS).map(way => earned(way, Math.min(ALL, 1 + EACH * (i - 1)))))) : FIRST_COSTS * WORTH.thin));
  console.log(`steps=${steps.join(' ')} were=${STEPS.join(' ')}`);
  for (const [way, order] of Object.entries(WAYS)) {
    const after = pace(order, steps, parts => earned(way, parts));
    console.log(`way=${way} earns_by_parts=${Array.from({ length: ALL + 1 }, (_, n) => earned(way, n).toFixed(1)).join(' ')}`);
    for (const n of [0, 1, 2, 5, 10, 15, 20, 30, ALL]) console.log(`way=${way} parts=${n} at_run=${n ? after[n - 1] : 0} earns=${earned(way, n).toFixed(0)} seconds=${mean(runs(way, n).map(r => r.seconds)).toFixed(1)}`);
  }
  if (!write) return;
  const file = new URL('../src/data/prices.ts', import.meta.url), head = "/** What a whole pane costs once the panes before it are paid for, in glass, before its own share. The first number is the very first part alone. `node bot/prices.ts write` works these out and writes this file. */\n";
  writeFileSync(file, `${head}export const STEPS: readonly number[] = [${steps.join(', ')}];\n`);
  console.log('event=written file=src/data/prices.ts');
}

if (isMainThread) await work(process.argv.includes('write'), Number(process.argv.at(-1)) || 4);
else parentPort!.on('message', (job: Job) => parentPort!.postMessage(earns(job)));
