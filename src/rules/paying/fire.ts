import { FIRE, FIRE_SINKS, FLARES } from '../../data/run.ts';

/** How bright the furnace burns after this many seconds of a run, from 1 down to 0. `steady` sinks in stages and never flares. */
export function fireAt(seconds: number, steady = false): number {
  const left = FIRE.burns - seconds, { from, to } = FIRE_SINKS;
  if (left <= 0) return 0;
  if (left > FIRE.gutters) return from + ((to - from) * seconds) / (FIRE.burns - FIRE.gutters);
  const u = 1 - left / FIRE.gutters;
  if (steady) return 0.42 - 0.1 * Math.floor(u * 4);
  const flares = FIRE.gutters * (FLARES.first * u + ((FLARES.last - FLARES.first) * u * u) / 2), since = flares % 1;
  const flare = since < 0.12 ? since / 0.12 : Math.exp(-(since - 0.12) * 3.4);
  // It drops low first, so the first flare is already seen as one.
  return (0.24 - 0.12 * u) + flare * (0.62 - 0.24 * u) * Math.min(1, flares * 2);
}
