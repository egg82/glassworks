// The sprayer against the aimer: node bot/report.ts [rooms] [processes]
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { aimer, sprayer } from './players.ts';
import { play, type Hand } from './whole-run.ts';

/** The furnace burns this many seconds, and what is loose then has this long at most to settle. */
const BURNS = 40;
const SETTLES = 8;
const PLAYERS = { sprayer, aimer } satisfies Record<string, (seed: number) => Hand>;
type Name = keyof typeof PLAYERS;
const NAMES = Object.keys(PLAYERS) as Name[];

interface Sum { hung: number; smashed: number; bolts: number }
interface Job { name: Name; seed: number }

const nothing = (): Sum => ({ hung: 0, smashed: 0, bolts: 0 });

function room({ name, seed }: Job): Sum {
  const hand = PLAYERS[name](seed);
  let bolts = 0;
  const { hung, smashed } = play(seed, world => {
    const press = hand(world);
    if (press) bolts++;
    return press;
  }, BURNS, SETTLES);
  return { hung, smashed, bolts };
}

/** Shares the rooms out among worker threads, which run this file too. */
async function report(rooms: number, processes: number): Promise<void> {
  const started = Date.now(), sums: Record<Name, Sum> = { sprayer: nothing(), aimer: nothing() };
  const jobs: Job[] = NAMES.flatMap(name => Array.from({ length: rooms }, (_, i) => ({ name, seed: i + 1 })));
  let next = 0;
  console.log(`event=start rooms=${rooms} processes=${processes}`);
  await Promise.all(Array.from({ length: processes }, () => new Promise<void>((done, failed) => {
    const worker = new Worker(new URL(import.meta.url));
    const give = () => {
      const job = jobs[next++];
      if (job) worker.postMessage(job);
      else void worker.terminate().then(() => done());
    };
    worker.on('message', ({ name, sum }: { name: Name; sum: Sum }) => {
      for (const k of Object.keys(sum) as (keyof Sum)[]) sums[name][k] += sum[k];
      give();
    });
    worker.on('error', failed);
    give();
  })));
  for (const name of NAMES) {
    const { hung, smashed, bolts } = sums[name];
    console.log(`player=${name} hung=${hung} smashed=${smashed} bolts=${bolts}`);
  }
  const share = ((sums.sprayer.smashed / sums.aimer.smashed) * 100).toFixed(1);
  console.log(`event=finish sprayer_of_aimer=${share}% seconds=${((Date.now() - started) / 1000).toFixed(0)}`);
}

if (isMainThread) await report(Number(process.argv[2] ?? 200), Number(process.argv[3] ?? Math.max(1, availableParallelism() / 2)));
else parentPort!.on('message', (job: Job) => parentPort!.postMessage({ name: job.name, sum: room(job) }));
