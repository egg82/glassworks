import { COLOURS } from '../../data/colours.ts';
import { WALL_Z } from '../../data/light.ts';
import { PANES } from '../../data/panes.ts';
import { PLAY, ROSE } from '../../data/room.ts';
import { middleOf } from '../../rules/unlocking/places.ts';
import { BEFORE } from './recess.ts';
import { SKIRTING } from './room.ts';
import { f } from './sides.ts';

const N = PANES.length;

/** Each pane's colour, and which way outward it lies, its ring and how far out it is. */
export const TINT = new Float32Array(PANES.flatMap(p => [...COLOURS[p.hue]!.glass, 1]));
export const SPOT = new Float32Array(PANES.flatMap(p => { const [x, y] = middleOf(p), r = Math.hypot(x, y); return r ? [x / r, y / r, p.ring, r] : [0, -1, 0, 0]; }));

/** What a pane is made of, for whatever draws one or a piece of one. `P` is a place in the room. */
export const GLASS = `
in vec2 P;uniform vec4 tint[${N}],spot[${N}];uniform float look;${BEFORE}
const float SA=.2588190,CA=.9659258;
float quat(vec2 p,float c,float r){p=abs(p);p=p.x>p.y?p:p.yx;return min(length(p-vec2(c,0.))-r,length(p)-c*1.12);}
// how far a place lies outside a pane. The same shapes as the openings in the room's own shader; y runs outward
float shape(float ring,vec2 q){float r=length(q);vec2 s=vec2(abs(q.x),q.y);
  if(ring<.5)return min(quat(q,.070,.052),max(r-.176,.013-quat(q,.070,.052)));
  if(ring>1.5)return length(q-vec2(0,.842))-.080;
  return min(max(max(s.x*CA-s.y*SA+.013,.206-r),s.y-.590),min(min(length(q-vec2(0,.655))-.070,length(q-vec2(0,.590))-.092),length(s-vec2(.075,.605))-.062));}
vec2 across(vec2 q,vec2 dir){return vec2(dot(q,vec2(-dir.y,dir.x)),dot(q,dir));}
// how much of a pane is seen past the ribs in front of it, and how much light their shadow leaves. q: a place on the glass, from the window's middle
float past(float ring,vec2 q,vec2 dir,float px){return smoothstep(px,-px,max(shape(ring,across(before(q,RIBS),dir)),shape(ring,across(before(q,RIBS*.5),dir))));}
float shadeAt(float ring,vec2 q,vec2 dir){return mix(.30,1.,smoothstep(.006,-.026,shape(ring,across(q+TO_FIRE,dir))));}
// the thin leads inside a pane, and which piece of it this is
float inner(float ring,vec2 q,out float bit){bit=0.;if(ring<.5){bit=step(0.,-quat(q,.070,.052))*2.;return 1.;}
  if(ring>1.5){float r=length(q-vec2(0,.842));bit=step(.042,r)*2.;vec2 c=abs(q-vec2(0,.842));return min(abs(r-.042),r>.042?min(c.x,c.y):1.);}
  float rib=abs(q.x),a=abs(q.y+.35*abs(q.x)-.40),b=abs(q.y-.30*abs(q.x)-.555);bit=step(0.,q.x)+2.*step(.40,q.y+.35*rib)+2.*step(.555,q.y-.30*rib);return min(min(a,b),q.y<.545?rib+max(0.,.27-q.y):1.);}
vec3 metal(vec2 n,vec3 al){vec3 at=vec3(P,${f(WALL_Z + 6)}),N=normalize(vec3(n,1.));return al*lightOn(at,N,.7)+shineOn(at,N,18.,.6)*.10;}
// the glass at a place in a pane that lies flat, and how far that place is from a thin lead
vec3 glassAt(int i,vec2 l,float d,float power,out float thin){
  float bit;thin=inner(spot[i].z,l,bit);vec2 w=l*vec2(1.,.8)+float(i)*3.7;
  vec3 c=pow(tint[i].rgb,vec3(1.-.12*bit+.12))*(.55+.75*fbm(w*7.))*(.86+.10*bit)*power;c+=tint[i].rgb*.35*power*exp(d*30.);
  c+=shineOn(vec3(P,${f(WALL_Z)}),normalize(vec3((vec2(fbm(w*9.),fbm(w*9.+5.))-.5)*.5,1.)),40.,.6)*.05;
  return c*(1.-.75*smoothstep(.55,.72,ns(w*46.))*smoothstep(.72,.55,ns(w*46.))*.4);}
// how much of a place is lead, and the lead there. lean: how far it tips to the light
float leadAt(float d,float thin,float px){return max(smoothstep(-.014-px,-.014+px,d),smoothstep(.0052+px,.0052-px,thin));}
vec3 leadOf(float ring,vec2 l,float d,vec2 dir,vec2 lean,float px){
  float e=.003;vec2 g=vec2(shape(ring,l+vec2(e,0))-shape(ring,l-vec2(e,0)),shape(ring,l+vec2(0,e))-shape(ring,l-vec2(0,e)))/(2.*e),n=vec2(-dir.y,dir.x)*g.x+dir*g.y;
  return metal(n*(d>-.014-px?clamp((d+.007)/.014*2.4,-1.6,1.6):0.)+vec2(.2,-.3)+lean,vec3(.105,.10,.105)*(.7+.6*fbm(l*40.)));}
`;

/** One square a pane, just big enough for it, or for its dust. `pane`: seconds since it went home, or -9 while its opening is empty; its light; and how far a snap beside it has pushed it, in window units. While it is open the third is how brightly the parts that are filled shine on the floor. */
export const PANE_VERTEX = `uniform vec4 pane[${N}],spot[${N}];uniform float dust;out vec2 P;flat out int I;
void main(){I=gl_InstanceID;vec4 s=spot[I];bool shown=dust>.5?pane[I].x>=0.&&pane[I].x<.7:pane[I].x>=0.||pane[I].y>0.;
  float half_=!shown?0.:dust>.5?.42:s.z<.5?.2:s.z<1.5?.32:.12;
  P=vec2(${f(ROSE.x)},${f(ROSE.y)})+(s.xy*s.w+(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*half_)*${f(ROSE.r)};gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

const PLACE = `uniform vec4 pane[${N}];flat in int I;out vec4 o;
`;

/** A pane that is home, or the light behind one that isn't. */
export const PANE = `${GLASS}${PLACE}
void main(){
  float since=pane[I].x,ring=spot[I].z,px=1.2/(${f(ROSE.r)}*uPicture.z);vec2 dir=spot[I].xy,q=(P-vec2(${f(ROSE.x)},${f(ROSE.y)}))/${f(ROSE.r)},l=across(q-(since<0.?vec2(0):pane[I].zw),dir);
  float d=shape(ring,l),seen=past(ring,q,dir,px);if(seen<=0.)discard;
  // light from behind: no rib throws a shadow in it, and it lies on the ribs' sides as well
  if(since<0.){o=vec4(tint[I].rgb*pane[I].y*(.75+.55*exp(shape(ring,across(before(q,RIBS),dir))*26.))*seen,0);return;}
  if(d>px)discard;float lit=shadeAt(ring,q,dir);
  float thin;vec3 c=glassAt(I,l,d,(mix(.14,.62,look)+1.5*exp(-since*2.6)*smoothstep(-.03,.08,since))*pane[I].y,thin);
  c=mix(c,leadOf(ring,l,d,dir,vec2(0),px),leadAt(d,thin,px));o=vec4(c*lit,1)*smoothstep(px,-px,d)*seen;}`;

/** Dust jumps out of the joint all round a pane that has just gone home, and sinks. */
export const DUST = `${GLASS}${PLACE}
void main(){
  float t=pane[I].x;vec2 dir=spot[I].xy,at=(P-vec2(${f(ROSE.x)},${f(ROSE.y)}))/${f(ROSE.r)}-dir*spot[I].w-vec2(0,.12*t*t);
  float far=.075*(1.-exp(-t*9.)),d=shape(spot[I].z,across(at,dir)+vec2(0,spot[I].w))-far,puff=exp(-d*d*2200.-t*6.);
  float a=puff*smoothstep(.35,.65,ns(at*14.+float(I)))*(.12+.6*smoothstep(.76,.95,ns(at*(1.-far*3.)*120.+float(I)*7.)));o=vec4(vec3(.50,.42,.32)*mix(.3,1.,look)*a,a);}`;

export const FLOOR_VERTEX = `out vec2 P;void main(){P=vec2(gl_VertexID&1,gl_VertexID>>1)*vec2(${f(PLAY.width)},${f(PLAY.height - SKIRTING)})+vec2(0,${f(SKIRTING)});gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/** What the panes throw on the flagstones. It multiplies the floor, so the stones keep their joints. */
export const FLOOR = `
in vec2 P;uniform vec4 pane[${N}],tint[${N}],spot[${N}];uniform float look;out vec4 o;
void main(){float z=(P.y-${f(SKIRTING)})/${f(PLAY.height - SKIRTING)};vec3 c=vec3(0);
  for(int i=0;i<${N};i++){float t=pane[i].x,b=t<0.?pane[i].z:pane[i].y;if(b<=0.)continue;if(t<0.)t=99.;vec2 m=spot[i].xy*spot[i].w;float fall=1.-exp(-t*5.),deep=.09+.13*(1.-m.y);
    vec2 at=vec2(${f(ROSE.x)}+m.x*${f(ROSE.r * 1.75)}*(1.+.35*z),deep*mix(.25,1.,fall)),d=(vec2(P.x,z)-at)/vec2(spot[i].z>1.5?85.:125.,spot[i].z>1.5?.09:.12);
    c+=b*tint[i].rgb*exp(-dot(d,d)*1.3)*fall*(mix(2.5,11.,look)+26.*exp(-t*1.8));}
  o=vec4(c*smoothstep(0.,.05,z)*(.8+.4*fbm(P*.02)),0);}`;
