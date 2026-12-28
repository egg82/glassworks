import { Worker } from 'node:worker_threads';

/** Shares jobs out among worker threads that run `file`, which answers each job with one message. */
export async function shareOut<Job, Answer>(file: string, jobs: Job[], processes: number, heard: (job: Job, answer: Answer) => void): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(processes, jobs.length) }, () => new Promise<void>((done, failed) => {
    const worker = new Worker(new URL(file));
    let job: Job | undefined;
    const give = () => {
      job = jobs[next++];
      if (job) worker.postMessage(job);
      else void worker.terminate().then(() => done());
    };
    worker.on('message', (answer: Answer) => { heard(job!, answer); give(); });
    worker.on('error', failed);
    give();
  })));
}
