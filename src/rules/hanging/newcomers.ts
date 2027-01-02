import { FLAKES } from '../../data/flakes.ts';
import { GLASS, WHOLE, type KindName } from '../../data/glass.ts';
import { START, type Kit } from '../../data/kit.ts';
import { ROOM } from '../../data/rooms.ts';
import type { World } from '../world.ts';
import type { SetName } from './set-piece.ts';
import { SET_PIECES } from './sets.ts';

/** Something that panes bring into the rooms: a way to hang, a kind of glass, a jar with balls in it, a bottle of rockets, crystal, an anvil, china, corked bottles that last longer, two big ones at once, or a colour. */
export type Newcomer = SetName | KindName | 'balls' | 'rockets' | 'crystal' | 'china' | 'longFizz' | 'twoBig' | Colour;
type Colour = `colour ${number}`;
export const colourOf = (hue: number): Colour => `colour ${hue}`;

const SETS = Object.keys(SET_PIECES) as SetName[];
/** The big ones, of which a room hangs one or none. */
export const BIG = SETS.filter(k => SET_PIECES[k].big);
/** Those of them that this kit hangs. */
export const bigsOf = ({ big, showpieces }: Kit): SetName[] => BIG.filter(b => { const { showpiece } = SET_PIECES[b]; return showpiece ? showpiece <= showpieces : big; });
/** Now and then it hangs two of them in one room. */
export const hasTwo = (kit: Kit): boolean => kit.showpieces > 2;
/** The set pieces that a room is made up of. The big one hangs beside them, or doesn't. */
const PUZZLES = SETS.filter(k => !SET_PIECES[k].big);

export const count = (sets: readonly SetName[], kit: Kit): number => sets.reduce((n, s) => n + SET_PIECES[s].slots.length + (SET_PIECES[s].rungs ?? 0) + (SET_PIECES[s].crate ? kit.crate : 0), 0);
/** Whether a room has thick glass in it. Without any of its own it has one jar, once there are steel balls. */
export const hasThick = (kit: Kit): boolean => kit.thick > 0 || kit.balls > 0;

const hasCome = ({ after = 0 }: { after?: number }, kit: Kit) => after <= kit.panes;

/** The set pieces that this kit has room and glass for. */
export const setsFor = (kit: Kit): SetName[] => PUZZLES.filter(name => {
  const s = SET_PIECES[name];
  return hasCome(s, kit) && (s.china ?? 0) <= kit.china && (s.fizz ?? 0) <= kit.fizz && (s.crate ?? 0) <= kit.crate && (kit.thick > 0 || !s.slots.some(([takes]) => takes === 'thick')) && (!s.small || kit.pieces[1] <= ROOM.small)
    && count([name], kit) + Math.max(0, ...bigsOf(kit).map(b => count([b], kit))) <= kit.pieces[1];
});

/** The glass that this kit deals, without oil lamps, which are hung by themselves. */
export function kindsFor(kit: Kit): KindName[] {
  const thick: readonly KindName[] = kit.thick ? kit.thickKinds : ['jar'];
  return WHOLE.filter(k => hasCome(GLASS[k], kit) && !GLASS[k].oil && (GLASS[k].class !== 'thick' || thick.includes(k)));
}

/** Those among them that a pane brought. */
export const broughtKinds = (kit: Kit): KindName[] => kindsFor(kit).filter(k => GLASS[k].after || (kit.thick && GLASS[k].class === 'thick'));

/** Its corked bottles shoot about for longer than the first did. */
const lastsLong = (kit: Kit): boolean => kit.fizz > 0 && kit.fizzLasts > START.fizzLasts;

/** Everything a pane brings that this kit can hang. */
export const newcomersOf = (kit: Kit): Newcomer[] => [
  ...setsFor(kit).filter(s => SET_PIECES[s].after || SET_PIECES[s].china || SET_PIECES[s].fizz || SET_PIECES[s].crate), ...broughtKinds(kit),
  ...bigsOf(kit), ...(hasTwo(kit) ? ['twoBig' as const] : []), ...(kit.flares ? ['oilLamp' as const] : []), ...(kit.balls ? ['balls' as const] : []), ...(kit.rockets ? ['rockets' as const] : []), ...(kit.crystal ? ['crystal' as const] : []), ...(kit.anvil ? ['anvil' as const] : []), ...(kit.china ? ['china' as const] : []), ...(kit.fizz ? ['fizz' as const] : []), ...(lastsLong(kit) ? ['longFizz' as const] : []), ...(kit.panes >= FLAKES.after ? ['flake' as const] : []),
  ...kit.colours.filter(c => !START.colours.includes(c)).map(colourOf),
];

/** What hangs in a room, by the same names. */
export const hangsIn = ({ sets, glass, kit }: World): string[] => [...sets, ...(sets.filter(s => BIG.some(b => b === s)).length > 1 ? ['twoBig'] : []), ...glass.map(g => g.kind), ...(glass.some(g => g.balls) ? ['balls'] : []), ...(glass.some(g => g.rockets) ? ['rockets'] : []), ...(glass.some(g => GLASS[g.kind].rings) ? ['crystal'] : []), ...(glass.some(g => GLASS[g.kind].painted) ? ['china'] : []), ...(lastsLong(kit) && glass.some(g => GLASS[g.kind].corked) ? ['longFizz'] : []), ...glass.map(g => colourOf(g.hue))];
