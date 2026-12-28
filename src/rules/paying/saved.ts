/** What is kept between visits, by name. A new field needs a value for saves from before it. */
export interface Saved {
  /** What the glass on the floor is worth, and what has been melted and not yet spent. */
  floor: number;
  melted: number;
  /** The names of the panes that are set, first to last. */
  panes: readonly string[];
  /** The names of those among them that do nothing now: traps that are taken down, and panes that another is worn in place of. */
  off: readonly string[];
  /** With a steady arm, the hammer keeps swinging wherever it is carried. */
  swings: boolean;
  /** Glass has been swept into the fire at least once. */
  swept: boolean;
}

export const NEW_GAME: Saved = { floor: 0, melted: 0, panes: [], off: [], swings: false, swept: false };

const areNames = (v: unknown): v is string[] => Array.isArray(v) && v.every(p => typeof p === 'string');
const isWorth = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Reads a save. A field that isn't there gets what a new game has, and a save that makes no sense throws. */
export function readSaved(text: string): Saved {
  const found: unknown = JSON.parse(text);
  if (typeof found !== 'object' || found === null || Array.isArray(found)) throw new Error('it is not a set of fields');
  const { floor, melted, panes, off, swings, swept } = { ...NEW_GAME, ...found } as Record<keyof Saved, unknown>;
  if (!isWorth(floor) || !isWorth(melted)) throw new Error('it has glass that is no amount');
  if (!areNames(panes) || !areNames(off)) throw new Error('its panes are not names');
  if (typeof swings !== 'boolean') throw new Error('its hammer neither swings nor rests');
  if (typeof swept !== 'boolean') throw new Error('it does not say whether the floor was swept');
  return { floor, melted, panes, off, swings, swept };
}

/** Glass of this worth goes from the floor into what is melted. */
export const melt = (saved: Saved, worth: number): Saved => ({ ...saved, floor: saved.floor - worth, melted: saved.melted + worth, swept: true });
