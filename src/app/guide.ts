import { PANES } from '../data/panes.ts';
import { FLOOR, HAMMER_LINE, PLAY, ROSE } from '../data/room.ts';
import { ropePath } from '../draw/pose.ts';
import type { Props } from '../draw/props.ts';
import type { View } from '../draw/view.ts';
import { SHAPES } from '../rules/moving/shape.ts';
import { burns } from '../rules/hanging/ropes.ts';
import { canSet } from '../rules/unlocking/panes.ts';
import type { Glass, Point, Rope, RuleEvent, World } from '../rules/world.ts';
import type { Broom } from './broom.ts';
import type { Game } from './game.ts';
import type { Loop } from './loop.ts';
import { Words, type Side, type Word } from './words.ts';

/** The rake's own pull after a run: when the first one comes and how far apart they are, how long one takes, and from where to where. */
const PULLS = { first: 0.55, every: 3.6, takes: 1.05, from: 1080, to: 1760 } as const;
/** The rake is near the furnace from here on, and the door lifts for it. */
const NEAR = 1330;

/** Shows the player what to do next. The words and the rake's own pull are there only until the player has done it once. */
export class Guide {
  private words = new Words();
  private game: Game;
  private rope: Rope | null = null;
  private lying: Glass | null = null;
  /** Seconds into the rake's own pull, or null while it makes none, and seconds until the next. */
  private pull: number | null = null;
  private wait: number = PULLS.first;
  private ran: Loop['phase'] = 'start';

  constructor(game: Game) { this.game = game; }

  /** These words are still to be said. */
  private wants(word: Word): boolean {
    const { kept } = this.game;
    return word === 'sweep' ? !kept.swept : word === 'choose' ? !kept.panes.length : !kept.told.includes(word);
  }

  hear(events: RuleEvent[]): void {
    for (const e of events) {
      if (e.type === 'parted' && e.burnt) this.game.told('burn');
      if (e.type === 'swung' && e.struck.length) this.game.told('swing');
    }
  }

  /** The furnace door is wanted open: glass is pushed at it. */
  opens(broom: Broom | null): boolean { return !!broom && (broom.heap.flare > 0.15 || (broom.heap.back !== null && (!broom.shows || broom.heap.back > NEAR))); }

  /** `holds` is while the player has the rake in hand, or is about to: the pointer is over the floor. */
  advance(seconds: number, loop: Loop, broom: Broom | null, holds: boolean, atWindow: boolean, calm: boolean): void {
    if (loop.phase !== this.ran) {
      this.ran = loop.phase;
      this.pull = null;
      this.wait = PULLS.first;
    }
    if (!broom) return;
    const may = loop.phase === 'over' && broom.pays && !broom.done && this.wants('sweep') && !holds && !atWindow && !calm;
    if (!may) {
      if (this.pull !== null && broom.shows) broom.release();
      this.pull = null;
      return;
    }
    if (this.pull === null) {
      if ((this.wait -= seconds) > 0) return;
      this.pull = 0;
      broom.begin(PULLS.from, true);
    }
    this.pull += seconds;
    const k = Math.min(1, this.pull / PULLS.takes);
    broom.move(PULLS.from + (PULLS.to - PULLS.from) * k * k * (3 - 2 * k));
    if (k < 1) return;
    broom.release();
    this.pull = null;
    this.wait = PULLS.every - PULLS.takes;
  }

  /** What is to be said now, and where in the room. */
  private say(loop: Loop, broom: Broom | null, atWindow: boolean): [Word, Point, Side?] | null {
    const { world, kept } = this.game;
    const pays = PANES.some(p => canSet(kept, p));
    if (atWindow) return pays && this.wants('choose') ? ['choose', [ROSE.x, ROSE.y], 'top'] : null;
    if (loop.phase === 'over' && this.wants('sweep') && broom?.pays && !broom.done) return ['sweep', [1900, FLOOR - 128]];
    if (loop.between) return pays && !this.game.isNew && this.wants('window') ? ['window', [ROSE.x + ROSE.r * 1.1, ROSE.y], 'beside'] : null;
    if (loop.phase !== 'run' || world.run.over) return null;
    if (this.wants('burn')) {
      if (!this.rope || !world.ropes.includes(this.rope)) this.rope = choose(world);
      if (!this.rope) return null;
      const on = this.rope.b.on as Glass;
      return ['burn', [on.x, on.y + SHAPES[on.kind].reach + 66], 'under'];
    }
    if (!this.wants('swing')) return null;
    if (!this.lying || !world.glass.includes(this.lying)) this.lying = world.glass.find(g => g.free && g.piece !== null && g.onFloor && g.y > HAMMER_LINE && Math.hypot(g.vx, g.vy) < 160) ?? null;
    return this.lying && ['swing', [this.lying.x, this.lying.y - 90]];
  }

  show(loop: Loop, broom: Broom | null, atWindow: boolean, view: View, touches: boolean): void {
    const said = this.say(loop, broom, atWindow);
    this.words.show(said?.[0] ?? null, said && (said[2] === 'top' ? [innerWidth / 2, 12] : onPage(view, said[1])), touches, said?.[2]);
    const out = document.querySelector<HTMLElement>('#pile')!, worth = Math.floor(this.game.floor), on = (loop.phase === 'over' || loop.phase === 'start') && !atWindow && worth > 0;
    out.classList.toggle('on', on);
    if (!on) return;
    const [x, y] = onPage(view, [Math.min(PLAY.width - 330, (broom?.heap.back ?? 260) + 330), FLOOR - 62]);
    out.textContent = `${worth} glass`;
    out.style.left = `${x}px`;
    out.style.top = `${y}px`;
  }

  /** The rope that the words are about glows, and with reduced motion an arrow on the floor points to the door. */
  draw(props: Props, loop: Loop, broom: Broom | null, part: number, seconds: number, calm: boolean): void {
    if (loop.phase === 'run' && this.rope && this.wants('burn')) {
      const path = ropePath(this.rope, part), much = calm ? 0.8 : 0.6 + 0.35 * Math.sin(seconds * 5);
      for (let i = 1; i < path.length; i++) props.streak(...path[i - 1]!, ...path[i]!, 11, [1, 0.6, 0.24], much);
      props.glow(...middle(this.rope), 60, [1, 0.6, 0.24], much);
    }
    if (!calm || loop.phase !== 'over' || !broom?.pays || broom.done || !this.wants('sweep')) return;
    const y = FLOOR - 40, tip = 1980;
    for (const [x0, y0] of [[1240, y], [tip - 70, y - 44], [tip - 70, y + 44]] as const) props.streak(x0, y0, tip, y, 12, [1, 0.6, 0.24], 1.1);
  }
}

const middle = (r: Rope): Point => { const p = ropePath(r, 1), [a, b] = [p.at(-2)!, p.at(-1)!]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };

/** The rope with the most free space round it, of those that hold one piece with nothing under it. */
function choose({ ropes, glass }: World): Rope | null {
  const single = ropes.filter(burns).filter(r => glass.includes(r.b.on as Glass) && !r.a.on && !r.over.length && !ropes.some(o => o !== r && (o.a.on === r.b.on || o.b.on === r.b.on)));
  const space = (r: Rope) => Math.min(500, ...glass.filter(g => g !== r.b.on).map(g => Math.abs(g.x - r.b.on!.x) - SHAPES[g.kind].reach), ...ropes.filter(o => o !== r).map(o => Math.abs(middle(o)[0] - middle(r)[0])));
  return single.sort((a, b) => space(b) - space(a))[0] ?? ropes.find(r => burns(r) && glass.includes(r.b.on as Glass)) ?? null;
}

const onPage = ({ scale, x, y, width, height }: View, at: Point): [number, number] => [((at[0] * scale + x) / width) * innerWidth, ((at[1] * scale + y) / height) * innerHeight];
