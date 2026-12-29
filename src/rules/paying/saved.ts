/** What is kept between visits, by name. A new field needs a value for saves from before it. */
export interface Saved {
  /** What the glass on the floor is worth, and what has been melted and not yet spent. */
  floor: number;
  melted: number;
  /** The names of the panes that are set, first to last. */
  panes: readonly string[];
  /** How many of its parts are filled, by the pane's name. One that isn't here has two, which is what a whole pane was before there were parts. */
  parts: Readonly<Record<string, number>>;
  /** All the glass that has gone into the window. */
  spent: number;
  /** The names of those among them that do nothing now: traps that are taken down, and panes that another is worn in place of. */
  off: readonly string[];
  /** With a steady arm, the hammer keeps swinging wherever it is carried. */
  swings: boolean;
  /** Glass has been swept into the fire at least once. */
  swept: boolean;
  /** What the player has been told and has then done, by name, so that it isn't said again. */
  told: readonly string[];
  /** The first runs that were timed: the seconds from the run before to this one, or null where that isn't known, and the seconds it took. */
  runs: readonly (readonly [waited: number | null, took: number])[];
  /** How many runs had been timed when each pane was set, by the pane's name. */
  setAfter: Readonly<Record<string, number>>;
}

/** No more runs than this are timed, so that a save stays small. */
const MOST_TIMED = 500;

export const NEW_GAME: Saved = { floor: 0, melted: 0, panes: [], parts: {}, spent: 0, off: [], swings: false, swept: false, told: [], runs: [], setAfter: {} };

const areNames = (v: unknown): v is string[] => Array.isArray(v) && v.every(p => typeof p === 'string');
const isWorth = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

const areTimes = (v: unknown): v is Saved['runs'] => Array.isArray(v) && v.every(r => Array.isArray(r) && r.length === 2 && (r[0] === null || isWorth(r[0])) && isWorth(r[1]));
const areCounts = (v: unknown): v is Saved['setAfter'] => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every(isWorth);

/** Reads a save. A field that isn't there gets what a new game has, and a save that makes no sense throws. Times that make none are dropped, since the game doesn't need them. */
export function readSaved(text: string): Saved {
  const found: unknown = JSON.parse(text);
  if (typeof found !== 'object' || found === null || Array.isArray(found)) throw new Error('it is not a set of fields');
  const { floor, melted, panes, parts, spent, off, swings, swept, told, runs, setAfter } = { ...NEW_GAME, ...found } as Record<keyof Saved, unknown>;
  if (!isWorth(floor) || !isWorth(melted)) throw new Error('it has glass that is no amount');
  if (!isWorth(spent) || !areCounts(parts)) throw new Error('the parts of its panes are no counts');
  if (!areNames(panes) || !areNames(off)) throw new Error('its panes are not names');
  if (typeof swings !== 'boolean') throw new Error('its hammer neither swings nor rests');
  if (typeof swept !== 'boolean') throw new Error('it does not say whether the floor was swept');
  if (!areNames(told)) throw new Error('what the player was told is not names');
  const { runs: none, setAfter: never } = NEW_GAME, times = areTimes(runs) && areCounts(setAfter) ? { runs, setAfter } : { runs: none, setAfter: never };
  return { floor, melted, panes, parts, spent, off, swings, swept, told, ...times };
}

/** Glass of this worth goes from the floor into what is melted. */
export const melt = (saved: Saved, worth: number): Saved => ({ ...saved, floor: saved.floor - worth, melted: saved.melted + worth, swept: true });

/** A run is over, and this is how long it took and how long passed before it. */
export const timed = (saved: Saved, run: Saved['runs'][number]): Saved => (saved.runs.length < MOST_TIMED ? { ...saved, runs: [...saved.runs, run] } : saved);
