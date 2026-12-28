// What the rooms are worth as puzzles, beside the toy's kind of room: node bot/rooms.ts [rooms] [processes]
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort } from 'node:worker_threads';
import { KIT } from '../src/data/kit.ts';
import { puzzleRoom } from '../src/rules/hanging/puzzle-room.ts';
import { shareOut } from './pool.ts';
import { solve, type Solved } from './solver.ts';
import { toyRoom } from './toy-room.ts';

const ROOMS = { puzzle: puzzleRoom, toy: toyRoom };
interface Job { kind: keyof typeof ROOMS; seed: number }

/** The aims in docs/slice-1.md, and how far below them a room may fall. */
const AIMS = { best: 2, ratio: 2 } as const, SHORT = 0.75;

const total = (all: number[]) => all.reduce((a, b) => a + b, 0);
const mean = (all: number[]) => total(all) / all.length;
const best = (r: Solved) => mean(r.shots.map(s => s.best));
const ratio = (shots: Solved['shots']) => total(shots.map(s => s.best)) / total(shots.map(s => s.random));

function tell(kind: string, all: Solved[]): void {
  const shots = all.flatMap(r => r.shots), short = all.filter(r => best(r) < AIMS.best * SHORT || ratio(r.shots) < AIMS.ratio * SHORT).length;
  const early = [0, 1, 2, 3].map(i => ratio(all.flatMap(r => r.shots.slice(i, i + 1))).toFixed(2)).join('/'), nothing = shots.filter(s => !s.best).length / shots.length;
  console.log(`rooms=${kind} hung=${all.length} a_bolt=${mean(shots.map(s => s.best)).toFixed(2)} best_of_random=${ratio(shots).toFixed(2)} first_four=${early} free_nothing=${(nothing * 100).toFixed(0)}%`
    + ` bolts=${mean(all.map(r => r.bolts)).toFixed(1)} left=${mean(all.map(r => r.left)).toFixed(1)} short=${((short / all.length) * 100).toFixed(1)}%`);
}

async function report(rooms: number, processes: number): Promise<void> {
  const started = Date.now(), found = { puzzle: [] as Solved[], toy: [] as Solved[] };
  console.log(`event=start rooms=${rooms} processes=${processes}`);
  await shareOut<Job, Solved>(import.meta.url, Object.keys(ROOMS).flatMap(kind => Array.from({ length: rooms }, (_, i) => ({ kind: kind as Job['kind'], seed: i + 1 }))), processes, (job, solved) => found[job.kind].push(solved));
  for (const [kind, all] of Object.entries(found)) tell(kind, all);
  console.log(`event=finish seconds=${((Date.now() - started) / 1000).toFixed(0)}`);
}

if (isMainThread) await report(Number(process.argv[2] ?? 200), Number(process.argv[3] ?? Math.max(1, availableParallelism() / 2)));
else parentPort!.on('message', ({ kind, seed }: Job) => parentPort!.postMessage(solve(ROOMS[kind](seed, KIT))));
