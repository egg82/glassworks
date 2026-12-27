import { HEAT } from '../data/bolt.ts';
import { MOST_FLAMES } from '../data/light.ts';
import { BURNERS } from '../data/room.ts';
import { aim, headOf, ropesOf } from '../rules/acting/bolt.ts';
import { ready } from '../rules/paying/heat.ts';
import type { Mass, Point, RuleEvent, World } from '../rules/world.ts';
import { poseOf, ropePath } from './pose.ts';
import { COLOUR, type Props } from './props.ts';
import type { Flame } from './shared.ts';
import type { Sparks } from './sparks.ts';
import { Tails } from './tails.ts';

/** Seconds that glass glows after a bolt has passed it. */
const WARM = 0.3;
/** How many steps behind its head a bolt's streak reaches. */
const STREAK = 9;

/** Everything about fire that is only seen: bolts in the air, what they leave behind, the burners, and the flame at the pointer. */
export class Fires {
  readonly tails = new Tails();
  readonly sparks: Sparks;
  /** Iron rings whose knot has burnt away. The ring itself stays where it was. */
  readonly rings: Mass[] = [];
  private warmth = new Map<number, number>();
  /** Seconds until the wick lets go its next wisp. */
  private wisp = 0;

  constructor(sparks: Sparks) { this.sparks = sparks; }

  hear(events: RuleEvent[]): void {
    this.tails.hear(events);
    const { sparks } = this;
    for (const e of events) {
      if (e.type === 'warmed') this.warmth.set(e.glass.id, 1);
      else if (e.type === 'shattered') this.warmth.delete(e.glass.id);
      else if (e.type === 'puff') sparks.smoke(e.x, e.y - 14, 9, 26);
      else if (e.type === 'landed') {
        sparks.glint(e.x, e.y, 110);
        sparks.embers(e.x, e.y, 14, 420, 0, -60);
        if (e.bolt.target?.knot && !e.bolt.target.knot.im) this.rings.push(e.bolt.target.knot);
      } else if (e.type === 'missed') {
        sparks.glint(e.x, e.y, 80, 0.22);
        sparks.embers(e.x, e.y, 26, 560, 0, -90);
        sparks.smoke(e.x, e.y, 3, 18);
      }
    }
  }

  advance(dt: number, world: World, part: number, pointer: Point | null): void {
    this.tails.advance(dt, world, part, this.sparks);
    this.sparks.advance(dt);
    for (const [id, w] of this.warmth) if (w > dt / WARM) this.warmth.set(id, w - dt / WARM); else this.warmth.delete(id);
    for (const b of world.bolts) this.sparks.embers(...headOf(b), 1, 120);
    if (!pointer || ready(world.heat) || (this.wisp -= dt) > 0) return;
    this.wisp = 0.12;
    this.sparks.smoke(pointer[0], pointer[1] - 10, 1, 9);
  }

  warmthOf = (id: number): number => this.warmth.get(id) ?? 0;

  /** What throws light: bolts first, then the pointer, then as many burning ends as there is room for. */
  lights(world: World, part: number, pointer: Point | null, dt: number): Flame[] {
    const out: Flame[] = world.bolts.map(b => { const [x, y] = headOf(b, b.flown - 1 + part); return { x, y, strength: 1.5 }; });
    if (pointer) out.push({ x: pointer[0], y: pointer[1] - 14, strength: ready(world.heat) ? 1 : 0.15 });
    return [...out, ...this.tails.lights(Math.max(0, MOST_FLAMES - out.length), dt)];
  }

  /** Lights up whatever a bolt fired from the pointer would take. */
  private target(props: Props, world: World, part: number, pointer: Point): void {
    const found = aim(world, ...pointer), much = ready(world.heat) ? 1 : 0.4;
    if (!found) return;
    for (const r of ropesOf(world, found)) {
      const path = ropePath(r, part);
      for (let i = 1; i < path.length; i++) props.streak(...path[i - 1]!, ...path[i]!, 7, [1, 0.6, 0.24], 0.85 * much);
    }
    if (found.knot) {
      const at = poseOf(found.knot, part);
      props.glow(at.x, at.y, 60, [1, 0.6, 0.24], 0.9 * much);
    }
  }

  draw(props: Props, world: World, part: number, pointer: Point | null): void {
    if (pointer) this.target(props, world, part, pointer);
    this.tails.drawFlames(props);
    for (const b of world.bolts) {
      const now = b.flown - 1 + part, [x, y] = headOf(b, now);
      for (let i = 0; i < 4; i++) props.streak(...headOf(b, now - (STREAK * (i + 1)) / 4), x, y, 15 - i * 2.5, COLOUR.flame, 0.75);
      props.glow(x, y, 120, COLOUR.flame, 0.9);
      props.glow(x, y, 30, [1, 0.85, 0.6], 2.2);
    }
    this.sparks.draw(props);
    if (!pointer) return;
    const [x, y] = pointer;
    if (ready(world.heat)) {
      props.glow(x, y - 6, 60, COLOUR.flame, 0.4);
      props.flame(x, y + 12, 27, 0.3);
    } else {
      props.bar(x, y + 9, x, y - 4, 2.2, COLOUR.char);
      props.glow(x, y - 5, 13, [1, 0.32, 0.08], 1.1);
    }
  }
}

/** Five small burners up the pier, on a pipe from the furnace. They light from the bottom, and the next one glows as it comes back. */
export function burners(props: Props, lit: number): void {
  const { x, lowest, apart } = BURNERS, at = (i: number) => lowest - i * apart;
  props.bar(x + 26, lowest + 90, x + 26, at(HEAT.burners - 1) + 14, 5, COLOUR.iron);
  for (let i = 0; i < HEAT.burners; i++) {
    const y = at(i), share = Math.max(0, Math.min(1, lit - i + 1e-6));
    props.bar(x + 26, y + 14, x, y + 14, 4, COLOUR.iron);
    props.disc(x, y + 11, 12, COLOUR.brass, 1);
    if (share >= 1) {
      props.glow(x, y - 8, 75, COLOUR.flame, 0.5);
      props.flame(x, y + 8, 27, i * 2.3);
    } else if (share > 0) props.glow(x, y + 6, 24 + 16 * share, [1, 0.26, 0.05], 0.4 + 1.1 * share);
  }
}
