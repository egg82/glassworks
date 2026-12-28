import type { World } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

/** Half as wide as the ember at the pointer, in play units. */
const EMBER = 8;
/** How far above the pointer the streak's flame throws its light from. An ember's comes from the pointer itself. */
const FLAME_UP = 14;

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
