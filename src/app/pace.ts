import type { Saved } from '../rules/paying/saved.ts';

/** The most runs that are written out, the last ones. */
const SHOWN = 60;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const inRows = (all: string[], each = 15) => all.flatMap((_, i) => (i % each ? [] : [all.slice(i, i + each).join(' ')]));

/** How the game has gone so far, for the P readout: when each pane was set, how long each run took, and how long passed before it. */
export function paceOf({ runs, setAfter, panes }: Saved): string[] {
  const until = (n: number) => runs.slice(0, n).reduce((t, [waited, took]) => t + (waited ?? 0) + took, 0), last = runs.slice(-SHOWN);
  return [
    `${runs.length} runs timed, ${clock(until(runs.length))} in all`,
    ...panes.map(name => { const after = setAfter[name]; return after === undefined ? `${name}: not timed` : `${name}: after run ${after}, ${clock(until(after))}`; }),
    'seconds a run took', ...inRows(last.map(([, took]) => took.toFixed(0))),
    'seconds before it (- is not known)', ...inRows(last.map(([waited]) => (waited === null ? '-' : waited.toFixed(0)))),
  ];
}
