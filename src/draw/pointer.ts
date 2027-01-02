import type { Hop } from '../rules/acting/jump.ts';
import type { Point, World } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

/** Half as wide as the ember at the pointer, in play units. */
const EMBER = 8;
/** How far above the pointer the streak's flame throws its light from. An ember's comes from the pointer itself. */
const FLAME_UP = 14;

/** The sparks on the line where a bolt goes on: how far apart, how far one runs in a second, and how big. */
const SPARKS = { apart: 27, runs: 150, size: 3.4 } as const;

/** Where the light at the pointer comes from, above the pointer. */
export const lightAbove = (fire: World['fire']): number => (fire === 'bolt' ? 0 : FLAME_UP);

/**
 * What the player aims with. For the bolt it is an ember with its middle on the pointer: white-hot, or dull red with no bolt ready.
 * The streak is drawn with a flame. `flare` is how far it blazes up because the room is clear.
 */
export function drawPointer(props: Props, fire: World['fire'], x: number, y: number, burns: boolean, flare: number): void {
  if (fire === 'bolt') {
    if (burns) props.glow(x, y, 46 * (1 + 0.8 * flare), COLOUR.flame, 0.6);
    props.ember(x, y, EMBER * (1 + 0.8 * flare), burns ? 1 : 0);
  } else if (burns) {
    props.glow(x, y - 6, 60, COLOUR.flame, 0.4);
    props.flame(x, y + 12, 27 * (1 + 0.8 * flare), 0.3);
  } else {
    props.bar(x, y + 9, x, y - 4, 2.2, COLOUR.char);
    props.glow(x, y - 5, 13, [1, 0.32, 0.08], 1.1);
  }
}

/** The line on which a bolt will go on past its first target: a row of small sparks that run along it and fade, though the last can still be seen where it stops. */
export function drawAhead(props: Props, from: Point, to: Point, seconds: number, strength: number): void {
  const dx = to[0] - from[0], dy = to[1] - from[1], long = Math.hypot(dx, dy) || 1, run = (seconds * SPARKS.runs) / SPARKS.apart, first = Math.floor(run);
  for (let i = 0; (i + run - first) * SPARKS.apart <= long; i++) {
    // each keeps its own size and its own place beside the line for as long as it runs
    const far = (i + run - first) * SPARKS.apart, own = Math.sin((i - first) * 12.9898) * 43758.5453, odd = own - Math.floor(own), aside = (odd - 0.5) * 7;
    const x = from[0] + (dx * far - dy * aside) / long, y = from[1] + (dy * far + dx * aside) / long, left = 1 - 0.7 * (far / long);
    props.glow(x, y, 11, COLOUR.flame, 0.5 * left * strength);
    props.bead(x, y, SPARKS.size * (0.7 + 0.6 * odd), [1, 0.62, 0.25], 2 * left * strength, odd * 6);
  }
}

/** The ropes that a bolt will jump to: sparks run from each place to the next, and the place where it lands glows, the later the smaller. */
export function drawHops(props: Props, { from, hops }: { from: Point; hops: Hop[] }, seconds: number, strength: number): void {
  let last = from;
  hops.forEach(({ at }, i) => {
    props.streak(...last, ...at, 5, COLOUR.flame, 0.55 * strength);
    drawAhead(props, last, at, seconds, strength * 2);
    props.glow(...at, 80 - i * 24, COLOUR.flame, 1.2 * strength);
    props.bead(...at, 13 - i * 4, [1, 0.8, 0.5], 2.5 * strength, 0);
    last = at;
  });
}
