import { JARS_WITH_BALLS } from '../../data/balls.ts';
import { GLASS, WHOLE, type GlassClass, type KindName } from '../../data/glass.ts';
import type { Kit } from '../../data/kit.ts';
import { HAMMER_LINE, PLAY } from '../../data/room.ts';
import { ROOM } from '../../data/rooms.ts';
import { SHAPES } from '../moving/shape.ts';
import { move } from '../moving/step.ts';
import { pick, roll, shuffled, type Dice } from '../random.ts';
import { hang } from '../run.ts';
import { emptyWorld, type World } from '../world.ts';
import { dealColours } from './colours.ts';
import { placeFlakes } from './place-flakes.ts';
import { placePegs } from './place-pegs.ts';
import { placeSpikes } from './place-spikes.ts';
import { SET_PIECES, type SetName, type Slot } from './sets.ts';

const PUZZLES = (Object.keys(SET_PIECES) as SetName[]).filter(k => k !== 'still');
/** A room is tried this often with what the last pane brought, and then as often without it, as it was hung before that pane. */
const TRIES = 150;
/** A room hangs this many steps before anybody sees it, to be sure that nothing in it touches. */
const SETTLE_STEPS = 225;
/** How often in that time the pegs' places are looked for again. */
const LOOK_EVERY = 50;

/** Whether a set piece or a kind of glass has turned up, and whether it is the one that the last pane brought. */
const isIn = ({ after = 0 }: { after?: number }, kit: Kit) => after <= kit.panes;
const isNew = ({ after }: { after?: number }, kit: Kit) => after === kit.panes;

const count = (sets: readonly SetName[]) => sets.reduce((n, s) => n + SET_PIECES[s].slots.length + (SET_PIECES[s].rungs ?? 0), 0);

/** Every choice of these set pieces with the right number of pieces. The big one and the two beside it are always there. */
function mixes(kit: Kit, puzzles: SetName[], from = 0, so: SetName[] = []): SetName[][] {
  const { sets, pieces } = kit, all = [...so, 'still' as const], n = count(all), here = so.length >= sets[0] && n >= pieces[0] && n <= pieces[1] ? [all] : [];
  if (so.length === sets[1]) return here;
  return [...here, ...puzzles.flatMap((s, i) => (i < from || !hasPlaceFor(so, s) ? [] : mixes(kit, puzzles, i, [...so, s])))];
}

/** Not too many of one, and none that keeps pegs off beside one that must be the only such. */
function hasPlaceFor(sets: readonly SetName[], one: SetName): boolean {
  const beside = [...sets, one].map(s => SET_PIECES[s]).filter(s => s.pegsBesideIt);
  return sets.filter(s => s === one).length < (SET_PIECES[one].most ?? ROOM.alike) && (beside.length < 2 || !beside.some(s => s.pegsBesideIt === 'only'));
}

/** What a room is chosen from. A `fresh` room has in it what the last pane brought. In any other, whether something that a pane brought hangs there is rolled first. */
function choicesFor(dice: Dice, kit: Kit, fresh: boolean): SetName[][] {
  const here: SetName[] = PUZZLES.filter(s => isIn(SET_PIECES[s], kit)), all = mixes(kit, here), brought = here.filter(s => SET_PIECES[s].after), newest = fresh ? brought.filter(s => isNew(SET_PIECES[s], kit)) : [];
  if (!brought.length) return all;
  const { oftenBrought } = ROOM, has = roll(dice) < oftenBrought[Math.min(brought.length, oftenBrought.length) - 1]!, one = pick(dice, brought);
  const wanted = newest.length ? all.filter(m => newest.every(s => m.includes(s))) : all.filter(m => (has ? m.includes(one) : !m.some(s => brought.includes(s))));
  return wanted.length ? wanted : all;
}

/** Deals glass to every place in the room: thick and middle in their shares, thin for the rest, and two middle pieces low down. Null if it has no place for the glass that the last pane brought. */
function deal(dice: Dice, sets: readonly SetName[], kit: Kit, fresh: boolean): Slot[][] | null {
  const slots = sets.map(s => SET_PIECES[s].slots.map(([takes, mayHangLow]) => ({ takes, mayHangLow, without: SET_PIECES[s].without ?? [], low: false, kind: 'bulb' as Slot['kind'] }))), all = shuffled(dice, slots.flat());
  const classes = new Map<Slot, GlassClass>(all.filter(s => s.takes === 'thick').map(s => [s, 'thick']));
  const give = (c: GlassClass, share: number, may: (s: Slot) => boolean) => {
    const wanted = Math.round(share * all.length) - [...classes.values()].filter(k => k === c).length;
    for (const s of all.filter(s => !classes.has(s) && may(s)).slice(0, Math.max(0, wanted))) classes.set(s, c);
  };
  for (const s of all.filter(s => s.mayHangLow).slice(0, ROOM.lowPieces)) { classes.set(s, 'middle'); s.low = true; }
  give('thick', ROOM.thick, s => s.takes === 'any');
  give('middle', ROOM.middle, s => s.takes !== 'thin');
  const classOf = (s: Slot) => classes.get(s) ?? 'thin', kinds = WHOLE.filter(k => isIn(GLASS[k], kit) && !GLASS[k].oil);
  const fits = (k: KindName, s: Slot) => GLASS[k].class === classOf(s) && !s.without.includes(k);
  for (const s of all) s.kind = pick(dice, kinds.filter(k => fits(k, s)));
  // a place that one of these has got goes to nothing else
  const promised = new Set<Slot>();
  for (const k of fresh ? kinds.filter(k => isNew(GLASS[k], kit) || (kit.balls && k === 'jar')) : []) {
    const place = all.find(s => fits(k, s) && !promised.has(s));
    if (!place) return null;
    place.kind = k;
    promised.add(place);
  }
  if (kit.flares && !hangLamps(dice, all.filter(s => fits('oilLamp', s) && !promised.has(s)), fresh)) return null;
  return slots;
}

/** Puts oil lamps in some of the places for them: at least one in a fresh room, and never more than two. Whether a fresh room got one. */
function hangLamps(dice: Dice, places: Slot[], fresh: boolean): boolean {
  const many = fresh || roll(dice) < ROOM.lamps ? (roll(dice) < ROOM.twoLamps ? 2 : 1) : 0;
  for (const s of places.slice(0, many)) s.kind = 'oilLamp';
  return !fresh || places.length > 0;
}

/** A set piece that wants an end goes to the nearer end of the row, so that the wall it leaves the pegs is in one stretch. */
function toAnEnd(sets: SetName[]): SetName[] {
  const i = sets.findIndex(s => SET_PIECES[s].pegsBesideIt);
  if (i < 0) return sets;
  const one = sets[i]!, rest = sets.filter((_, k) => k !== i);
  return i < sets.length / 2 ? [one, ...rest] : [...rest, one];
}

/** Hangs one choice of set pieces side by side, with the space left over shared out between them. Returns where no peg may stand, or null if they don't fit. */
function rig(w: World, choices: SetName[][], kit: Kit, fresh: boolean): [number, number][] | null {
  const order = shuffled(w.dice, pick(w.dice, choices)), sets = kit.pegs ? toAnEnd(order) : order, slots = deal(w.dice, sets, kit, fresh);
  if (!slots) return null;
  const laid = sets.map((s, i) => SET_PIECES[s].lay(w.dice, slots[i]!));
  const spare = PLAY.width - laid.reduce((t, l) => t + l.width, 0) - ROOM.apart * (laid.length + 1);
  if (spare < 0) return null;
  const shares = Array.from({ length: laid.length + 1 }, () => 0.3 + roll(w.dice)), all = shares.reduce((a, b) => a + b);
  const noPegs: [number, number][] = [];
  let x = 0;
  laid.forEach((l, i) => {
    x += ROOM.apart + (spare * shares[i]!) / all;
    l.hang(w, x);
    if (l.noPegs) noPegs.push([x + l.noPegs[0], x + l.noPegs[1]]);
    x += l.width;
  });
  return noPegs;
}

/** Whether the pegs have places as things hang now. Settling is slow, and seldom finds places where there were none. */
function mayHavePegs(w: World, noPegs: [number, number][]): boolean {
  const may = placePegs(w, noPegs);
  w.pegs = [];
  return may;
}

/** Nothing touches, nothing snaps, and nothing hangs in reach of the hammer. Gives up early once the pegs have lost their places. */
function hangsWell(w: World, noPegs: [number, number][]): boolean {
  for (let i = 0; i < SETTLE_STEPS; i++) {
    move(w);
    if (i % LOOK_EVERY === LOOK_EVERY - 1 && !mayHavePegs(w, noPegs)) return false;
    if (w.touching.length || w.glass.some(g => g.free || g.y + Math.cos(g.a) * SHAPES[g.kind].foot > HAMMER_LINE - ROOM.aboveLine)) return false;
  }
  return true;
}

/** Puts steel balls in some of the jars, and in a fresh room in one at least. */
function fillJars({ glass, dice, kit }: World, fresh: boolean): void {
  if (!kit.balls) return;
  const jars = glass.filter(g => g.kind === 'jar'), some = jars.filter(() => roll(dice) < JARS_WITH_BALLS);
  for (const jar of fresh && jars.length && !some.length ? [pick(dice, jars)] : some) jar.balls = true;
}

/** A room of puzzles from a seed. `clockRuns` starts the run at once, as every room but the first does. `fresh` is for the first room after a pane. */
export function puzzleRoom(seed: number, kit: Kit, clockRuns = false, fresh = false): World {
  const w = emptyWorld(seed, kit);
  let turnedUp = kit, choices = choicesFor(w.dice, kit, fresh);
  for (let i = 0; i < 2 * TRIES; i++) {
    if (i === TRIES) {
      turnedUp = { ...kit, panes: Math.max(0, kit.panes - 1) };
      choices = choicesFor(w.dice, turnedUp, false);
      if (fresh) w.gaveWay = true;
    }
    Object.assign(w, { glass: [], ropes: [], joints: [], knots: [], racks: [], pegs: [] });
    const noPegs = rig(w, choices, turnedUp, fresh && turnedUp === kit);
    if (noPegs && mayHavePegs(w, noPegs) && hangsWell(w, noPegs) && placePegs(w, noPegs)) break;
  }
  dealColours(w);
  fillJars(w, fresh);
  placeSpikes(w);
  placeFlakes(w, seed, fresh);
  for (const m of [...w.glass, ...w.racks]) m.vx = m.vy = m.w = 0;
  w.step = 0;
  hang(w, clockRuns);
  w.events = [];
  return w;
}
