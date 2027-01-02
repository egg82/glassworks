import { FURNACE, MOST_FLAMES } from '../data/light.ts';
import { STEPS_PER_SECOND } from '../data/motion.ts';
import { BURNERS } from '../data/room.ts';
import { catches, goesOn, headOf, jumpsOn, ropesOf } from '../rules/acting/bolt.ts';
import { ready } from '../rules/paying/heat.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { Mass, Point, World } from '../rules/world.ts';
import { drawAimed } from './balls.ts';
import { Foam } from './fizz.ts';
import { BoltLights } from './bolt-lights.ts';
import { Flares } from './lamps.ts';
import { Crates } from './crate.ts';
import { Planks } from './planks.ts';
import { drawAhead, drawHops, drawPointer, lightAbove } from './pointer.ts';
import { poseOf, ropePath } from './pose.ts';
import { COLOUR, type Props } from './props.ts';
import { drawRinging } from './ringing.ts';
import { circle, Rings } from './rings.ts';
import { Shots } from './crossbow.ts';
import { Rockets } from './rockets.ts';
import { onSide } from './shaders/sides.ts';
import type { Flame } from './shared.ts';
import { drawShocks } from './shocks.ts';
import type { Sparks } from './sparks.ts';
import { Tails } from './tails.ts';
import { Trail } from './trail.ts';

/** Seconds that glass glows after a bolt has passed it. */
const WARM = 0.3;
/** Seconds that every flame flares once the room is clear. */
const FLARES_FOR = 0.9;
/** How many pieces of hot glass light the room at most. */
const HOT_LIGHTS = 3;
/** How many steps behind its head a bolt's streak reaches. */
const STREAK = 9;

/** Everything about fire that is only seen: bolts in the air, what they leave behind, the burners, and what burns at the pointer. */
export class Fires {
  readonly tails = new Tails();
  readonly trail = new Trail();
  readonly planks = new Planks();
  readonly crates = new Crates();
  readonly rounds = new Rings();
  readonly flares = new Flares();
  readonly rockets: Rockets;
  readonly foam: Foam;
  readonly shots: Shots;
  private boltLights = new BoltLights();
  readonly sparks: Sparks;
  /** Iron rings whose knot has burnt away. The ring itself stays where it was. */
  readonly rings: Mass[] = [];
  private warmth = new Map<number, number>();
  /** Seconds since the room was cleared. */
  private cleared = Infinity;
  /** Seconds until a pointer that doesn't burn lets go its next wisp. */
  private wisp = 0;

  constructor(sparks: Sparks) {
    this.sparks = sparks;
    this.rockets = new Rockets(sparks.calm);
    this.foam = new Foam(sparks.calm);
    this.shots = new Shots(sparks.calm);
  }

  hear(events: RuleEvent[]): void {
    this.tails.hear(events);
    this.planks.hear(events);
    this.crates.hear(events, this.sparks);
    this.rounds.hear(events, this.sparks);
    this.flares.hear(events);
    this.rockets.hear(events);
    this.foam.hear(events);
    this.shots.hear(events);
    this.trail.hear(events, this.sparks);
    const { sparks } = this;
    sparks.hear(events);
    for (const e of events) {
      if (e.type === 'warmed') this.warmth.set(e.glass.id, 1);
      else if (e.type === 'shattered') this.warmth.delete(e.glass.id);
      else if (e.type === 'puff') sparks.smoke(e.x, e.y - 14, 9, 26);
      else if (e.type === 'strained') sparks.smoke(e.x, e.y, 6, 22);
      else if (e.type === 'over' && e.how === 'cleared') this.cleared = 0;
      else if (e.type === 'fireOut') {
        sparks.embers(...onSide(1, FURNACE.far, FURNACE.foot - 120), 50, 420, -160, -260);
        sparks.smoke(...onSide(1, FURNACE.far, FURNACE.foot - FURNACE.height), 6, 50);
      } else if (e.type === 'landed') {
        sparks.glint(e.x, e.y, 110);
        sparks.embers(e.x, e.y, 14, 420, 0, -60);
        if (e.target.knot && !e.target.knot.im) this.rings.push(e.target.knot);
      } else if (e.type === 'missed') {
        sparks.glint(e.x, e.y, 80, 0.22);
        sparks.embers(e.x, e.y, 26, 560, 0, -90);
        sparks.smoke(e.x, e.y, 3, 18);
      } else if (e.type === 'cut') {
        sparks.glint(e.x, e.y, 60);
        sparks.embers(e.x, e.y, 7, 300, 0, -40);
      }
    }
  }

  advance(dt: number, world: World, part: number, pointer: Point | null): void {
    this.tails.advance(dt, world, part, this.sparks);
    this.sparks.advance(dt);
    this.planks.advance(dt, this.sparks);
    this.crates.advance(dt);
    this.rounds.advance(dt);
    this.flares.advance(dt);
    this.rockets.advance(dt, world, part);
    this.foam.advance(dt, world, part);
    this.shots.advance(dt);
    this.trail.advance(dt);
    this.cleared += dt;
    for (const [id, w] of this.warmth) if (w > dt / WARM) this.warmth.set(id, w - dt / WARM); else this.warmth.delete(id);
    for (const g of world.glass) if (g.hot && Math.random() < dt * 9) this.sparks.embers(g.x, g.y, 1, 90, 0, -40);
    for (const b of world.bolts) this.sparks.embers(...headOf(b), 1, 120);
    if (!pointer || world.steel.left || this.burns(world) || (this.wisp -= dt) > 0) return;
    this.wisp = 0.12;
    this.sparks.smoke(pointer[0], pointer[1] - 10, 1, 9);
  }

  /** How much every flame flares because the room is clear, from 1 down to 0. With reduced motion it swells slowly instead. */
  flare(calm: boolean): number {
    const share = this.cleared / FLARES_FOR;
    if (share >= 1) return 0;
    return calm ? Math.sin(share * Math.PI) * 0.6 : (1 - share) ** 2;
  }

  /** Clears away the last room's ropes, with their fires. */
  clear(): void {
    this.tails.clear();
    this.planks.clear();
    this.crates.clear();
    this.rounds.clear();
    this.flares.clear();
    this.rockets.clear();
    this.foam.clear();
    this.shots.clear();
    this.trail.clear();
    this.rings.length = 0;
    this.warmth.clear();
    this.cleared = Infinity;
  }

  warmthOf = (id: number): number => this.warmth.get(id) ?? 0;

  /** Whether the pointer burns: there is a bolt or a stroke to be had, or one is still being drawn. */
  private burns(world: World): boolean { return ready(world.heat) || this.trail.head !== null; }

  /** What throws light: bolts first, then the pointer, then as many burning ends as there is room for. */
  lights(world: World, part: number, pointer: Point | null, dt: number): Flame[] {
    const out = this.boltLights.lights(world, part, dt);
    if (pointer && !world.steel.left) out.push({ x: pointer[0], y: pointer[1] - lightAbove(world.fire), strength: this.trail.head ? 1.5 : this.burns(world) ? 1 : 0.15 });
    out.push(...world.glass.filter(g => g.hot).slice(0, HOT_LIGHTS).map(g => ({ x: g.x, y: g.y, strength: 0.8 })));
    out.push(...this.flares.lights(part), ...this.rockets.lights(world));
    return [...out, ...this.tails.lights(Math.max(0, MOST_FLAMES - out.length), dt)];
  }

  /** Lights up whatever a bolt fired from the pointer would take. */
  private target(props: Props, world: World, part: number, pointer: Point, calm: boolean): void {
    const found = catches(world, ...pointer), much = ready(world.heat) ? 1 : 0.4, { fireball } = world.kit;
    if (fireball) circle(props, ...pointer, fireball, 2.5, 0.3 * much);
    const on = goesOn(world, ...pointer);
    if (on) drawAhead(props, ...on, calm ? 0 : (world.step + part) / STEPS_PER_SECOND, much);
    if (world.kit.jumps) drawHops(props, jumpsOn(world, ...pointer), calm ? 0 : (world.step + part) / STEPS_PER_SECOND, much);
    for (const r of new Set(found.flatMap(f => ropesOf(world, f)))) {
      const path = ropePath(r, part);
      for (let i = 1; i < path.length; i++) props.streak(...path[i - 1]!, ...path[i]!, 7, [1, 0.6, 0.24], 0.85 * much);
    }
    for (const { knot, lamp, glows } of found) {
      if (glows) {
        const at = poseOf(glows, part);
        props.glow(at.x, at.y, SHAPES[glows.kind].reach * 1.6, [1, 0.6, 0.24], 0.8 * much);
      }
      if (lamp) {
        const at = poseOf(lamp, part);
        circle(props, at.x, at.y, world.kit.flares, 2.5, 0.3 * much);
        props.glow(at.x, at.y, 90, [1, 0.6, 0.24], 0.8 * much);
      }
      if (!knot) continue;
      const at = poseOf(knot, part);
      props.glow(at.x, at.y, 60, [1, 0.6, 0.24], 0.9 * much);
    }
  }

  /** `away` is while the glass that hangs is lifted out of sight. */
  draw(props: Props, world: World, part: number, pointer: Point | null, calm: boolean, away: boolean): void {
    const flare = this.flare(calm);
    if (flare > 0) burnerGlow(props, flare, world.kit.burners);
    if (pointer && world.fire === 'bolt' && !world.run.over && !world.steel.left) this.target(props, world, part, pointer, calm);
    for (const g of world.glass) if (g.hot) { const at = poseOf(g, part); props.glow(at.x, at.y, SHAPES[g.kind].reach * 2.1, [1, 0.3, 0.05], 0.75); }
    this.tails.drawFlames(props);
    this.trail.draw(props);
    this.rounds.draw(props, calm);
    drawShocks(props, world, part, calm);
    drawRinging(props, world, part, calm, away);
    this.flares.draw(props, part);
    this.rockets.draw(props, world, part);
    this.foam.draw(props);
    this.shots.draw(props, world, part);
    const big = world.kit.fireball ? 1.6 : 1;
    for (const b of world.bolts) {
      const now = b.flown - 1 + part, [x, y] = headOf(b, now);
      for (let i = 0; i < 4; i++) props.streak(...headOf(b, now - (STREAK * (i + 1)) / 4), x, y, (15 - i * 2.5) * big, COLOUR.flame, 0.75);
      props.glow(x, y, 120 * big, COLOUR.flame, 0.9);
      props.glow(x, y, 30 * big, [1, 0.85, 0.6], 2.2);
    }
    this.sparks.draw(props);
    const kept = world.run.helping?.kept;
    if (kept) props.glow(...kept, 60, [1, 0.6, 0.24], 0.9);
    if (!pointer) return;
    if (world.steel.left) return drawAimed(props, world, ...pointer);
    drawPointer(props, world.fire, ...pointer, this.burns(world), flare);
  }
}

/** Every burner blazes up at once, lit or not. */
function burnerGlow(props: Props, flare: number, burners: number): void {
  for (let i = 0; i < burners; i++) {
    const y = BURNERS.lowest - i * BURNERS.apart;
    props.glow(BURNERS.x, y - 14, 150, COLOUR.flame, 0.9 * flare);
    props.flame(BURNERS.x, y + 8, 30 + 38 * flare, i * 2.3, Math.min(1, flare * 1.6));
  }
}
