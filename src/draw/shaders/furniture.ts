import { SIDE, WALL_Z } from '../../data/light.ts';
import { ARCHWAY, MOON } from './room.ts';
import { f } from './sides.ts';

/** How far past the picture the square reaches, as shares of it, for the shade on the floor. */
const PAST = { side: 0.15, down: 0.06 } as const;
/** How far out from the wall it stands, for the light. */
const OUT = 45;

/** `place` is the middle of a piece, its top, its width and its height. */
export const PIECE_VERTEX = `uniform vec4 place;out vec2 P,T;void main(){T=vec2(gl_VertexID&1,gl_VertexID>>1)*vec2(${f(1 + 2 * PAST.side)},${f(1 + PAST.down)})-vec2(${f(PAST.side)},0);
  P=place.xy+(T-vec2(.5,0))*place.zw;gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/**
 * A flat picture, lit as if it were a little round: the fire gets its right side and the window its left, and the moonbeam falls over it as over the wall.
 * `lit` is where its top part ends, how much more moonlight that gets, how much of the window it sees, and how much more in the moonbeam.
 */
export const PIECE_FRAGMENT = `in vec2 P,T;uniform sampler2D picture;uniform float there,lift;uniform vec4 lit,shades[4],dark;out vec4 o;
${ARCHWAY}${MOON}
float under(vec2 middle,vec2 size){return smoothstep(1.,.2,length((T-middle)/size));}
void main(){
  vec4 c=texture(picture,T);vec3 al=c.rgb*c.rgb/max(c.a,.004);al=mix(vec3(dot(al,vec3(.3,.6,.1))),al,.72)*.8;
  if(lift>0.)al*=pow(max(dot(al,vec3(.3,.6,.1)),.001)/.14,-lift);
  float beam=moon(vec3(P,${f(OUT)}),7.);vec3 N=normalize(vec3((T.x-.5)*1.3,-.2,1.));
  al*=lightOn(vec3(P,${f(WALL_Z + OUT)}),N,(lit.z+lit.w*beam)*mix(1.,lit.y,smoothstep(lit.x+.05,lit.x,T.y)))*mix(1.,.75,smoothstep(.6,1.,T.y));
  float shade=0.;for(int i=0;i<4;i++)shade=max(shade,under(shades[i].xy,shades[i].zw)*dark[i]);shade*=smoothstep(${f(SIDE.foot - 8)},${f(SIDE.foot + 4)},P.y);
  o=vec4(al,c.a+shade*(1.-c.a))*there;}`;
