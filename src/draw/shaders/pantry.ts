import { SIDE } from '../../data/light.ts';
import { PANTRY } from '../../data/walls.ts';
import { f } from './sides.ts';

const { tile, rows, border, ledge } = PANTRY;
/** Where the tiles end, then the border over them, then the ledge on top of that. */
const TILED = SIDE.foot - rows * tile, BORDERED = TILED - border, TOP = BORDERED - ledge;

/**
 * The pantry's wall: brick under old whitewash, with tiles along the foot. It needs `bricks`, whose courses show through. `px` is
 * the size of a pixel there. Joints lie at whole tiles from 0, which is a corner, and so is the room's width.
 */
export const PANTRY_WALL = `
const vec3 INK=vec3(.021,.055,.18);
// what is painted on a tile, q from its middle: a flower or a star, and a quarter of a flower in each corner
float drawn(vec2 q,float kind,float px){
  float r=length(q),a=atan(q.y,q.x),petals=kind<.45?8.+5.*abs(cos(a*3.)):5.+11.*pow(abs(cos(a*2.)),3.);
  float ink=smoothstep(px,-px,abs(r-petals)-1.5)+smoothstep(px,-px,r-3.4);vec2 c=abs(q)-${f(tile / 2)};
  ink+=smoothstep(px,-px,length(c)-7.-4.*abs(sin(atan(c.y,c.x)*2.)));return min(1.,ink*(kind>.82?.35:1.));}
void tiles(vec2 p,float px,out vec3 N,out vec3 base){
  vec2 g=vec2(p.x,p.y-${f(SIDE.foot)})/${f(tile)},id=floor(g),q=(fract(g)-.5)*${f(tile)};float high=${f(tile / 2)},own=h1(id+17.);
  float ink=drawn(q,h1(id+5.),px);
  if(p.y<${f(TILED)}){ // the border: a wave between two lines
    q.y=p.y-${f(TILED - border / 2)};high=${f(border / 2)};own=h1(vec2(id.x,77.));float y=abs(q.y);
    ink=max(smoothstep(px,-px,abs(y-${f(border / 2 - 5)})-1.2),smoothstep(px,-px,abs(q.y-5.*sin(p.x*${f((4 * Math.PI) / tile)}))-1.5));}
  vec2 e=vec2(${f(tile / 2)},high)-abs(q);float edge=min(e.x,e.y),on=smoothstep(.6,1.2+px,edge+ns(p*.3)*.8);
  base=mix(vec3(.165,.178,.185),INK,ink*(.72+.3*fbm(p*.08)))*(.72+.4*own);
  float chip=smoothstep(.76,.79,fbm(p*.055+own*9.)+.14*smoothstep(7.,0.,edge));base=mix(base,vec3(.10,.07,.052),chip);
  base=mix(vec3(.055,.05,.045),base,on);vec2 lean=sign(q)*smoothstep(4.5,0.,e)*.5;
  N=normalize(vec3(lean+(vec2(own,h1(id+31.))-.5)*.16+(vec2(ns(p*.05),ns(p*.05+7.))-.5)*.12,1.));}
void pantry(vec2 p,float px,out vec3 N,out vec3 base){
  float dirt=smoothstep(.3,.75,fbm(p*vec2(.022,.006)+9.)),grime=(.55+.75*fbm(p*.011+4.))*mix(1.3,.7,smoothstep(700.,2300.,p.x)); // smoked darker towards the fire
  if(p.y>${f(BORDERED)}){tiles(p,px,N,base);base*=grime*mix(1.,.62,dirt)*mix(vec3(1.35,1.6,1.95),vec3(1.),smoothstep(500.,1700.,p.x));return;} // the smoke has dulled their blue by the fire
  if(p.y>${f(TOP)}){float y=(p.y-${f(TOP)})/${f(ledge)};N=normalize(vec3(0.,y*2.-1.1,.8));base=vec3(.055,.07,.11)*grime*(.8+.4*h1(vec2(floor(p.x/${f(tile)}),5.)))*smoothstep(1.,.75,y);return;}
  vec2 id,z;float m,o,h=bricks(p,id,m),hx=bricks(p+vec2(1,0),z,o),hy=bricks(p+vec2(0,1),z,o);
  float thick=smoothstep(.42,.6,fbm(p*.007+40.)); // where so many coats lie that the courses hardly show
  N=normalize(vec3(vec2(h-hx,h-hy)*mix(.34,.08,thick)+(vec2(ns(p*.035),ns(p*.035+7.))-.5)*.35,1.7));
  vec3 wash=vec3(.215,.213,.200)*mix((.76+.24*m)*(.92+.16*h1(id)),.97+.06*m,thick);
  float bare=smoothstep(.68,.74,fbm(p*.02+21.)+.1*(h1(id+8.)-.5));
  base=mix(wash,mix(vec3(.10,.09,.08),vec3(.13,.075,.055)*(.6+.6*h1(id+3.)),m),bare*.8)*grime*mix(1.,.5,dirt)*mix(.6,1.,smoothstep(0.,26.,${f(TOP)}-p.y));}
`;
