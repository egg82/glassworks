import { SIDE, WALL_Z } from '../../data/light.ts';
import { CHAIR } from '../../data/story.ts';
import { ARCHWAY, MOON } from './room.ts';
import { f } from './sides.ts';

/** How far past the picture its square reaches for the shadow, in parts of its size: to each side, and down. */
const PAST = { side: 0.15, down: 0.06 } as const;
/** How far out from the wall it stands, for the light. */
const OUT = 45;
/** How far down the picture the hat ends, and how much more moonlight falls on it than on what is under it. */
const HAT = { ends: 0.55, more: 1.35 } as const;
const TOP = CHAIR.foot - CHAIR.height;

export const CHAIR_VERTEX = `out vec2 P,T;void main(){T=vec2(gl_VertexID&1,gl_VertexID>>1)*vec2(${f(1 + 2 * PAST.side)},${f(1 + PAST.down)})-vec2(${f(PAST.side)},0);
  P=vec2(${f(CHAIR.x)},${f(TOP)})+(T-vec2(.5,0))*vec2(${f(CHAIR.width)},${f(CHAIR.height)});gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/** A flat picture, lit as if it were a little round: the fire gets its right side and the window its left, and the moonbeam falls over it as over the wall. */
export const CHAIR_FRAGMENT = `in vec2 P,T;uniform sampler2D picture;uniform float there;out vec4 o;
${ARCHWAY}${MOON}
float under(vec2 middle,vec2 size){return smoothstep(1.,.2,length((T-middle)/size));}
void main(){
  vec4 c=texture(picture,T);vec3 al=c.rgb*c.rgb/max(c.a,.004);al=mix(vec3(dot(al,vec3(.3,.6,.1))),al,.72)*.8;
  float lit=moon(vec3(P,${f(OUT)}),7.);vec3 N=normalize(vec3((T.x-.5)*1.3,-.2,1.));
  al*=lightOn(vec3(P,${f(WALL_Z + OUT)}),N,(.18+.67*lit)*mix(1.,${f(HAT.more)},smoothstep(${f(HAT.ends + 0.05)},${f(HAT.ends)},T.y)))*mix(1.,.75,smoothstep(.6,1.,T.y));
  float shade=max(under(vec2(.46,.95),vec2(.6,.075))*.7,max(under(vec2(.08,.985),vec2(.13,.025)),max(under(vec2(.16,.908),vec2(.12,.02)),under(vec2(.76,.975),vec2(.33,.04))))*.85)*smoothstep(${f(SIDE.foot - 8)},${f(SIDE.foot + 4)},P.y);
  o=vec4(al,c.a+shade*(1.-c.a))*there;}`;
