/** Hears what the rules report and plays it. */

import { GLASS } from '../data/glass.ts';
import { BURNERS } from '../data/room.ts';
import { CROSSBOW } from '../data/crossbow.ts';
import type { CrossbowEvent } from '../rules/acting/crossbow.ts';
import type { RuleEvent } from '../rules/events.ts';
import type { World } from '../rules/world.ts';
import { bang, clack, crack, hit, knock, pop, snap, snapGlass, splat, swish, thump } from './blows.ts';
import { breath, cough, lastBreath, splash, whoomp } from './flame.ts';
import { PaneSounds } from './panes.ts';
import { Pile } from './pile.ts';
import { panAt } from './place.ts';
import { arrives, groans, ropesRun } from './scenes.ts';
import { Smashes } from './smashes.ts';
import { cup, goldGoes, hurl, onGlass, onStone, relit, spill } from './steel.ts';
import { Voices } from './voices.ts';

/** Ropes that part within this many seconds of the one before climb together. */
const TOGETHER = 1;
/** Flat glass is heard as a bottle where it is holed and as a jar where it is torn. So are its plates: from this area up they are heard, and from that one as the jar. */
const SMALL = GLASS.bottle.weight, GREAT = GLASS.jar.weight, PLATE = { heard: 2500, great: 16000 } as const;

export class Sound {
  /** Plays one of the sounds of a change of scene. */
  scene(play: (voices: Voices) => void): void { play(this.voices); }
  private voices = new Voices();
  private smashes = new Smashes(this.voices);
  private pile = new Pile(this.voices);
  readonly panes = new PaneSounds(this.voices);
  private parted = 0;
  private sinceParted = Infinity;
  /** How far a stroke went since the last frame, and how fast it goes. */
  private drawn = 0;
  private speed = 0;
  /** There were steel balls to throw when the last frame was drawn. */
  private steel = false;

  /** Call on a press: a browser lets no sound start before one. */
  wake(): void { this.voices.wake(); }

  mute(on: boolean): void { this.voices.mute(on); }

  /** Levels as the player sets them, from 0 to 100. They are squared, so that half way sounds like half. */
  level(all: number, glass: number, room: number): void {
    const of = (v: number) => (v / 100) ** 2;
    this.voices.level({ all: of(all), glass: of(glass), room: of(room) });
  }

  /** One clink, to hear how loud glass is. */
  clink(): void { onGlass(this.voices, 1400, 0); }

  pause(on: boolean): void { this.voices.pause(on); }

  /** The furnace's roar. It falls away faster than the fire does, so the guttering is heard as a sputter. */
  roar(burning: number): void { this.voices.fireAt(.07 * burning ** 2, 150 + 260 * burning); }

  get muted(): boolean { return this.voices.muted; }

  /** `head` is how big the hammer's head is, from the kit. */
  hear(events: RuleEvent[], head = 1): void {
    for (const event of events) {
      this.one(event, head);
      if (event.type === 'shot' || event.type === 'stopped' || event.type === 'loaded' || event.type === 'cut') this.crossbow(event);
      if (event.type === 'helped') ropesRun(this.voices, .7, true);
      if (event.type === 'caught') arrives(this.voices);
      if (event.type === 'fizzes') this.fizz(panAt(event.glass.x));
      if (event.type === 'rocketUp' || event.type === 'rocketBurst') this.rocket(event.type === 'rocketUp', panAt(event.rocket.x));
    }
  }

  /** Borrowed until somebody has listened: a ball's rush as one leaves, and a flake's pop and a missed bolt's embers as it bursts. */
  private rocket(leaves: boolean, pan: number): void {
    if (leaves) return hurl(this.voices, pan);
    pop(this.voices, 1, pan);
    splash(this.voices, pan);
  }

  /** Borrowed until somebody has listened: a flake's pop for the cork, and a ball's rush with a splash for the foam. */
  private fizz(pan: number): void {
    pop(this.voices, 1, pan);
    hurl(this.voices, pan);
    splat(this.voices, pan);
  }

  /** Borrowed too: a rope's snap and a ball's rush as it shoots, steel on brick or on glass as the bolt stops, and a small clack as the next one is in. */
  private crossbow(event: CrossbowEvent): void {
    const pan = panAt(CROSSBOW.x);
    if (event.type === 'loaded') return clack(this.voices, pan);
    if (event.type === 'cut') return snap(this.voices, 1, panAt(event.x));
    if (event.type === 'stopped') return event.on ? onGlass(this.voices, 1400, panAt(event.shot.x)) : onStone(this.voices, 900, panAt(event.shot.x), false);
    snap(this.voices, 1, pan);
    hurl(this.voices, pan);
  }

  frame(dt: number): void {
    this.sinceParted += dt;
    this.pile.frame(dt);
    this.stroke(dt);
  }

  /** The breath of a drawn stroke, which follows the hand. */
  private stroke(dt: number): void {
    if (!dt) return;
    this.speed += (this.drawn / dt - this.speed) * (1 - Math.exp(-dt * 25));
    this.drawn = 0;
    const v = Math.min(1, this.speed / 2600);
    this.voices.strokeAt(v > .01 ? .05 + v * .22 : 0, 260 + v * 900);
  }

  /** `count` shards came to rest around `x`. Shards are drawing's, so the page passes this across. */
  shardsLanded(count: number, x: number): void {
    for (let i = 0; i < count; i++) this.pile.land(panAt(x));
  }

  /** What was in a piece of glass splashed down at `x`, or null for nothing. */
  spilt(x: number | null): void { if (x !== null) splat(this.voices, panAt(x)); }

  /** An empty iron frame met the floor this fast. It is drawing's too. */
  ironLands(speed: number, x: number): void { if (speed > 90) onStone(this.voices, speed, panAt(x), true); }

  /** `cupped` steel balls dropped into the burners' places this frame. The burners are heard when they come back, if the fire still burns. */
  balls({ steel, run }: World, cupped: number): void {
    const pan = panAt(BURNERS.x);
    for (let i = 0; i < cupped; i++) cup(this.voices, pan);
    if (this.steel && !steel.left && !run.out && !run.over) relit(this.voices, pan);
    this.steel = steel.left > 0;
  }

  private one(event: RuleEvent, head: number): void {
    const voices = this.voices;
    switch (event.type) {
      case 'parted':
        if (event.burnt) this.snapped(event.x);
        break;
      case 'swung':
        if (event.struck.length) hit(voices, panAt(event.x), head);
        else swish(voices);
        break;
      case 'cracked':
      case 'going':
        if (!GLASS[event.glass.kind].goesOff) crack(voices, panAt(event.glass.x), GLASS[event.glass.kind].class === 'thick');
        break;
      case 'shattered':
        this.shattered(event);
        break;
      case 'struck':
        this.smashes.play(event.blow.of === 'thick' ? GREAT : SMALL, 1, panAt(event.blow.x), event.blow.speed);
        break;
      case 'plateBurst':
        if (event.plate.area > PLATE.heard) this.smashes.play(event.plate.area > PLATE.great ? GREAT : SMALL, 1, panAt(event.x), 500 + event.plate.vy * .4);
        break;
      case 'land':
        thump(voices, Math.min(1, event.speed / 1900), panAt(event.x));
        break;
      case 'knock':
        if (event.b?.steel) onGlass(voices, event.speed, panAt(event.x));
        else knock(voices, event.speed, panAt(event.x), event.b !== null);
        break;
      case 'thrown':
        hurl(voices, panAt(event.ball.x));
        break;
      case 'bounced':
        onStone(voices, event.speed, panAt(event.x), event.on === 'floor');
        break;
      case 'bang':
        if (!event.small) bang(voices, panAt(event.x));
        break;
      case 'fired':
        breath(voices);
        break;
      case 'drawn':
        this.drawn += Math.hypot(event.to[0] - event.from[0], event.to[1] - event.from[1]);
        break;
      case 'snapped':
        snapGlass(voices, panAt(event.x));
        break;
      case 'shed':
        snapGlass(voices, panAt(event.off.x));
        break;
      case 'gilded': return goldGoes(voices);
      case 'unpacked': return crack(voices, panAt(event.crate.x), true);
      case 'strained': return groans(voices, panAt(event.x));
      case 'freed':
        if (GLASS[event.glass.kind].into) voices.hush(.2, .4);
        break;
      case 'missed':
        splash(voices, panAt(event.x));
        break;
      case 'burst':
        whoomp(voices, panAt(event.x));
        break;
      case 'puff': return cough(voices);
      case 'fireOut':
        lastBreath(voices);
        break;
      case 'over':
        if (event.how === 'cleared') this.smashes.chord();
        break;
      case 'idle':
        voices.play('tick', .10, 1.2, panAt(event.x));
        break;
      // a bolt that lands is heard as the ropes it parts
      case 'landed':
      case 'warmed':
      case 'rackFell':
        break;
    }
  }

  private shattered({ glass, chain, blow }: Extract<RuleEvent, { type: 'shattered' }>): void {
    const { goesOff, weight, rings } = GLASS[glass.kind], pan = panAt(glass.x);
    if (goesOff) pop(this.voices, chain, pan);
    else this.smashes.play(weight, chain, pan, blow.speed);
    if (glass.balls) spill(this.voices, pan);
    if (glass.gilded === 'bright') for (const [i, high] of [1568, 2093, 2637].entries()) this.voices.chime(high, i * .06, .7, .05);
    if (rings) for (const [i, high] of [2093, 3136].entries()) this.voices.chime(high, i * .05, 1.8, .05);
  }

  private snapped(x: number): void {
    this.parted = this.sinceParted < TOGETHER ? this.parted + 1 : 1;
    this.sinceParted = 0;
    snap(this.voices, this.parted, panAt(x));
  }
}
