// A player who fires at random, a beginner, a quick one who often misses, and one who aims, with what a new game starts with or with slice 1's kit: node bot/report.ts [rooms] [processes] [start|slice1] [bolt|streak]
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort } from 'node:worker_threads';
import { KIT, START } from '../src/data/kit.ts';
import { firstRoom } from '../src/rules/hanging/first-room.ts';
import { puzzleRoom } from '../src/rules/hanging/puzzle-room.ts';
import { clockOf } from '../src/rules/run.ts';
import type { World } from '../src/rules/world.ts';
import { aimer, BEGINNER, CLUMSY, DEFT, misser, QUICK, sprayer, withBalls, withHammer, type Tally } from './players.ts';
import { shareOut } from './pool.ts';
import { playOut, type Hand } from './whole-run.ts';

const KITS = { start: START, slice1: KIT };
const ROOMS = { opening: firstRoom, later: puzzleRoom };
/** All but the last often miss with the hammer as well. */
const PLAYERS = {
  random: seed => withHammer(sprayer(seed), seed, CLUMSY),
  beginner: (seed, tally) => withHammer(withBalls(misser(seed, tally, BEGINNER), seed, BEGINNER), seed, CLUMSY),
  quick: (seed, tally) => withHammer(withBalls(misser(seed, tally, QUICK), seed, QUICK), seed, CLUMSY),
  aimer: (seed, tally) => withHammer(withBalls(aimer(seed, tally), seed, QUICK), seed, DEFT),
} satisfies Record<string, (seed: number, tally: Tally) => Hand>;

interface Job { kit: keyof typeof KITS; room: keyof typeof ROOMS; name: keyof typeof PLAYERS; seed: number; fire: World['fire'] }
interface Run extends Tally { hung: number; smashed: number; earned: number; cleared: boolean; bolts: number; seconds: number }

function run({ kit, room, name, seed, fire }: Job): Run {
  const tally: Tally = { shots: 0, heldUp: 0, waited: 0 }, world = ROOMS[room](seed, KITS[kit]);
  world.fire = fire;
  playOut(world, PLAYERS[name](seed, tally));
  const { hung, smashed, earned, over } = world.run;
  return { hung, smashed, earned, cleared: over?.how === 'cleared', bolts: world.heat.spent, seconds: clockOf(world), ...tally };
}

const keysOf = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;

function tell(name: string, runs: Run[]): void {
  const of = (k: 'hung' | 'smashed' | 'earned' | 'bolts' | 'seconds' | 'heldUp' | 'waited') => mean(runs.map(r => r[k])), paid = runs.map(r => r.earned).sort((a, b) => a - b);
  console.log(`${name} rooms=${runs.length} hung=${of('hung').toFixed(1)} smashed=${of('smashed').toFixed(1)} worst_smashed=${Math.min(...runs.map(r => r.smashed))} cleared=${runs.filter(r => r.cleared).length}`
    + ` bolts=${of('bolts').toFixed(1)} seconds=${of('seconds').toFixed(1)} held_up=${of('heldUp').toFixed(1)} waited=${of('waited').toFixed(1)} earned=${of('earned').toFixed(0)} worst=${paid[0]} tenth=${paid[Math.floor(paid.length / 10)]} best=${paid.at(-1)}`);
}

async function report(rooms: number, processes: number, kit: Job['kit'], fire: World['fire']): Promise<void> {
  const started = Date.now(), found = new Map<string, Run[]>();
  const jobs = keysOf(ROOMS).flatMap(room => keysOf(PLAYERS).flatMap(name => Array.from({ length: rooms }, (_, i): Job => ({ kit, room, name, seed: i + 1, fire }))));
  console.log(`event=start rooms=${rooms} processes=${processes} kit=${kit} fire=${fire}`);
  await shareOut<Job, Run>(import.meta.url, jobs, processes, ({ room, name }, r) => {
    const key = `room=${room} player=${name}`;
    found.set(key, [...(found.get(key) ?? []), r]);
  });
  for (const [name, runs] of [...found].sort(([a], [b]) => (a < b ? 1 : -1))) tell(name, runs);
  console.log(`event=finish seconds=${((Date.now() - started) / 1000).toFixed(0)}`);
}

if (isMainThread) await report(Number(process.argv[2] ?? 200), Number(process.argv[3] ?? Math.max(1, availableParallelism() / 2)), process.argv[4] === 'slice1' ? 'slice1' : 'start', process.argv[5] === 'streak' ? 'streak' : 'bolt');
else parentPort!.on('message', (job: Job) => parentPort!.postMessage(run(job)));
