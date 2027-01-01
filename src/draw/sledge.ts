import { HAMMER_LINE } from '../data/room.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Point } from '../rules/world.ts';
import { COLOUR, type Props } from './props.ts';

const HEAD = { halfWidth: 60, halfHeight: 33 }, HANDLE = 400, REST_TURN = -0.62;
/** How big it is while it is only carried. */
const CARRIED = 0.42;
/** Seconds a blow stays at its place, and how long the hammer then takes to come back to the pointer. */
const STAYS = 0.12, RETURNS = 0.13;

/** The sledge, with its head at the given place. The head is about as wide as a jar. */
export function sledge(props: Props, x: number, y: number, turn = REST_TURN, size = 1, head = 1): void {
  const c = Math.cos(turn), s = Math.sin(turn), w = HEAD.halfWidth * head, h = HEAD.halfHeight * head;
  const at = (u: number, v: number) => [x + (u * c - v * s) * size, y + (u * s + v * c) * size] as const;
  props.bar(...at(0, -h - 11), ...at(4, HANDLE), 11 * size, COLOUR.wood, 'wood');
  props.bar(...at(3, HANDLE * 0.66), ...at(4, HANDLE), 13 * size, [0.13, 0.07, 0.05], 'rope');
  props.head(...at(0, 0), w, h, turn, size);
}

/**
 * The hammer in the player's hand. It is carried small, so it hides nothing. A blow lands full size on the frame of the
 * press, and everything after that is recoil.
 */
export class Sledge {
  private since = Infinity;
  private blow: Point = [0, 0];

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type !== 'swung') continue;
      this.since = 0;
      this.blow = [e.x, e.y];
    }
  }

  advance(seconds: number): void { this.since += seconds; }

  /** `hand` is where the pointer is, or null when the hammer isn't being carried. `head` is how big its head is, from the kit. */
  draw(props: Props, hand: Point | null, head = 1): void {
    const t = this.since;
    if (!hand && t >= STAYS + RETURNS) return;
    const back = 1 - Math.min(1, Math.max(0, (t - STAYS) / RETURNS)), big = back * back * (3 - 2 * back);
    const settled = 1 - (1 - Math.min(1, t / RETURNS)) ** 3, wobble = t < 1 ? Math.exp(-t * 13) * Math.sin(t * 46) * 0.1 : 0;
    const [hx, hy] = hand ?? this.blow, y = Math.max(hy, HAMMER_LINE);
    const bx = this.blow[0] + settled * 24, by = this.blow[1] - settled * 5;
    sledge(props, hx + (bx - hx) * big, y + (by - y) * big, REST_TURN + settled * 0.3 + wobble, CARRIED + (1 - CARRIED) * big, head);
  }
}
