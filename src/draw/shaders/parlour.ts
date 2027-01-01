import { BEAM } from '../../data/room.ts';
import { SIDE } from '../../data/light.ts';
import { PARLOUR } from '../../data/walls.ts';
import { f } from './sides.ts';

const { panel, stile, dado, rail, skirting, bevel } = PARLOUR;
/** Where the skirting board starts, and the rail over the low panels. */
const BOARD = SIDE.foot - skirting, RAIL = BOARD - dado;

/**
 * The parlour's wall: old panelling, with a row of low panels, a rail over them, and tall ones up to the beam. Stiles lie at whole
 * panels from 0, which is a corner, and so is the room's width.
 */
export const PARLOUR_WALL = `
// old wood with its grain along y: g is the place, own the number of the board
vec3 wood(vec2 g,float own){
  float grain=fbm(g*vec2(.16,.007)+own*19.),fine=ns(g*vec2(.9,.02)+own*7.);
  return vec3(.078,.068,.060)*(.62+.42*grain+.14*fine)*(.86+.28*own);}
// how the surface leans across a moulding, k from 0 to 1 over it: out of the wall, round, and back
float roll(float k){return k<0.||k>1.?0.:cos(k*3.14159);}
void parlour(vec2 p,float px,out vec3 N,out vec3 base){
  vec2 lean=vec2(0.);float dirt=smoothstep(.3,.8,fbm(p*vec2(.014,.006)+9.)),shut=1.;
  if(p.y>${f(BOARD)}){ // the skirting board, rounded on top
    float y=p.y-${f(BOARD)};base=wood(p.yx,.35);lean.y=-.7*smoothstep(12.,2.,y);shut=smoothstep(0.,2.+px,y);
  }else if(p.y>${f(RAIL - rail)}&&p.y<${f(RAIL)}){ // the rail
    float y=p.y-${f(RAIL - rail)};base=wood(p.yx,.5);lean.y=-.8*roll(y/${f(rail)});shut=smoothstep(0.,2.+px,min(y,${f(RAIL)}-y));
  }else{
    bool low=p.y>${f(RAIL)};float top=low?${f(RAIL)}:${f(BEAM)},foot=low?${f(BOARD)}:${f(RAIL - rail)};
    float i=floor(p.x/${f(panel)});vec2 size=vec2(${f(panel)},foot-top)*.5-${f(stile / 2)},q=vec2(p.x-(i+.5)*${f(panel)},p.y-(top+foot)*.5),e=size-abs(q);
    float d=min(e.x,e.y),own=h1(vec2(i,low?3.:8.));
    if(d<0.)base=e.x<0.?wood(p,h1(vec2(floor(p.x/${f(panel)}+.5),21.))*.6+.2):wood(p.yx,own*.5+.3);
    else{
      base=wood(p+own*300.,own);
      // the panel rises from its groove over a slope, and is flat in the middle
      float slope=smoothstep(3.,5.,d)*smoothstep(${f(bevel + 2)},${f(bevel)},d);vec2 to=e.x<e.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y));lean=to*slope*.55;base*=mix(1.,.9,slope);}
    shut=smoothstep(0.,2.+px,abs(d-1.5));
  }
  base*=mix(vec3(2.1,2.15,2.2),vec3(.8),smoothstep(300.,1800.,p.x))*mix(.3,1.,shut)*(.75+.5*fbm(p*.009+4.))*mix(1.,.72,dirt); // the fire has smoked it darker, and where only the window lights it, it would be black
  N=normalize(vec3(lean+(vec2(ns(p*vec2(.3,.02)),ns(p*.04+7.))-.5)*.1,1.));}
`;
