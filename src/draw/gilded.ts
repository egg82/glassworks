import { GLASS } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { Glass } from '../rules/world.ts';
import { placeOn, type Pose } from './pose.ts';
import type { Props } from './props.ts';

const GOLD: Rgb = [1, 0.66, 0.14], EDGE: Rgb = [0.5, 0.27, 0.04], DULL: Rgb = [0.2, 0.17, 0.13], GLINT: Rgb = [1, 0.9, 0.6];
/** How high the bands at the lip and round the widest place are, in the profile's units, how far they stand out, and in how many slices they follow the glass. */
const LIP = 12, BELT = 20, OUT = 1.6, SLICES = 5;
/** A lip narrower than this is a stopper or the top of a ball, and has no band. */
const NARROW = 6;
/** Steps from one glint to the next, and how long one lasts. */
const EVERY = 220, LASTS = 50;

/** Between which heights the gold is on what is left of a piece. The last one is round its widest place. */
function bandsOf({ kind }: Glass): (readonly [number, number])[] {
  const p = PROFILES[kind], { keeps } = GLASS[kind], from = Math.max(p.top, keeps?.[0] ?? p.top), to = Math.min(p.foot, keeps?.[1] ?? p.foot);
  let wide = from;
  for (let y = from; y < to; y++) if (p.radius(y) > p.radius(wide) + 0.01) wide = y;
  const mid = Math.max(from + BELT, Math.min(to - BELT, wide)), belt = [mid - BELT / 2, mid + BELT / 2] as const;
  return from <= p.top && p.radius(p.top + 2) > NARROW ? [[p.top, p.top + LIP], belt] : [belt];
}

/** The gold on a gilded piece, drawn over its glass: bright while it still pays more, and dull from when it has touched the floor. */
export function drawGold(props: Props, g: Glass, at: Pose, steps: number): void {
  const p = PROFILES[g.kind], k = GLASS[g.kind].scale * (at.size ?? 1), middle = SHAPES[g.kind].middle[1], bright = g.gilded === 'bright', bands = bandsOf(g);
  for (const [from, to] of bands) for (let i = 0; i < SLICES; i++) {
    const edge = i === 0 || i === SLICES - 1, high = (to - from) / SLICES, y = from + i * high, r = (p.radius(y + high / 2) + OUT + (edge ? 0.8 : 0)) * k;
    props.bar(...placeOn(at, 0, (y - middle) * k), ...placeOn(at, 0, (y + high - middle) * k), r, bright ? (edge ? EDGE : GOLD) : DULL);
  }
  if (!bright) return;
  // a little light of its own, so it is seen in the dark of the room as well
  for (const [from, to] of bands) {
    const y = (from + to) / 2, r = p.radius(y) * k;
    props.streak(...placeOn(at, -r, (y - middle) * k), ...placeOn(at, r, (y - middle) * k), (to - from) * 0.6 * k, GOLD, 0.3);
  }
  const age = (steps + g.seed) % EVERY;
  if (age > LASTS) return;
  const [from, to] = bands.at(-1)!, y = (from + to) / 2, [x0, y0] = placeOn(at, -p.radius(y) * 0.45 * k, (y - middle) * k), strength = Math.sin((age / LASTS) * Math.PI);
  props.glow(x0, y0, 15, GLINT, strength);
  for (const [dx, dy] of [[24 * strength, 0], [0, 24 * strength]] as const) props.streak(x0 - dx, y0 - dy, x0 + dx, y0 + dy, 1.5, GLINT, strength);
}
