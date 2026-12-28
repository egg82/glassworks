// The sprayer against the aimer, with the bolt and with the streak: node bot/report.ts [rooms] [processes]
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { aimer, sprayer } from './players.ts';
import type { World } from '../src/rules/world.ts';
import { play, type Hand } from './whole-run.ts';

/** The furnace burns this many seconds, and what is loose then has this long at most to settle. */
const BURNS = 40;
const SETTLES = 8;
const PLAYERS = { sprayer, aimer } satisfies Record<string, (seed: number) => Hand>;
type Name = keyof typeof PLAYERS;
const NAMES = Object.keys(PLAYERS) as Name[];
const FIRES = ['bolt', 'streak'] as const satisfies World['fire'][];
type Fire = (typeof FIRES)[number];

interface Sum { hung: number; smashed: number; burners: number }
interface Job { name: Name; fire: Fire; seed: number }

const nothing = (): Sum => ({ hung: 0, smashed: 0, burners: 0 });

function room({ name, fire, seed }: Job): Sum {
  const { hung, smashed, world } = play(seed, PLAYERS[name](seed), BURNS, SETTLES, fire);
  return { hung, smashed, burners: world.heat.spent };
}

/** Shares the rooms out among worker threads, which run this file too. */
async function report(rooms: number, processes: number): Promise<void> {
  const started = Date.now(), both = () => ({ sprayer: nothing(), aimer: nothing() });
  const sums: Record<Fire, Record<Name, Sum>> = { bolt: both(), streak: both() };
  const jobs: Job[] = FIRES.flatMap(fire => NAMES.flatMap(name => Array.from({ length: rooms }, (_, i) => ({ name, fire, seed: i + 1 }))));
  let next = 0;
  console.log(`event=start rooms=${rooms} processes=${processes}`);
  await Promise.all(Array.from({ length: processes }, () => new Promise<void>((done, failed) => {
    const worker = new Worker(new URL(import.meta.url));
    const give = () => {
      const job = jobs[next++];
      if (job) worker.postMessage(job);
      else void worker.terminate().then(() => done());
    };
    worker.on('message', ({ name, fire, sum }: Job & { sum: Sum }) => {
      for (const k of Object.keys(sum) as (keyof Sum)[]) sums[fire][name][k] += sum[k];
      give();
    });
    worker.on('error', failed);
    give();
  })));
  for (const fire of FIRES) {
    for (const name of NAMES) {
      const { hung, smashed, burners } = sums[fire][name];
      console.log(`fire=${fire} player=${name} hung=${hung} smashed=${smashed} burners=${burners}`);
    }
    console.log(`fire=${fire} sprayer_of_aimer=${((sums[fire].sprayer.smashed / sums[fire].aimer.smashed) * 100).toFixed(1)}%`);
  }
  console.log(`event=finish seconds=${((Date.now() - started) / 1000).toFixed(0)}`);
}

if (isMainThread) await report(Number(process.argv[2] ?? 200), Number(process.argv[3] ?? Math.max(1, availableParallelism() / 2)));
else parentPort!.on('message', (job: Job) => parentPort!.postMessage({ ...job, sum: room(job) }));
