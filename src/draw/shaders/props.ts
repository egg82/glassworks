import { FLAKE } from './flake.ts';
import { SIDES } from './sides.ts';

/** Everything drawn as a lit solid or as light itself. One vertex: place, place within the shape, colour, and kind with two numbers. */
export const PROP_SIZES = [2, 2, 4, 3];
export const PROP_NAMES = ['p', 'l', 'c', 'k'];
export const KIND = { bar: 0, rope: 1, wood: 2, head: 3, disc: 4, glow: 5, flame: 6, sky: 7, fire: 8, bead: 9, streak: 10, smoke: 11, ember: 12, ball: 13, flake: 14 } as const;

export const PROP_VERTEX = `
in vec2 p,l;in vec4 c;in vec3 k;out vec2 L,P;out vec4 C;flat out vec3 K;
void main(){L=l;C=c;K=k;P=p;gl_Position=vec4(p*uMap.xy+uMap.zw,0,1);}`;

export const PROP_FRAGMENT = `${SIDES}
in vec2 L,P;in vec4 C;flat in vec3 K;out vec4 o;
${FLAKE}float box(vec2 p,vec2 h){vec2 d=abs(p)-h;return max(max(d.x,d.y),(d.x+d.y+9.)*.7071);}
// al: its colour. tight: how polished it is. shine: how much it mirrors.
vec3 solid(vec3 N,float z,vec3 al,float tight,float shine){vec3 at=vec3(P,z);return al*lightOn(at,N,.8)+shineOn(at,N,tight,.8)*shine;}
vec4 bar(int m){ // K.y: which way it runs across, K.z: half its width
  float x=L.x,w=fwidth(x);if(abs(x)>1.+w)discard;float a=clamp((1.-abs(x))/max(w,.001)+.5,0.,1.)*C.a;x=clamp(x,-1.,1.);vec2 d=vec2(cos(K.y),sin(K.y));vec3 al=C.rgb,N;
  if(m==1){float s=fract(L.y*.13*3./max(K.z,1.5)+x*.42);al*=.45+.9*sin(s*3.1416);N=normalize(vec3(d*(x*.8+(s-.5)*.5),1.-x*x*.6));return vec4(solid(N,K.z,al,4.,.01)*a,a);}
  N=vec3(d*x,sqrt(max(0.,1.-x*x)));
  if(m==2){al*=.55+.8*fbm(vec2(x*3.,L.y*.05));return vec4(solid(N,K.z,al,12.,.05)*a,a);}
  return vec4(solid(N,K.z,al,26.,.22)*a,a);}
vec4 head(){ // a sledge head. C.xy: half its size, C.z: how it is turned
  vec2 h=C.xy;float d=box(L,h);if(d>1.)discard;float e=.6;vec2 g=vec2(box(L+vec2(e,0),h)-box(L-vec2(e,0),h),box(L+vec2(0,e),h)-box(L-vec2(0,e),h))/(2.*e);
  float bv=smoothstep(-8.,-1.,d),ca=cos(C.z),sa=sin(C.z);vec3 N=normalize(vec3(g*bv*1.1+(vec2(ns(L*.22),ns(L*.22+7.))-.5)*.38+vec2(0.,L.y/h.y*.42),1.));N.xy=mat2(ca,sa,-sa,ca)*N.xy;
  float w=fbm(L*.13+3.),face=smoothstep(h.x-9.,h.x-3.,abs(L.x));vec3 al=mix(vec3(.15,.145,.15),vec3(.36,.35,.35),max(face,smoothstep(-3.5,-1.,d)*.8))*(.45+.95*w);
  al*=1.-.55*smoothstep(2.,0.,abs(abs(L.x)-h.x*.60)-1.);float a=clamp(.5-d,0.,1.);return vec4(solid(N,14.,al*1.6,22.,.16+face*.2)*a,a);}
vec4 disc(){ // a round of iron or brass, domed
  float d=length(L);if(d>1.)discard;float a=smoothstep(1.,1.-fwidth(d)*1.5,d);vec2 n=L/max(d,.01);vec3 N=normalize(vec3(n*(smoothstep(.55,1.,d)*1.3-smoothstep(.45,.2,d)*K.y*1.2)+(vec2(ns(L*7.),ns(L*7.+4.))-.5)*.3,1.));
  vec3 al=C.rgb*(.6+.7*fbm(L*4.+P*.01));al*=mix(1.,.05,K.y*smoothstep(.46,.40,d));return vec4(solid(N,8.,al,24.,.3)*a,a);}
vec4 ball(){ // polished steel, which shows the room's light from wherever it mirrors it. K.y: how big
  float d=length(L);if(d>1.)discard;float a=smoothstep(1.,1.-fwidth(d)*1.5,d)*C.a;vec3 N=vec3(L,sqrt(1.-d*d)),at=vec3(P,K.y),R=vec3(2.*N.z*N.xy,2.*N.z*N.z-1.);
  return vec4((C.rgb*(lightOn(at,N,.8)*.25+lightOn(at,R,.8)*.9)*mix(.25,1.,smoothstep(.45,-.35,L.y))+shineOn(at,N,60.,.8)*.8)*a,a);}
vec4 flame(){
  vec2 q=L;float t=uPicture.w;q.x+=sin(t*7.+K.y*9.)*.10*(1.-q.y)+(ns(vec2(t*5.,K.y*9.))-.5)*.25*(1.-q.y);float y=(1.-q.y)*.5,w=.52*sqrt(max(0.,y))*(1.-y)*1.9,g=smoothstep(1.,.2,abs(q.x)/max(w,.01))*step(y,1.);
  return vec4(mix(vec3(1.,.42,.08),vec3(1.,.86,.55),g*(1.-y*.4))*g*2.6*C.a,g*.3*C.a);}
vec4 ember(){ // a coal half as wide as its square. K.y: 1 white-hot, 0 going out
  float d=length(L);if(d>1.)discard;float a=smoothstep(.5,.5-fwidth(d)*1.5,d),dark=mix(.92*smoothstep(1.,.72,d),.6*smoothstep(1.,.5,d),K.y);
  vec3 hot=mix(vec3(1.5,.62,.14),vec3(2.2,1.9,1.45),smoothstep(.48,.26,d)),dull=vec3(.55,.045,.016)*(.6+.8*ns(L*5.+uPicture.w*.6));
  return vec4(mix(dull,hot,K.y)*a,max(a,dark));}
float mouth(vec2 q,float k){float w=1./k,top=-1.+w;q.x*=w;return q.y<top?length(q-vec2(0,top))-w:max(abs(q.x)-w,q.y-1.);} // an arch filling -1..1, k times as tall as wide
vec2 opening(){return (sideAt(P).xy-C.xy)/C.zw;} // where in an arch in a side wall. C: its middle, then half its size
vec4 sky(){vec2 L=opening();float d=mouth(L,K.y);if(d>0.)discard;float bars=smoothstep(.03,.07,abs(L.x))*smoothstep(.012,.03,abs(fract(L.y*2.5)-.5)/2.5);
  vec3 c=mix(vec3(.16,.23,.40),vec3(.34,.46,.70),L.y*.5+.5)*(.6+.8*fbm(L*2.+3.));return vec4(mix(vec3(.02),c,bars*smoothstep(0.,-.03,d)),1);}
// the iron door, which drops in front of the fire. e: how far this place is above its lower edge, in half heights
vec4 door(vec2 L,float d,float e,float high){
  float k=K.y,band=min(abs(e-.22),abs(e-1.05)),strap=smoothstep(.085,.075,band);vec2 r=vec2(abs(L.x)-.72,band*k);float rivet=smoothstep(.085,.05,length(r));
  vec2 g=vec2(abs(L.x),(e-.62)*k);float grip=smoothstep(.05,.02,abs(length(g*vec2(1.,1.5))-.26))*step(g.y,.06);
  float rough=fbm(L*vec2(5.,9.)+3.);vec3 al=vec3(.105,.095,.09)*(.35+1.1*rough)*(1.+.9*strap+1.6*rivet+2.*grip);
  vec3 N=normalize(vec3(-.75+.35*(ns(L*9.)-.5),(strap*(1.-strap)*2.+rivet*.5+grip*.4)*sign(L.y-.1),.62));
  vec3 c=al*(lightOn(vec3(P,60.),N,.35)+vec3(.05,.042,.04))+shineOn(vec3(P,60.),N,14.,.8)*.10;
  // heat comes round its edges and glows in the iron low down
  float leak=smoothstep(-.035,0.,d)*.45+smoothstep(.06,0.,e)*1.6;c+=vec3(1.,.27,.05)*(leak*(.34+.5*high)+.11*exp(-e*2.6)*(.3+1.3*rough));
  return vec4(c,1);}
vec4 fire(){ // the furnace mouth. K.z: how high it burns, and 8 for each thousandth that its door is shut
  float shut=floor(K.z/8.)/1000.,high=K.z-8.*floor(K.z/8.);vec2 L=opening();float d=mouth(L,K.y);if(d>0.)discard;float e=-1.+2.*shut-L.y;if(e>0.)return door(L,d,e,high);float t=uPicture.w,up=(1.-L.y)*.5;vec2 q=vec2(L.x*2.,L.y*3.+t*1.6);
  float n=fbm(q+vec2(ns(q*1.5+t)*.7,0.)),top=.13+.10*ns(vec2(L.x*4.+3.,2.))+.04*ns(vec2(L.x*11.,7.)),bed=smoothstep(top+.02,top-.03,up);
  // the coals: dark lumps with fire in the cracks between them. They dim with the fire and never quite go out
  vec2 lump=vec2(L.x*5.,L.y*13.);float cell=ns(lump)*.6+ns(lump*2.3+5.)*.4,crack=smoothstep(.62,.30,cell),breath=.7+.5*ns(vec2(cell*7.,t*.9));
  vec3 coals=vec3(.030,.014,.010)+vec3(1.,.24,.03)*crack*breath*(.10+.42*high);
  // the flames stand on the coals, and how tall they are says how much is left
  float tall=.03+.93*high,burn=smoothstep(0.,.42,n*.75+.30-(up-top)/tall)*step(.012,high);
  vec3 c=vec3(1.,.16,.02)*.05*(.3+high)+mix(vec3(1.,.20,.02),vec3(1.,.58,.16),burn*burn)*burn*.62*(.55+.45*high);
  float lick=fbm(vec2(L.x*4.5+ns(vec2(L.y*3.+t*1.3,1.))*.9,L.y*3.2+t*2.4));float hot=.42+.9*smoothstep(.28,.72,lick);c*=vec3(hot,hot*hot*.8,hot*hot*.6);
  return vec4(mix(c,coals,bed)*mix(.25,1.,smoothstep(0.,-.10,d)),1);}
void main(){int m=int(K.x+.5);
  if(m<=2)o=bar(m);else if(m==3)o=head();else if(m==4)o=disc();
  else if(m==5){float g=max(0.,1.-length(L));o=vec4(C.rgb*C.a*g*g,0);}
  else if(m==6)o=flame();else if(m==7)o=sky();else if(m==8)o=fire();
  else if(m==10){float g=max(0.,1.-L.x*L.x);o=vec4(C.rgb*C.a*g*g*g,0);}
  else if(m==11){float g=max(0.,1.-length(L));g*=g*C.a;o=vec4(C.rgb*(lightOn(vec3(P,0.),vec3(0,0,1),1.)*.5+.35)*g,g);}
  else if(m==12)o=ember();else if(m==13)o=ball();else if(m==14)o=flake();
  else{float d=abs(L.x)*.9+abs(L.y),a=smoothstep(1.,.5,d);o=vec4(C.rgb*C.a*a,a*.5*min(1.,C.a));}}`;
