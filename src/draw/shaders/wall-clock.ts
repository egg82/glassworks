import { WALL_Z } from '../../data/light.ts';
import { WALL_CLOCK as CLOCK } from '../../data/story.ts';
import { f } from './sides.ts';

/** Where the rim ends and the face begins, and how far the square reaches past the rim for the shadow. */
const FACE = CLOCK.r - 14, ROUND = CLOCK.r + 24;

export const CLOCK_VERTEX = `out vec2 Q;void main(){Q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*${f(ROUND)};gl_Position=vec4((Q+vec2(${f(CLOCK.x)},${f(CLOCK.y)}))*uMap.xy+uMap.zw,0,1);}`;

/** The way a hand points, this part of the way round. */
const points = (part: number) => `vec2(${f(Math.sin(part * 2 * Math.PI))},${f(-Math.cos(part * 2 * Math.PI))})`;
const MINUTE = points(CLOCK.minute / 60), HOUR = points((CLOCK.hour + CLOCK.minute / 60) / 12);

/** A plain clock: a turned wooden rim, a dull painted face with a mark for each hour, and two hands. Nothing on it shines, so that it isn't taken for glass. */
export const CLOCK_FRAGMENT = `in vec2 Q;out vec4 o;
// how far outside a hand a place is: it runs from behind the middle to its point, and gets narrower
float hand(vec2 q,vec2 way,float reach,float half_){float y=dot(q,way),x=abs(q.x*way.y-q.y*way.x);return max(x-half_*mix(1.,.45,clamp(y/reach,0.,1.)),max(-12.-y,y-reach));}
float hands(vec2 q){return min(min(hand(q,${MINUTE},58.,3.1),hand(q,${HOUR},38.,4.6)),length(q)-6.);}
void main(){
  float r=length(Q),e=max(fwidth(Q.x),.6),a=smoothstep(e,-e,r-${f(CLOCK.r)}),shade=smoothstep(${f(ROUND - 8)},${f(CLOCK.r - 12)},length(Q-vec2(4.,8.)))*.7;
  vec2 d=Q/max(r,.01);float turn=atan(Q.x,-Q.y)/6.2832,face=smoothstep(e,-e,r-${f(FACE)}),k=(r-${f((CLOCK.r + FACE) / 2)})/${f((CLOCK.r - FACE) / 2)};
  vec3 N=normalize(vec3(mix(d*k*1.3,vec2(0),face),1.));
  vec3 wood=vec3(.15,.085,.045)*(.5+.9*fbm(vec2(turn*26.,r*.5)))*mix(.35,1.,smoothstep(1.,.6,abs(k)));
  float hour=(fract(turn*12.+.5)-.5)*.5236*r,quarter=step(abs(fract(turn*4.+.5)-.5),.1);
  float mark=max(abs(hour)-mix(1.5,2.8,quarter),abs(r-mix(59.,57.,quarter))-mix(5.,7.,quarter));
  vec3 paint=vec3(.27,.24,.18)*(.7+.5*fbm(Q*.035+3.))*mix(.35,1.,smoothstep(${f(FACE)},${f(FACE - 15)},length(Q+vec2(1.,3.))));
  paint*=1.-.4*smoothstep(4.,-2.,hands(Q-vec2(2.,4.)));
  paint=mix(paint,vec3(.02,.017,.016),smoothstep(e,-e,min(mark,hands(Q))));
  vec3 c=mix(wood,paint,face)*lightOn(vec3(Q+vec2(${f(CLOCK.x)},${f(CLOCK.y)}),${f(WALL_Z + 12)}),N,.3);
  o=vec4(c*a,max(a,shade));}`;
