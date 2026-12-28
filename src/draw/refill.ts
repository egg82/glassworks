import { COLOURS, GLASS, type KindName } from '../data/glass.ts';
import { PILE, surface } from '../data/pile.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import { fullness } from '../rules/paying/sweep.ts';
import type { Point } from '../rules/world.ts';
import { placeOf, type Bed } from './bed.ts';
import type { Pile } from './pile.ts';
import { longWay, type Shard } from './shards.ts';

/** How much of the pile one shard stands for. The pile a player makes is of many more and smaller ones, which would hold up the page. */
const FILLED_BY = 230;
/** From its middle to its corners, in play units: the least, and how much more the biggest is. The big ones lie at the bottom, so that no floor shows through, save this share of the rest. */
const SIZES = { least: 9, more: 58, onTop: 0.05 } as const;
/** Bigger than this, a shard is too wide to have come from a bottle. */
const FROM_BOTTLES = 28;

const between = (a: number, b: number) => a + Math.random() * (b - a);

/** A shard that lies at `x`, `lane` of the way from the top of the pile to its front. `deep` is 1 for the first to lie there, and 0 for the last. */
function lying(bed: Bed, id: number, x: number, lane: number, deep: number): Shard {
  const size = SIZES.least + SIZES.more * between(0.5, 1) * (Math.random() < SIZES.onTop ? 0.8 : deep ** 1.3), kind: KindName = size > FROM_BOTTLES ? 'jar' : 'bottle', long = size / GLASS[kind].scale, wide = between(0.4 + 0.3 * deep, 0.95);
  const corners = Math.floor(between(3, 6)), first = between(0, 6.3);
  const outline = Array.from({ length: corners }, (_, i): Point => {
    const a = first + ((i + between(-0.38, 0.38)) * Math.PI * 2) / corners, out = long * between(0.55, 1.1);
    return [Math.cos(a) * out, Math.sin(a) * out * wide];
  });
  const sunk = Math.min(24, size * 0.6), turn = between(-0.65, 0.65) - longWay(outline), tilt = between(-0.85, 0.85) * (1 - 0.6 * deep);
  return {
    glass: { id, kind, hue: Math.floor(Math.random() * COLOURS.length) }, outline, middle: [0, SHAPES[kind].middle[1]],
    x, y: surface(bed.at(x), lane) + sunk * (1 - lane), vx: 0, vy: 0, turn, spin: 0, axis: between(0, 6.3), tilt, tumble: 0,
    wait: 0, resting: 0, flown: 0, near: 1, nearing: 0, lane, sunk, lies: [turn, tilt], laid: true,
  };
}

/** Fills an empty floor of which only the worth was kept, as deep as so much glass usually lies. */
export function refill(worth: number, bed: Bed, pile: Pile, profiles: WebGLTexture): void {
  if (!worth) return;
  bed.fill(fullness(worth));
  const upTo: number[] = [], shards: Shard[] = [];
  let all = 0;
  for (const d of bed.all) upTo.push(all += d * PILE.column);
  const many = Math.ceil(all / FILLED_BY);
  for (let n = 1; n <= many; n++) {
    // two uneven strides spread the shards evenly, in an order that shows no rows
    const at = ((n * 0.7549) % 1) * all;
    shards.push(lying(bed, n, placeOf(upTo.findIndex(u => u >= at)) + between(-4, 4), (n * 0.5698) % 1, 1 - n / many));
  }
  pile.lay(shards, bed, profiles);
}
