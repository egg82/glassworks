import { CRYSTAL } from '../data/crystal.ts';
import { GLASS } from '../data/glass.ts';
import type { Rgb } from '../data/light.ts';
import { DT } from '../data/motion.ts';
import type { Glass, World } from '../rules/world.ts';
import { poseOf } from './pose.ts';
import type { Props } from './props.ts';
import { circle } from './rings.ts';

const PALE: Rgb = [0.62, 0.86, 1];
/** How near the ring is when crystal starts to glint, in play units. */
const NEAR = 260;

/** Crystal sparkles by itself: a cold star at its shoulder and one lower down, which come and go by turns. With reduced motion both stand still. */
function sparkle(props: Props, g: Glass, part: number, step: number, calm: boolean): void {
  const at = poseOf(g, part), t = (step + part) * DT;
  props.glow(at.x, at.y, 75, PALE, 0.3);
  for (const [i, [x, y]] of ([[-13, -10], [12, 26]] as const).entries()) {
    const much = calm ? 0.7 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2 + g.id + i * Math.PI)), long = 12 + 20 * much;
    props.streak(at.x + x - long, at.y + y, at.x + x + long, at.y + y, 2.2, PALE, much);
    props.streak(at.x + x, at.y + y - long, at.x + x, at.y + y + long, 2.2, PALE, much);
  }
}

/** The short ring of one broken piece, brighter than the long one, and a thread of light from there to each piece it takes along, which glints until it breaks. With reduced motion there are only the threads and the glints. */
function drawHum(props: Props, { x, y, r, takes }: NonNullable<World['run']['hums']>[number], { glass, kit }: World, part: number, calm: boolean): void {
  const now = Math.min(kit.hums, r + CRYSTAL.hum.runs * DT * part);
  if (!calm) circle(props, x, y, now, 9, 0.9, PALE);
  for (const g of glass) {
    if (!takes.includes(g.id)) continue;
    const at = poseOf(g, part);
    props.streak(x, y, at.x, at.y, 3, PALE, 0.8);
    props.glow(at.x, at.y, 100, PALE, 0.9);
  }
}

/** The ring of broken crystal on its way, which grows fainter as it widens, and a glint on each piece it is about to reach. With reduced motion there is only the glint. Crystal sparkles before that too, unless the glass is `away`. */
export function drawRinging(props: Props, world: World, part: number, calm: boolean, away: boolean): void {
  const { run: { ring, hums }, glass, step } = world;
  if (!away) for (const g of glass) if (GLASS[g.kind].rings) sparkle(props, g, part, step, calm);
  for (const h of hums ?? []) drawHum(props, h, world, part, calm);
  if (!ring) return;
  const r = ring.r + CRYSTAL.runs * DT * part;
  if (!calm) {
    const strength = 0.75 / (1 + r / 900);
    circle(props, ring.x, ring.y, r, 7, strength, PALE);
    circle(props, ring.x, ring.y, Math.max(0, r - 34), 4, strength * 0.4, PALE);
  }
  for (const g of glass) {
    const near = GLASS[g.kind].rings ? 1 - (Math.hypot(g.x - ring.x, g.y - ring.y) - r) / NEAR : 0;
    if (near > 0) props.glow(g.x, g.y, 110, PALE, 0.9 * Math.min(1, near));
  }
}
