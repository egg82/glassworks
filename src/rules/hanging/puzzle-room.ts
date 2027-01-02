import { AS_CRYSTAL, CRYSTAL } from '../../data/crystal.ts';
import { GLASS, type GlassClass, type KindName } from '../../data/glass.ts';
import type { Kit } from '../../data/kit.ts';
import { HAMMER_LINE, PLAY } from '../../data/room.ts';
import { PEGS } from '../../data/pegs.ts';
import { ROOM } from '../../data/rooms.ts';
import { placeCrossbow } from '../acting/crossbow.ts';
import { sheetOf } from '../breaking/flat.ts';
import { SHAPES } from '../moving/shape.ts';
import { move } from '../moving/step.ts';
import { pick, roll, shuffled, type Dice } from '../random.ts';
import { hang } from '../run.ts';
import { emptyWorld, type World } from '../world.ts';
import { dealColours } from './colours.ts';
import { BIG, bigsOf, broughtKinds, count, hasThick, hasTwo, kindsFor, setsFor, type Newcomer } from './newcomers.ts';
import { hasPlace, placeAnvils } from './place-anvil.ts';
import { dealCups } from './place-cups.ts';
import { colourPale, placeCrystal } from './place-crystal.ts';
import { bottlesFit, looseIn, placeFizz } from './place-fizz.ts';
import { placeFlakes } from './place-flakes.ts';
import { placeMilk } from './place-milk.ts';
import { placePegs } from './place-pegs.ts';
import { placeRockets } from './place-rockets.ts';
import { placeSpikes } from './place-spikes.ts';
import type { SetName, Slot } from './set-piece.ts';
import { SET_PIECES } from './sets.ts';
import { guestOf, leadOf, ledBy, type Lead } from './turns.ts';
import { roomFor } from './widths.ts';

/** What the rooms before this one leave to it: what they still owe the player, the set pieces that the last was hung from, all that hung in it, the big ones of the last rooms that had one, latest first, who has led in this round, latest first, and how many rooms have hung without a crate since the last one. */
export interface Before { owes: readonly Newcomer[]; sets: readonly string[]; hung?: readonly string[]; bigs?: readonly string[]; led?: readonly Lead[]; uncrated?: number }
const NOTHING: Before = { owes: [], sets: [] };

/** A room is tried this often with a way to hang that is owed, then as often with only the glass that is, then without any of it, and in the end with fewer pegs than there should be. */
const TRIES = 150;
/** The first of these look for a place over a row of glass for an anvil, and the others for any place. It is slow to look, and a small room may have no row. */
const TOWER_TRIES = 15;
/** A room hangs this many steps before anybody sees it, to be sure that nothing in it touches. */
const SETTLE_STEPS = 225;
/** How often in that time the pegs' places are looked for again. */
const LOOK_EVERY = 50;
/** How many of those steps are one bit of the work. */
const BIT = 5;

/** Every choice of these set pieces with the right number of pieces, the big ones and the two beside each among them. */
function mixes(kit: Kit, bigs: readonly SetName[], puzzles: SetName[], from = 0, so: SetName[] = []): SetName[][] {
  const { sets, pieces } = kit, all = [...so, ...bigs], n = count(all, kit), here = so.length >= sets[0] && n >= pieces[0] && n <= pieces[1] ? [all] : [];
  if (so.length === sets[1]) return here;
  return [...here, ...puzzles.flatMap((s, i) => (i < from || !hasPlaceFor(so, s) ? [] : mixes(kit, bigs, puzzles, i, [...so, s])))];
}

/** Not too many of one, and none that keeps pegs off beside one that must be the only such. */
function hasPlaceFor(sets: readonly SetName[], one: SetName): boolean {
  const beside = [...sets, one].map(s => SET_PIECES[s]).filter(s => s.pegsBesideIt);
  return sets.filter(s => s === one).length < (SET_PIECES[one].most ?? ROOM.alike) && (beside.length < 2 || !beside.some(s => s.pegsBesideIt === 'only'));
}

/** Thick glass can go somewhere in it. */
const takesThick = (s: SetName) => SET_PIECES[s].slots.some(([takes]) => takes === 'thick' || takes === 'any');
const alike = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();

/** Whether a room is sure of one of so `many` things that panes brought. */
const bringsOne = (dice: Dice, many: number): boolean => many > 0 && roll(dice) < ROOM.oftenBrought[Math.min(many, ROOM.oftenBrought.length) - 1]!;

/** How many ways to hang china are in it. */
const chinaIn = (sets: readonly SetName[]): number => sets.filter(s => SET_PIECES[s].china).length;
/** The same, and the ways to hang corked bottles or a crate. */
const newIn = (sets: readonly SetName[]): number => chinaIn(sets) + sets.filter(s => SET_PIECES[s].fizz || SET_PIECES[s].crate).length;

/** Those of them that have a place for thick glass, if the room has any, and that it is wide enough for, or all of those if it is for none. Of these, the ones with the most ways to hang china or corked bottles, in a room of theirs. */
function fitting(kit: Kit, every: SetName[][]): SetName[][] {
  const all = every.filter(m => !hasThick(kit) || m.some(takesThick)), fit = all.filter(roomFor(kit)), may = fit.length ? fit : all, most = Math.max(0, ...may.map(newIn));
  return most ? may.filter(m => newIn(m) === most) : may;
}

/** What a room is chosen from: never what the last one was hung from, if there is anything else. One of the set pieces that are `owed` is in it. If none can be, whether something that a pane brought hangs there is rolled first. */
function choicesFor(dice: Dice, kit: Kit, bigs: readonly SetName[], owed: readonly Newcomer[], last: readonly string[], without: readonly Newcomer[] = []): SetName[][] {
  const here = setsFor(kit).filter(s => !without.includes(s)), every = fitting(kit, mixes(kit, bigs, here)), others = every.filter(m => !alike(m, last)), all = others.length ? others : every;
  const brought = here.filter(s => SET_PIECES[s].after), owing = all.filter(m => m.some(s => !bigs.includes(s) && owed.includes(s)));
  if (owing.length) return owing;
  if (!brought.length) return all;
  const has = bringsOne(dice, brought.length), one = pick(dice, brought);
  const wanted = all.filter(m => (has ? m.includes(one) : !m.some(s => brought.includes(s))));
  return wanted.length ? wanted : all;
}

/** Those of them with a tower for the anvil, or all if none has. */
function withTower(all: SetName[][]): SetName[][] {
  const some = all.filter(m => m.some(s => SET_PIECES[s].tower));
  return some.length ? some : all;
}

/** Deals glass to every place in the room: thick and middle in their shares, thin for the rest, and two middle pieces low down. A kind that a pane brought that `hung` in the last room rests in this one, while there is another that fits. Null if it has no place for glass that must be there. Cups that are the `guests` get what places are left. */
function deal(dice: Dice, sets: readonly SetName[], kit: Kit, owed: readonly Newcomer[], without: readonly Newcomer[], hung: readonly string[], guests: Kit): Slot[][] | null {
  const slots = sets.map(s => SET_PIECES[s].slots.map(([takes, mayHangLow]) => ({ takes, mayHangLow, without: SET_PIECES[s].without ?? [], low: false, kind: 'bulb' as Slot['kind'] }))), all = shuffled(dice, slots.flat());
  const classes = new Map<Slot, GlassClass>(all.filter(s => s.takes === 'thick').map(s => [s, 'thick']));
  const give = (c: GlassClass, many: number, may: (s: Slot) => boolean) => {
    const wanted = many - [...classes.values()].filter(k => k === c).length;
    for (const s of all.filter(s => !classes.has(s) && may(s)).slice(0, Math.max(0, wanted))) classes.set(s, c);
  };
  if (hasThick(kit) && !classes.size) {
    // the one place for thick glass must not go to a low piece
    const place = all.find(s => s.takes === 'any' && !s.mayHangLow) ?? all.find(s => s.takes === 'any');
    if (!place) return null;
    classes.set(place, 'thick');
  }
  for (const s of all.filter(s => s.mayHangLow && !classes.has(s)).slice(0, Math.min(ROOM.lowPieces, Math.ceil(all.length / ROOM.onePerLow)))) { classes.set(s, 'middle'); s.low = true; }
  if (hasThick(kit)) give('thick', Math.round(kit.thick * all.length), s => s.takes === 'any');
  give('middle', Math.round(ROOM.middle * all.length), s => s.takes !== 'thin');
  const classOf = (s: Slot) => classes.get(s) ?? 'thin', every = kindsFor(kit).filter(k => !without.includes(k)), brought = broughtKinds(kit).filter(k => !without.includes(k));
  const rest = brought.filter(k => hung.includes(k) && !owed.includes(k)), kinds = rest.length < brought.length ? every.filter(k => !rest.includes(k)) : every;
  const fits = (k: KindName, s: Slot) => GLASS[k].class === classOf(s) && !s.without.includes(k);
  const another = (k: KindName) => !GLASS[k].alone || all.every(s => s.kind !== k);
  for (const s of all) {
    const may = kinds.filter(k => fits(k, s) && another(k));
    s.kind = pick(dice, may.length ? may : every.filter(k => fits(k, s) && another(k)));
  }
  // a place that one of these has got goes to nothing else
  const promised = new Set<Slot>();
  const promise = (k: KindName) => {
    const place = all.find(s => fits(k, s) && !promised.has(s) && (s.kind === k || another(k)));
    if (!place) return false;
    place.kind = k;
    promised.add(place);
    return true;
  };
  if (owed.includes('balls') && !promise('jar')) return null;
  if (kit.rockets && !promise('bottle') && owed.includes('rockets')) return null;
  const come = kinds.filter(k => owed.includes(k)), placed = come.filter(promise);
  if (come.length && !placed.length && !sets.some(s => owed.includes(s))) return null;
  const fresh = brought.filter(k => kinds.includes(k));
  if (!come.length && fresh.length && bringsOne(dice, brought.length)) promise(pick(dice, fresh));
  if (kit.flares && !hangLamps(dice, all.filter(s => fits('oilLamp', s) && !promised.has(s)), owed.includes('oilLamp'))) return null;
  if (kit.china) {
    for (const s of dealCups(all.filter(s => fits('chinaCup', s) && !promised.has(s) && s.kind !== 'oilLamp'))) promised.add(s);
    if (!chinaIn(sets) && all.every(s => s.kind !== 'chinaCup')) return null;
  }
  const left = all.filter(s => !promised.has(s));
  if (kit.crystal && !keepPlain(dice, kit.crystal, left, fits)) return null;
  // a guest throws none of the room's dice, and nothing waits for it
  if (guests.crystal) keepPlain({ ...dice }, guests.crystal, left.filter(s => s.kind !== 'oilLamp'), fits);
  if (guests.china) {
    const mayBeCup = (s: Slot) => fits('chinaCup', s) && s.kind !== 'oilLamp', plain = left.filter(s => AS_CRYSTAL[s.kind]);
    // what the crystal needs stays plain, and best where no cup can hang
    const kept = [...plain.filter(s => !mayBeCup(s)), ...plain.filter(mayBeCup)].slice(0, kit.crystal);
    dealCups(left.filter(s => mayBeCup(s) && !kept.includes(s)));
  }
  return slots;
}

/** Deals plain glass, which can be hung as crystal, to more of the places that are promised to nothing, until so many have it. Whether enough do. */
function keepPlain(dice: Dice, many: number, places: Slot[], fits: (k: KindName, s: Slot) => boolean): boolean {
  const plain = Object.keys(AS_CRYSTAL) as KindName[], has = () => places.filter(s => AS_CRYSTAL[s.kind]).length;
  for (const s of places.filter(p => !AS_CRYSTAL[p.kind])) {
    const may = plain.filter(k => fits(k, s));
    if (may.length && has() < many) s.kind = pick(dice, may);
  }
  return has() >= CRYSTAL.fewest;
}

/** Puts oil lamps in some of the places for them: at least one if that is owed, and never more than two. Whether what is owed is there. */
function hangLamps(dice: Dice, places: Slot[], owed: boolean): boolean {
  const many = owed || roll(dice) < ROOM.lamps ? (roll(dice) < ROOM.twoLamps ? 2 : 1) : 0;
  for (const s of places.slice(0, many)) s.kind = 'oilLamp';
  return !owed || places.length > 0;
}

/** A set piece that wants an end goes to the nearer end of the row, so that the wall it leaves the pegs is in one stretch. */
function toAnEnd(sets: SetName[]): SetName[] {
  const i = sets.findIndex(s => SET_PIECES[s].pegsBesideIt);
  if (i < 0) return sets;
  const one = sets[i]!, rest = sets.filter((_, k) => k !== i);
  return i < sets.length / 2 ? [one, ...rest] : [...rest, one];
}

/** Hangs one choice of set pieces side by side, with the space left over shared out between them. Returns where no peg may stand, or null if they don't fit. */
function rig(w: World, choices: SetName[][], kit: Kit, owed: readonly Newcomer[], without: readonly Newcomer[], hung: readonly string[], guests: Kit): [number, number][] | null {
  const order = shuffled(w.dice, pick(w.dice, choices)), sets = kit.pegs ? toAnEnd(order) : order, slots = deal(w.dice, sets, kit, owed, without, hung, guests);
  if (!slots) return null;
  const laid = sets.map((s, i) => SET_PIECES[s].lay(w.dice, slots[i]!));
  const spare = PLAY.width - laid.reduce((t, l) => t + l.width, 0) - ROOM.apart * (laid.length + 1);
  if (spare < 0) return null;
  const shares = Array.from({ length: laid.length + 1 }, () => 0.3 + roll(w.dice)), all = shares.reduce((a, b) => a + b);
  const noPegs: [number, number][] = [];
  w.sets = sets;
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
function mayHavePegs(w: World, noPegs: [number, number][], least: number): boolean {
  const may = placePegs(w, noPegs, least);
  w.pegs = [];
  return may;
}

/** Nothing touches, nothing snaps, and nothing hangs in reach of the hammer. Gives up early once the pegs have lost their places. */
function* hangsWell(w: World, noPegs: [number, number][], leastPegs: number): Generator<void, boolean> {
  for (let i = 0; i < SETTLE_STEPS; i++) {
    if (i % BIT === 0) yield;
    move(w);
    if (leastPegs && i % LOOK_EVERY === LOOK_EVERY - 1 && !mayHavePegs(w, noPegs, leastPegs)) return false;
    if (w.touching.length || w.glass.some(g => g.free || g.y + Math.cos(g.a) * SHAPES[g.kind].foot > HAMMER_LINE - ROOM.aboveLine)) return false;
  }
  return true;
}

/** Puts steel balls in some of the jars, and in one at least where that is owed, or where the jar hangs for their sake alone. */
function fillJars({ glass, dice, kit }: World, owed: boolean): void {
  if (!kit.balls) return;
  const jars = glass.filter(g => g.kind === 'jar'), some = jars.filter(() => roll(dice) < kit.ballJars);
  for (const jar of (owed || !kit.thick) && jars.length && !some.length ? [pick(dice, jars)] : some) jar.balls = true;
}

/** Which big one a room has, if the kit hangs any: a showpiece or the first of all if the room owes that, and after that any, but never the same three times running while there is another. It is drawn apart from the room's own dice, so that nothing else in the room hangs on it. */
function bigOne(seed: number, kit: Kit, owes: readonly Newcomer[], [last, before]: readonly string[]): SetName | null {
  const all = bigsOf(kit), first = all.find(b => SET_PIECES[b].showpiece && owes.includes(b)) ?? all[0];
  if (!first || owes.includes(first) || all.length === 1) return first ?? null;
  return pick({ state: seed ^ 0x51ed270b }, all.filter(b => b !== last || b !== before));
}

/** A second big one takes the place of some of the pieces. */
const withLess = (kit: Kit): Kit => ({ ...kit, pieces: [Math.max(0, kit.pieces[0] - ROOM.forSecondBig), kit.pieces[1]] });

/** A second big one beside it, now and then, and for sure where that is owed. It is drawn apart too. */
function besideBig(seed: number, kit: Kit, owes: readonly Newcomer[], big: SetName | null): SetName[] {
  const others = bigsOf(kit).filter(b => b !== big), dice = { state: seed ^ 0x2c1b3c6d };
  return big && hasTwo(kit) && others.length && (roll(dice) < ROOM.twoBig || owes.includes('twoBig')) ? [big, pick(dice, others)] : big ? [big] : [];
}

/** A room of puzzles from a seed. `clockRuns` starts the run at once, as every room but the first does. */
export function puzzleRoom(seed: number, kit: Kit, clockRuns = false, before = NOTHING): World {
  const bits = roomInBits(seed, kit, clockRuns, before);
  for (;;) {
    const bit = bits.next();
    if (bit.done) return bit.value;
  }
}

/** The same room, hung a bit at a time. */
export function* roomInBits(seed: number, kit: Kit, clockRuns = false, { owes: all, sets: last, hung = [], bigs = [], led = [], uncrated = Infinity }: Before = NOTHING): Generator<void, World> {
  const big = bigOne(seed, kit, all, bigs), owes = all.filter(n => n === big || !BIG.some(b => b === n));
  const w = emptyWorld(seed, kit);
  w.leads = leadOf(seed, kit, owes, led);
  // most rooms have none, as it takes the space of racks and knots
  const here = { ...ledBy(kit, w.leads), ...(uncrated < ROOM.uncrated && { crate: 0 }) }, guests = ledBy(kit, guestOf(seed, kit, w.leads));
  let giants = besideBig(seed, here, owes, big), owed = owes, without: readonly Newcomer[] = [], choices = giants.length > 1 ? choicesFor(w.dice, withLess(here), giants, owed, last).filter(roomFor(here)) : [];
  // where two fit only with the narrowest glass, or not at all, there is one
  if (!choices.length) {
    giants = giants.slice(0, 1);
    choices = choicesFor(w.dice, here, giants, owed, last);
  }
  if (here.anvil) choices = withTower(choices);
  for (let i = 0; i < 4 * TRIES; i++) {
    // one peg will do in a room that owes something, rather than that it hangs late
    const needsPegs = i < 3 * TRIES, leastPegs = !needsPegs ? 0 : i >= TRIES / 3 && i < TRIES && owes.some(n => n in SET_PIECES) ? 1 : PEGS.least;
    yield;
    if (i && i % TRIES === 0) {
      giants = giants.slice(0, 1);
      without = i === TRIES ? owes.filter(n => n in SET_PIECES) : owes.filter(n => n !== 'jar');
      owed = owed.filter(n => !without.includes(n));
      choices = needsPegs ? choicesFor(w.dice, here, giants, owed, last, without) : fitting(here, mixes(here, giants, setsFor(here)));
    }
    Object.assign(w, { glass: [], ropes: [], joints: [], knots: [], racks: [], pegs: [] });
    const noPegs = rig(w, choices, needsPegs ? here : { ...here, crystal: 0 }, owed, without, hung, guests);
    // it is looked for again at the end, as a peg can have got its place
    const anvilFits = () => !here.anvil || !needsPegs || hasPlace(w, seed, i < TOWER_TRIES);
    const fizzFits = () => !here.fizz || !needsPegs || bottlesFit(w, seed, owed, looseIn(w, here));
    if (noPegs && !(anvilFits() && fizzFits())) continue;
    if (noPegs && mayHavePegs(w, noPegs, leastPegs) && (yield* hangsWell(w, noPegs, leastPegs)) && placePegs(w, noPegs, leastPegs) && anvilFits() && fizzFits()) break;
  }
  // each takes the place of other glass, and the one that leads does so first
  if (here.fizz) placeFizz(w, seed, owed, looseIn(w, here));
  const rings = placeCrystal(w, here.crystal || guests.crystal);
  if (guests.fizz) placeFizz(w, seed, owed, 1);
  dealColours(w, owes);
  fillJars(w, owes.includes('balls'));
  placeSpikes(w);
  placeRockets(w, owes);
  if (rings) colourPale(w);
  else placeMilk(w, seed, owes, hung);
  placeFlakes(w, seed, owes.includes('flake'));
  const anvils = here.anvil || Math.min(1, guests.anvil);
  if (anvils) placeAnvils(w, seed, anvils);
  // last, as it counts all the ropes there are
  placeCrossbow(w);
  for (const g of w.glass) if (GLASS[g.kind].flat) sheetOf(g);
  for (const m of [...w.glass, ...w.racks]) m.vx = m.vy = m.w = 0;
  w.step = 0;
  hang(w, clockRuns);
  w.events = [];
  return w;
}
