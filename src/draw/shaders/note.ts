import { WALL_Z } from '../../data/light.ts';
import { NOTE } from '../../data/story.ts';
import { f } from './sides.ts';

/** How far past the paper its square reaches, for the shadow, in half sizes. */
const ROUND = 1.14;

export const NOTE_VERTEX = `out vec2 P,L;void main(){L=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*${f(ROUND)};vec2 h=L*vec2(${f(NOTE.width / 2)},${f(NOTE.height / 2)});
  P=vec2(${f(NOTE.x)},${f(NOTE.y)})+vec2(h.x*${f(Math.cos(NOTE.tilt))}-h.y*${f(Math.sin(NOTE.tilt))},h.x*${f(Math.sin(NOTE.tilt))}+h.y*${f(Math.cos(NOTE.tilt))});gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/** Old paper on a nail, a little curled at its foot, lit like the wall it hangs on. */
export const NOTE_FRAGMENT = `in vec2 P,L;uniform sampler2D ink;out vec4 o;
float sheet(vec2 l,float soft){vec2 h=vec2(${f(NOTE.width / 2)},${f(NOTE.height / 2)}),e=h-abs(l*h)-ns(l*9.)*1.6;return smoothstep(-soft,soft,min(e.x,e.y));}
void main(){
  float a=sheet(L,.8),shade=sheet(L-vec2(-.05,.05),7.)*.6;float curl=smoothstep(.45,1.,L.y);
  vec3 at=vec3(P,${f(WALL_Z + 6)}),N=normalize(vec3((fbm(L*3.)-.5)*.5-.06*L.x,(fbm(L*3.+5.)-.5)*.5+curl*.55,1.));
  vec3 al=vec3(.27,.235,.175)*(.72+.5*fbm(L*2.6+2.))*(1.-.25*curl)*mix(.7,1.,smoothstep(1.,.86,max(abs(L.x),abs(L.y))));
  al*=mix(vec3(1),vec3(.10,.085,.09),texture(ink,L*.5+.5,-.7).a*step(max(abs(L.x),abs(L.y)),1.));
  float nail=length((L-vec2(0,-.88))*vec2(${f(NOTE.width / 2)},${f(NOTE.height / 2)}));al=mix(al,vec3(.05),smoothstep(4.5,3.,nail));
  o=vec4(al*lightOn(at,N,.3)*a,max(a,shade));}`;
