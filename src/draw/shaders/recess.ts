import { SIDE } from '../../data/light.ts';
import { ROSE as WHEEL } from '../../data/room.ts';
import { EYE, f } from './sides.ts';

/**
 * The round window is a hole in the back wall. In window units: how far its glass lies behind the bricks, how far the stone ribs stand in
 * front of the glass, how round they are, and how far from the middle the side of the hole starts at the glass and ends at the bricks.
 */
const HOLE = { deep: 0.2, ribs: 0.1, round: 0.014, inner: 0.962, outer: 0.997 } as const;

/** The panes keep their places in the room, and what stands in front of the glass is seen moved outward from the eye's height. */
export const BEFORE = `
const float DEEP=${f(HOLE.deep)},RIBS=${f(HOLE.ribs)};
// where a look that ends at a place on the glass passes, this far in front of it
vec2 before(vec2 q,float h){vec2 eye=vec2(0.,${f((EYE - WHEEL.y) / WHEEL.r)});return eye+(q-eye)*(1.-h/${f(SIDE.near / WHEEL.r + HOLE.deep)});}
// from a place on the glass towards the furnace, as far as a rib's shadow falls
const vec2 TO_FIRE=vec2(.026,.013);
`;

/** The window as the room's own shader paints it. */
export const ROSE = `${BEFORE}
const float ARC=.5235988,SA=.2588190,CA=.9659258;
float quat(vec2 p,float c,float r){p=abs(p);p=p.x>p.y?p:p.yx;return min(length(p-vec2(c,0.))-r,length(p)-c*1.12);}
// the round window: how far a point lies outside its nearest opening
float rose(vec2 p){
  float r=length(p),an=atan(p.x,-p.y),w=floor(an/ARC+.5),a=an-w*ARC;vec2 q=vec2(sin(a),cos(a))*r,s=vec2(abs(q.x),q.y);
  if(r<.19)return min(quat(p,.070,.052),max(r-.176,.013-quat(p,.070,.052)));
  float pe=min(max(max(s.x*CA-s.y*SA+.013,.206-r),s.y-.590),min(min(length(q-vec2(0,.655))-.070,length(q-vec2(0,.590))-.092),length(s-vec2(.075,.605))-.062)),o=pe;
  if(r>.59){float ro=length(q-vec2(0,.842))-.080;vec2 b=s-vec2(SA,CA)*.815;b=vec2(b.x*CA-b.y*SA,b.x*SA+b.y*CA);float qu=quat(b,.035,.034);o=min(min(o,ro),min(qu,max(max(r-.952,.60-r),.018-min(min(ro,qu),pe))));}
  return o;}
// how far the side of the hole stands in front of the glass at a place, and how far the ribs do
float sideOf(vec2 p){return (length(p)-${f(HOLE.inner)})*${f(HOLE.deep / (HOLE.outer - HOLE.inner))};}
float ribOf(float d){float x=max(0.,1.-d/${f(HOLE.round)});return d<0.?0.:RIBS+${f(HOLE.round)}*sqrt(max(0.,1.-x*x));}
float blocks(vec2 p,float edge,out float id){float k=atan(p.x,-p.y)/6.2831853*28.;id=h1(vec2(floor(k),1.));return mix(.22,1.,smoothstep(0.,.010,min(min(fract(k),1.-fract(k))*.225,edge)-ns(p*60.)*.004))*(.72+.5*id);}
void roseOnce(vec2 at,inout vec3 N,inout vec3 base,inout float open){
  vec2 q=(at-vec2(${f(WHEEL.x)},${f(WHEEL.y)}))/${f(WHEEL.r)},p=before(q,DEEP);float r=length(p),id;vec2 gr=vec2(fbm(q*42.),fbm(q*42.+9.))-.5;
  if(r>${f(HOLE.outer)}){float out_=r-${f(HOLE.outer)};if(out_>.115){base*=mix(.35,1.,smoothstep(.10,.32,out_));return;}
    base=vec3(.15,.135,.125)*(.45+.95*fbm(q*17.))*blocks(p,min(out_,.115-out_),id);N=normalize(vec3(-p/r*smoothstep(.022,0.,out_)*1.4+gr*.8,1.));return;}
  // down along the look, until it meets stone
  float h=DEEP,low=0.,d=0.;bool hit=false;for(int i=0;i<36&&!hit;i++){h=DEEP*(1.-float(i+1)/36.);p=before(q,h);hit=h>0.&&max(ribOf(rose(p)),sideOf(p))>=h;}
  if(!hit){
    float near=rose(q),shade=mix(.12,1.,smoothstep(.006,-.026,rose(q+TO_FIRE)))*mix(.55,1.,smoothstep(0.,-.022,near));
    // night, lighter toward the top
    open=shade*(.50+.50*smoothstep(.75,-1.,q.y+.25*q.x))*(.7+.6*fbm(q*2.3+4.));N=vec3(0,0,1);base=vec3(.020,.022,.026)*shade;return;}
  float up=h+DEEP/36.;for(int i=0;i<6;i++){float m=(h+up)*.5;p=before(q,m);if(max(ribOf(rose(p)),sideOf(p))>=m)h=m;else up=m;}
  p=before(q,h);d=rose(p);r=length(p);
  if(sideOf(p)>=ribOf(d)-.002){ // the side of the hole, darker the deeper it is, and in shadow above
    float t=h/DEEP;base=vec3(.34,.30,.27)*(.45+.95*fbm(vec2(atan(p.x,-p.y)*9.,h*30.)))*blocks(p,abs(t-.45)*DEEP,id)*mix(.22,1.,t*t)*mix(.30,1.,smoothstep(-.75,.1,p.y/r));
    N=normalize(vec3(-p/r+gr*.5,.35));return;}
  const float e=.0025;vec2 g=vec2(rose(p+vec2(e,0))-d,rose(p+vec2(0,e))-d)/e;float x=clamp(1.-d/${f(HOLE.round)},0.,1.);
  N=normalize(vec3(-g*x+gr*.35,sqrt(1.-x*x)+.12));
  base=vec3(.21,.19,.175)*(.45+.95*fbm(q*17.))*mix(.25,1.,smoothstep(.2,1.,h/RIBS))*mix(1.,.75,smoothstep(0.,.45,N.x));} // darker towards the fire, so that the ribs stay calm behind glass
// four looks for each pixel, or the ribs' edges are steps
void roseAt(vec2 at,float px,inout vec3 N,inout vec3 base,inout float open){
  if(length(at-vec2(${f(WHEEL.x)},${f(WHEEL.y)}))>${f(WHEEL.r * 1.5)})return;vec3 n=vec3(0),b=n;float o=0.;
  for(int i=0;i<4;i++){vec3 m=N,c=base;float s=open;roseOnce(at+(vec2(i&1,i>>1)-.5)*px*.5,m,c,s);n+=m;b+=c;o+=s;}
  N=normalize(n);base=b*.25;open=o*.25;}
`;
