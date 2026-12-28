// What each pane costs, from bot runs, and how that paces different players: node bot/prices.ts [write]
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort } from 'node:worker_threads';
import type { Kit } from '../src/data/kit.ts';
import { PANES, type Pane } from '../src/data/panes.ts';
import { WORTH } from '../src/data/worth.ts';
import { firstRoom } from '../src/rules/hanging/first-room.ts';
import { puzzleRoom } from '../src/rules/hanging/puzzle-room.ts';
import { clockOf } from '../src/rules/run.ts';
import { kitOf } from '../src/rules/unlocking/panes.ts';
import { touches } from '../src/rules/unlocking/places.ts';
import { BEGINNER, CLUMSY, misser, QUICK, withBalls, withHammer } from './players.ts';
import { shareOut } from './pool.ts';
import { playOut } from './whole-run.ts';

/** Always the same rooms, so the same rules always give the same prices. */
const ROOMS = 200, FIRST_RUNS = 500;
/** The first pane costs what this many small pieces are worth, so anybody who hits a rope can have it. */
const FIRST_COSTS = 4;
const PLAYERS = { quick: QUICK, beginner: BEGINNER };

interface Paid { earned: number; seconds: number }
interface Job { who: keyof typeof PLAYERS; kit: Kit; first: boolean; seed: number }

function earns({ who, kit, first, seed }: Job): Paid {
  const world = (first ? firstRoom : puzzleRoom)(seed, kit);
  playOut(world, withHammer(withBalls(misser(seed, { shots: 0, heldUp: 0, waited: 0 }, PLAYERS[who]), seed, PLAYERS[who]), seed, CLUMSY));
  return { earned: world.run.earned, seconds: clockOf(world) };
}

const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;
const round = (glass: number) => Math.round(glass / 5) * 5;

/** After which run each pane is bought by somebody who always saves for the next one in this order. `earned` is what a run pays with the panes set so far. */
function pace(order: Pane[], priceOf: (p: Pane) => number, first: number, earned: (set: Pane[]) => number): number[] {
  let run = 1, held = first;
  return order.map((pane, i) => {
    for (; held < priceOf(pane); run++) held += earned(order.slice(0, i));
    held -= priceOf(pane);
    return run;
  });
}

/** Every pane as soon as it can be had, but this petal straight after the middle. */
const straightTo = (petal: Pane): Pane[] => [PANES[0]!, petal, ...PANES.filter(p => p !== PANES[0] && p !== petal)];

async function work(write: boolean): Promise<void> {
  const found = new Map<string, Paid[]>(), key = ({ who, kit, first }: Omit<Job, 'seed'>) => JSON.stringify([who, first, kit]);
  const kits = [...new Map(PANES.map((_, i) => kitOf(PANES.slice(0, i))).concat(kitOf(PANES)).map(k => [JSON.stringify(k), k])).values()], start = kitOf([]);
  const kinds: Omit<Job, 'seed'>[] = [...kits.map(kit => ({ who: 'quick' as const, kit, first: false })), { who: 'beginner', kit: start, first: false }, { who: 'beginner', kit: start, first: true }, { who: 'quick', kit: start, first: true }];
  const jobs = kinds.flatMap(kind => Array.from({ length: kind.first ? FIRST_RUNS : ROOMS }, (_, i): Job => ({ ...kind, seed: i + 1 })));
  await shareOut<Job, Paid>(import.meta.url, jobs, Math.max(1, availableParallelism() / 2), (job, got) => { found.set(key(job), [...(found.get(key(job)) ?? []), got]); });
  const runs = (who: Job['who'], set: Pane[], first = false) => found.get(key({ who, kit: kitOf(set), first }))!, paid = (...of: Parameters<typeof runs>) => runs(...of).map(r => r.earned);
  const prices = new Map(PANES.map((p, i) => [p, i ? round(p.runs * mean(paid('quick', PANES.slice(0, i)))) : FIRST_COSTS * WORTH.thin])), priceOf = (p: Pane) => prices.get(p)!;
  PANES.forEach((p, i) => console.log(`pane="${p.name}" runs=${p.runs} a_run_earns=${mean(paid('quick', PANES.slice(0, i))).toFixed(1)} price=${priceOf(p)} was=${p.price}`));
  const opening = paid('beginner', [], true).sort((a, b) => a - b), slow = mean(paid('beginner', []));
  console.log(`first run, beginner: runs=${opening.length} worst=${opening[0]} hundredth=${opening[4]} first_pane=${priceOf(PANES[0]!)} short=${opening.filter(v => v < priceOf(PANES[0]!)).length}`);
  const quick = mean(paid('quick', [], true));
  console.log(`bought after run, quick: ${pace([...PANES], priceOf, quick, set => mean(paid('quick', set))).join(' ')}`);
  console.log(`bought after run, beginner at ${slow.toFixed(0)} a run: ${pace([...PANES], priceOf, mean(opening), () => slow).join(' ')}`);
  for (const petal of PANES.filter(p => touches(p, PANES[0]!))) console.log(`straight to "${petal.name}": after run ${pace(straightTo(petal).slice(0, 2), priceOf, quick, () => mean(paid('quick', [])))[1]}`);
  for (const n of [0, 3, PANES.length]) {
    const seconds = mean(runs('quick', PANES.slice(0, n)).map(r => r.seconds)), earned = mean(paid('quick', PANES.slice(0, n)));
    console.log(`with ${n} panes, quick: a run takes ${seconds.toFixed(1)} s and earns ${earned.toFixed(0)}, ${((earned * 60) / seconds).toFixed(0)} a minute`);
  }
  if (!write) return;
  const file = new URL('../src/data/prices.ts', import.meta.url), head = "/** What each pane costs, in glass. `node bot/prices.ts write` works these out and writes this file, so change the runs in `src/data/panes.ts` and not this. */\n";
  writeFileSync(file, `${head}export const PRICES: Readonly<Record<string, number>> = {\n${PANES.map(p => `  '${p.name}': ${priceOf(p)},\n`).join('')}};\n`);
  console.log('event=written file=src/data/prices.ts');
}

if (isMainThread) await work(process.argv[2] === 'write');
else parentPort!.on('message', (job: Job) => parentPort!.postMessage(earns(job)));
