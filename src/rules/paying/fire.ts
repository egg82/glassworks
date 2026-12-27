import { FIRE, FIRE_SINKS, FLARES } from '../../data/run.ts';

/** The furnace at one moment. `light` and `height` are 1 for a full fire, and `thrown` is 1 when its light crosses the whole room. */
export interface Fire { light: number; height: number; thrown: number }

/** How the furnace burns after this many seconds of a run. `steady` sinks in stages at the end and never flares. */
export function fireAt(seconds: number, steady = false): Fire {
  const left = FIRE.burns - seconds, gone = seconds / (FIRE.burns - FIRE.gutters);
  if (left <= 0) return { light: 0, height: 0, thrown: 0 };
  if (gone < 1) return { light: 1 + (FIRE_SINKS.light - 1) * gone, height: 1 + (FIRE_SINKS.height - 1) * gone, thrown: 0 };
  const u = 1 - left / FIRE.gutters;
  if (steady) {
    const stage = Math.floor(u * 4);
    return { light: 0.5 - 0.12 * stage, height: 0.3 - 0.07 * stage, thrown: 1 - 0.3 * stage };
  }
  const flares = FIRE.gutters * (FLARES.first * u + ((FLARES.last - FLARES.first) * u * u) / 2), since = flares % 1;
  // It drops low first, so the first flare is already seen as one.
  const flare = (since < 0.12 ? since / 0.12 : Math.exp(-(since - 0.12) * 3.4)) * Math.min(1, flares * 2);
  return { light: 0.24 - 0.12 * u + flare * (0.62 - 0.24 * u), height: 0.18 - 0.08 * u + flare * (0.5 - 0.15 * u), thrown: flare };
}
