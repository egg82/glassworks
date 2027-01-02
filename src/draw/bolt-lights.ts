import { headOf } from '../rules/acting/bolt.ts';
import type { Bolt, World } from '../rules/world.ts';
import { APART } from './flash.ts';
import type { Flame } from './shared.ts';

/** How much light a bolt throws on the room, and one that follows sooner than `APART` after one that threw it all. */
const FULL = 1.5, SOON = 0.3;

/** What bolts throw on the room. Each crosses it in a tenth of a second, so shots in quick succession would make the walls flash. */
export class BoltLights {
  /** What each shot throws. Every stretch that a shot flies shares one list of what it has warmed. */
  private shots = new WeakMap<Bolt['warmed'], number>();
  private since = Infinity;

  lights(world: World, part: number, dt: number): Flame[] {
    this.since += dt;
    return world.bolts.map(b => {
      const [x, y] = headOf(b, b.flown - 1 + part);
      return { x, y, strength: this.shots.get(b.warmed) ?? this.begins(b) };
    });
  }

  private begins({ warmed }: Bolt): number {
    const strength = this.since < APART ? SOON : FULL;
    if (strength === FULL) this.since = 0;
    this.shots.set(warmed, strength);
    return strength;
  }
}
