import { SIDE } from '../../data/light.ts';
import { PLAY } from '../../data/room.ts';

export const f = (n: number) => (n < 0 ? `(${n.toFixed(4)})` : n.toFixed(4));
const TALL = SIDE.foot - SIDE.top;
/** How far the eye is from each side wall. */
export const ASIDE = TALL / (SIDE.rises + SIDE.falls);
/** The height the eye is at: where every line that runs away from the player would meet. */
export const EYE = SIDE.top + (SIDE.rises * TALL) / (SIDE.rises + SIDE.falls);

/**
 * The side walls run from the back wall towards the player. `sideAt` turns a place in the picture into a place on them: how far it is from
 * the back wall, its height as at the back wall, and how much larger things look there. Off the walls the first is below 0.
 */
export const SIDES = `
vec3 sideAt(vec2 p){
  float d=p.x<${f(PLAY.width / 2)}?-p.x:p.x-${f(PLAY.width)};if(d<0.)return vec3(-1.,p.y,1.);
  float top=${f(SIDE.top)}-d*${f(SIDE.rises)},k=1.+d*${f((SIDE.rises + SIDE.falls) / TALL)};
  return vec3(${f(SIDE.near)}*(1.-1./k),${f(SIDE.top)}+(p.y-top)/k,k);}
`;

/** Where a place on a side wall is seen. `out` is -1 for the left wall and 1 for the right one. */
export function onSide(out: -1 | 1, far: number, height: number): [x: number, y: number] {
  const k = 1 / (1 - far / SIDE.near), d = ((k - 1) * TALL) / (SIDE.rises + SIDE.falls);
  return [out < 0 ? -d : PLAY.width + d, SIDE.top - d * SIDE.rises + (height - SIDE.top) * k];
}
