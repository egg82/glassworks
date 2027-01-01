import { BEAM, PLAY } from '../../data/room.ts';
import { FURNACE, SIDE } from '../../data/light.ts';
import { f } from './sides.ts';

/** Where the furnace is along the walls, whose right one goes on from the end of the back one, and where its mouth ends. */
const HEARTH = PLAY.width + FURNACE.far, MOUTH = FURNACE.foot - FURNACE.height;

/**
 * The smithy's wall: the workshop's brick, which years of soot have blackened. The soot climbs from the floor in tongues, higher
 * towards the furnace, and hangs under the beam. It needs `bricks` and `wall`.
 */
export const SMITHY_WALL = `
void smithy(vec2 p,out vec3 N,out vec3 base){
  vec2 id;float m;bricks(p,id,m);wall(p,N,base);
  float fire=smoothstep(350.,${f(HEARTH)},p.x),own=h1(id+31.),low=${f(SIDE.foot)}-p.y;
  float tongue=(fbm(vec2(p.x*.008,p.y*.0016)+3.)-.5)*620.+(fbm(p*.02+50.)-.5)*130.;
  float soot=smoothstep(150.,-120.,low-mix(230.,620.,fire)-tongue);
  soot=max(soot,smoothstep(190.,20.,p.y-${f(BEAM)}+tongue*.25)*.7);
  soot=max(soot,smoothstep(190.,40.,abs(p.x-${f(HEARTH)})+tongue*.2)*smoothstep(${f(MOUTH + 40)},${f(MOUTH - 40)},p.y)); // straight up from the furnace's mouth
  soot=clamp(soot+(own-.5)*.3*m,0.,1.);
  // the brick is greyer than the workshop's, or only the dark would tell them apart
  base=mix(vec3(dot(base,vec3(.3,.6,.1))),base,.42)*1.6;
  // bricks that the heat has baked pale, then the soot over all, which fills the joints first
  base=mix(base,vec3(.24,.18,.13)*(.6+.5*fbm(p*.05)),m*step(.8,h1(id+12.))*(.35+.4*fire));
  float black=mix(.35+.65*smoothstep(0.,.35,soot),soot*.93,m);
  base=mix(base,vec3(.040,.046,.057)*(.7+.6*fbm(p*.07+8.))*mix(.45,1.,m),black);
  // and some that it has glazed, which are smooth and have kept a sheen
  float glaze=m*step(.91,own)*smoothstep(.25,.7,soot);
  N=normalize(mix(N,vec3(0.,(fract(p.y/19.)-.5)*.9,1.),glaze));base=mix(base,vec3(.048,.062,.080)*(.7+.5*fbm(p*.03+own*40.)),glaze);
  base*=mix(1.6,1.,smoothstep(300.,1800.,p.x));} // where only the window lights it, it would be black
`;
