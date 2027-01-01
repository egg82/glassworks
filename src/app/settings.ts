/** What the player has set for this browser. It is kept apart from the save, so that a save loaded from elsewhere leaves it alone. */
export interface Settings {
  /** Levels from 0 to 100: all sound, the glass and the tools, and the sound of the room. */
  volume: number; glass: number; ambience: number;
  /** The size of the words, in percent. */
  text: number;
  /** How far the picture is thrown by a blow, in percent. */
  shake: number;
  /** Less movement, or null to go by what the system says. */
  calm: boolean | null;
  /** A picture of fewer points, for a slow or a hot machine. */
  light: boolean;
}

const NAME = 'glassworks-settings';
const AS_MADE: Settings = { volume: 100, glass: 100, ambience: 100, text: 100, shake: 100, calm: null, light: false };
/** The least and the most of each number. */
export const ENDS = { volume: [0, 100], glass: [0, 100], ambience: [0, 100], text: [80, 150], shake: [0, 100] } as const;
export type Level = keyof typeof ENDS;
export const LEVELS = Object.keys(ENDS) as Level[];

/** Reads what was kept. Whatever makes no sense is as it was made. */
function read(text: string | null): Settings {
  const all = { ...AS_MADE };
  let found: unknown;
  try { found = JSON.parse(text ?? 'null'); } catch (e) { console.warn('The settings could not be read, so they are as they were made.', e); }
  if (typeof found !== 'object' || found === null) return all;
  const kept = found as Partial<Record<keyof Settings, unknown>>;
  for (const name of LEVELS) {
    const v = kept[name], [least, most] = ENDS[name];
    if (typeof v === 'number' && v >= least && v <= most) all[name] = v;
  }
  if (typeof kept.calm === 'boolean') all.calm = kept.calm;
  if (typeof kept.light === 'boolean') all.light = kept.light;
  return all;
}

/** The settings as they are now. Without storage they last as long as the page does. */
export class Choices {
  now: Settings = { ...AS_MADE };
  private system = matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    try { this.now = read(localStorage.getItem(NAME)); } catch (e) { console.warn('This browser would not give up its settings.', e); }
  }

  /** Whether there is to be less movement. */
  get matches(): boolean { return this.now.calm ?? this.system.matches; }

  set(to: Partial<Settings>): void {
    this.now = { ...this.now, ...to };
    try { localStorage.setItem(NAME, JSON.stringify(this.now)); } catch (e) { console.warn('This browser would not keep the settings.', e); }
  }
}
