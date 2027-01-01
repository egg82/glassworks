import { PLAY, ROSE } from '../../data/room.ts';
import { SKIRTING } from './room.ts';
import { f } from './sides.ts';
import { GLASS } from './window.ts';

/** What lies between two rounds, seen from the middle of the gap. The same shape as in the room's own shader. */
const OPENING = `
float between(vec2 l){vec2 q=vec2(abs(SA*l.y-CA*abs(l.x)),CA*l.y+SA*abs(l.x));float r=length(l),qu=quat(l-vec2(0,.815),.035,.034);
  return min(qu,max(max(r-.952,.60-r),.018-min(min(length(q-vec2(0,.842))-.080,qu),shape(1.,q))));}
float opening(float kind,vec2 l){return kind>2.5?between(l):shape(kind,l);}
`;

export const SPLINTER_SIZES = [2, 4, 3, 4];
export const SPLINTER_NAMES = ['at', 'home', 'colour', 'how'];
/** home: its place in its opening, then which way outward that is. how: the kind of opening, how far it is from its edge, 1 while it is in its place, and how much of it shows. */
export const SPLINTER_VERTEX = `in vec2 at;in vec4 home,how;in vec3 colour;out vec2 P;out vec4 H;out vec3 T;out vec4 K;
void main(){P=at;H=home;T=colour;K=how;gl_Position=vec4(at*uMap.xy+uMap.zw,0,1);}`;

/** `day` is how much daylight stands behind the window. */
export const SPLINTER = `${GLASS}${OPENING}
in vec4 H;in vec3 T;in vec4 K;uniform float day;out vec4 o;
void main(){
  float px=1.2/(${f(ROSE.r)}*uPicture.z),d=opening(K.x,H.xy);if(d>0.||K.w<=0.)discard;bool set=K.z>.5;vec2 dir=H.zw,q=vec2(-dir.y,dir.x)*H.x+dir*H.y;
  float bit=0.,thin=K.x>2.5?1.:inner(K.x,H.xy,bit),seen=1.;
  vec3 c=pow(T,vec3(1.12-.12*bit))*(.55+.75*fbm(H.xy*9.+dir*7.))*(.86+.10*bit);
  if(set){
    seen=smoothstep(px,-px,max(opening(K.x,across(before(q,RIBS),dir)),opening(K.x,across(before(q,RIBS*.5),dir))));
    c*=(.10+1.05*day)*(.75+.5*smoothstep(.9,-.9,q.y));c=mix(c,vec3(.02)+.03*day,leadAt(d,thin,px));
  }else{ // loose: it gathers the light of the room, and its broken edge catches it
    vec3 at=vec3(P,0.);float rim=smoothstep(.012,0.,K.y);vec3 light=lightAround(at);light*=0.42/(1.+.5*max(light.r,light.b));c=c*light*.9+(T*.6+.4)*rim*light*.35+T*.05;
    c=mix(c,vec3(.03),.7*smoothstep(.0052+px,.0052-px,thin));seen=.94;}
  o=vec4(c,1)*seen*K.w*smoothstep(0.,-px,d);}`;

/**
 * What the sun throws through the window on the flagstones. It multiplies the floor, so the stones keep their joints. Each place looks back
 * through the glass a few times, since the sun is not a point. `front` is how far the break has come, from 1 at the furnace's side to -1.
 */
export const SUN_FLOOR = `${GLASS}${OPENING}
uniform vec4 old[8];uniform float day,front;out vec4 o;
vec3 through(vec2 q){float r=length(q),an=atan(q.x,-q.y);if(r>.96||q.x>front)return vec3(0);if(r<.19)return shape(0.,q)<0.?old[0].rgb:vec3(0);
  float w=floor(an/.5235988+.5),a=an-w*.5235988;vec2 l=vec2(sin(a),cos(a))*r;int odd=int(mod(w+12.,2.));
  if(shape(1.,l)<0.)return old[2+odd].rgb;if(shape(2.,l)<0.)return old[4+odd].rgb;
  w=floor(an/.5235988);a=an-(w+.5)*.5235988;return between(vec2(sin(a),cos(a))*r)<0.?old[6+int(mod(w+12.,2.))].rgb:vec3(0);}
void main(){float z=(P.y-${f(SKIRTING)})/${f(PLAY.height - SKIRTING)};vec2 q=vec2((P.x-${f(ROSE.x)})/(${f(ROSE.r)}*(1.15+.45*z)),1.-(z-.05)*2.35);vec3 c=vec3(0);
  for(int i=0;i<12;i++){float a=float(i)*2.4,s=sqrt((float(i)+.5)/12.);c+=through(q+vec2(cos(a),sin(a)*1.4)*s*.055);}
  o=vec4(c/12.*day*9.*(.8+.4*fbm(P*.02)),0);}`;
