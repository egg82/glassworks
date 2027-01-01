import { KIND_NAMES } from '../../data/glass.ts';
import { FLOOR } from '../../data/room.ts';
import { BENDS } from './glass.ts';
import { f } from './sides.ts';

/** One vertex: its place in the room, its place in the shape, what it is (see FRAGMENT), its colour, and in glass what its lumps are among, with a number of the piece's own, or 0 if it has none. */
export const WET_SIZES = [2, 2, 4, 3, 4];
export const WET_NAMES = ['p', 'q', 'k', 'c', 'e'];

export const WET_VERTEX = `
in vec2 p,q;in vec4 k;in vec3 c;in vec4 e;out vec2 P,l;flat out vec4 K,E;flat out vec3 C;
void main(){P=p;l=q;K=k;C=c;E=e;gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/** How far outside its edge a place still counts as near what lies there, and from there to where it is as deep as it gets, in play units. */
const LOW = '4.', SPAN = '14.';

/** Bright places are held down, so that it is never what shines most in the room. */
const HELD = 'vec3 held(vec3 c){return c/(1.+.5*max(c.r,max(c.g,c.b)));}';

/**
 * K in glass: 0, its kind, how high in the room the liquid stands, and its turn. For the snow in it: 4, its kind, the same height, and a number of its own. A loose flake: 5. In a splash: what it is on, as in `Wet.ellipse`, and its size. In the air it
 * only adds to how much there is at a place, in red. On the floor and the walls it leaves how far inside its edge a place is, in red and in green, for LAID.
 */
export const WET_FRAGMENT = `
in vec2 P,l;flat in vec4 K,E;flat in vec3 C;uniform sampler2D F;out vec4 o;
${HELD}
float hollow(float y){return texture(F,vec2((y+110.)/220.,(K.y+.5)/${KIND_NAMES.length}.)).y;}
/** How much snow is at a place: a drift along the bottom, and flakes that sink, each in a cell of its own. */
float snow(vec2 q){
  float s=smoothstep(-1.,1.,q.y-13.-3.*sin(q.x*.09+K.w));
  for(int i=0;i<2;i++){
    float n=float(i),t=uPicture.w*(6.+3.*n);vec2 p=vec2(q.x+4.*sin(uPicture.w*.4+q.y*.06+n*2.),q.y-t)/19.+vec2(n*.5,n*7.3-K.w),c=floor(p);
    vec2 o=.5+(vec2(h1(c),h1(c+5.7))-.5)*.55;s=max(s,step(h1(c+9.1),.52)*smoothstep(3.2,2.,length(p-c-o)*19.));
  }
  return s;}
/** Lumps with clear edges, as they look once the glass has bent them. Each keeps to its own time, so no two bob together. */
vec3 lumps(float r){
  float u=l.x/(r+14.);for(int i=0;i<4;i++)u=l.x/(r+${BENDS});
  vec2 q=vec2(u*r,l.y);float t=uPicture.w,d;
  d=min(19.-q.y+2.*sin(q.x*.13+t*.3),60.);
  for(int i=0;i<4;i++){
    float n=float(i),y=mix(16.,-54.,.5+.5*sin(t*(.16+.03*n)+E.w*3.+n*1.6)),R=(.4+.17*h1(vec2(n,E.w)))*hollow(y),s=.06*sin(t*.5+n*2.);
    vec2 v=q-vec2((hollow(y)-R)*.75*sin(t*(.11+.02*n)+n*2.1+E.w),y);float e=length(v*vec2(1.+s,1.-s-.12))-R,h=clamp(.5+.5*(d-e)/3.,0.,1.);
    d=mix(d,e,h)-3.*h*(1.-h);
  }
  float low=smoothstep(-64.,25.,q.y),in_=smoothstep(.7,-.7,d),deep=smoothstep(0.,-9.,d);
  return mix(E.rgb*(.25+.9*low),mix(C,vec3(1.,.6,.1),deep*(.1+.55*low))*(.75+.35*low),in_);
}
void inGlass(){
  float r=hollow(l.y),u=clamp(l.x/max(r,1.),-1.,1.),under=P.y-K.z;
  // the glass bends what is behind it outward, so this goes on past the glass, where nothing shows it
  float a=step(1.,r)*clamp((r*1.7-abs(l.x))*.8,0.,1.)*clamp(under*.6+.5,0.,1.);if(a<=0.)discard;
  float z=sqrt(max(0.,1.-u*u)),s=sin(K.w),t=cos(K.w);vec3 N=normalize(vec3(u*t*.7,u*s*.7,z+.4)),at=vec3(P,z*r);
  // light goes some way into it, so its dark side is never as dark as a stone's would be
  vec3 c=C*(lightOn(at,N,1.)*.8+lightAround(at)*.25);
  c*=1.+.3*smoothstep(5.,1.,under);
  if(E.w>0.)c=lumps(r)*1.1;
  // The glass is brightest at its outline and doubles what is behind it, so what shows there is held down, or the two together would glow.
  c/=1.+.7*max(c.r,max(c.g,c.b));o=vec4(c*.46*(1.-.8*smoothstep(.75,1.25,abs(l.x)/max(r,1.)))*a,a);}
/** Snow shows a little where there is hardly any light, or a globe in the dark would be a grey ball. */
vec3 white(){vec3 at=vec3(P,20.);return held(C*(lightOn(at,vec3(0.,-.5,.86),1.)*.7+lightAround(at)*.5+.14));}
void snowing(){
  float r=hollow(l.y),a=smoothstep(1.,2.5,r-abs(l.x))*clamp(P.y-K.z,0.,1.)*smoothstep(-50.,-42.,l.y)*snow(l);if(a<=0.)discard;
  o=vec4(white(),1.)*a;}
void main(){
  if(K.x<.5){inGlass();return;}
  if(K.x>4.5){o=vec4(white(),1.)*smoothstep(1.,.5,length(l));return;}
  if(K.x>3.5){snowing();return;}
  // the edge wanders by where it is in the room, so that it is the same for all that overlap there
  float d=length(l);
  if(K.x>2.5){float k=max(0.,1.-d*d/1.5625);o=vec4(k*k,0,0,0);return;}
  d+=((ns(P*vec2(.04,.085))-.5)*.36+(ns(P*vec2(.1,.2)+7.)-.5)*.1)*smoothstep(.3,1.,d);
  float deep=clamp(((1.-d)*K.y+${LOW})/${SPAN},0.,1.);o=K.x<1.5?vec4(deep,0,0,0):vec4(0,deep,0,0);}`;

export const LAID_VERTEX = `uniform vec4 uBox;out vec2 v,P;
void main(){P=mix(uBox.xy,uBox.zw,vec2(gl_VertexID&1,gl_VertexID>>1));gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);v=gl_Position.xy*.5+.5;}`;

/** What lies on the floor and the walls. S: how far inside its edge each place is, in play units. Round it is a little shade, and its rim is thinner than the rest. */
export const LAID_FRAGMENT = `
in vec2 v,P;uniform sampler2D S;uniform vec3 uColour;uniform float uClear;out vec4 o;
${HELD}
void main(){
  vec2 m=texture(S,v).rg*${SPAN}-${LOW},e=max(fwidth(m),.05);bool low=m.r>=m.g;float deep=low?m.r:m.g,w=low?e.r:e.g;
  vec3 a=clamp((deep-vec3(-2.5,0,5))/w+.5,0.,1.);if(a.x<=0.)discard;
  vec2 k=vec2(ns(P*vec2(.02,.045)),ns(P*vec2(.02,.045)+40.))-.5;vec3 N=normalize(low?vec3(k.x*.3,-1.,.45):vec3(k*.3,1.)),at=vec3(P,low?(P.y-${f(FLOOR)})*.72:-168.);
  vec3 c=uColour*(lightOn(at,N,1.)*.75+lightAround(at)*.2);float white=smoothstep(0.,.9,min(uColour.r,min(uColour.g,uColour.b))/max(uColour.r,max(uColour.g,uColour.b)));
  // it shines a little, in long soft patches
  if(low)c+=lightAround(at)*.3*mix(uColour,vec3(1),.15+.85*white)*smoothstep(-.15,.45,k.y);
  // white takes a strong colour less than the floor round it does
  c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),.35*white);o=vec4(held(c)*mix(mix(.25*a.x,.5,a.y),.58,a.z),a.x)*(1.-uClear);
  // what can be seen through is seen by what it mirrors: long soft patches, and a thin bright rim
  if(uClear>0.)o.rgb+=held(lightAround(at)*uClear*a.y*(.05+.34*smoothstep(-.02,.2,ns(P*vec2(.012,.07)+9.)-.5)+.17*(1.-a.z))*vec3(.84,.96,1.08));}`;

/** What is in the air, where drops that are near each other run into one. S: how much there is at each place. */
export const AIR_FRAGMENT = `
in vec2 v;uniform sampler2D S;uniform vec3 uColour;uniform float uClear;out vec4 o;
${HELD}
float deep(vec2 q){float f=texture(S,q).r;return f/(f+.7);}
void main(){
  float f=texture(S,v).r;if(f<.05)discard;float a=clamp((f-.22)/max(fwidth(f),.02)+.5,0.,1.);if(a<=0.)discard;
  vec2 e=1.5/vec2(textureSize(S,0)),P=((v*2.-1.)-uMap.zw)/uMap.xy;
  vec3 N=normalize(vec3(deep(v-vec2(e.x,0))-deep(v+vec2(e.x,0)),deep(v+vec2(0,e.y))-deep(v-vec2(0,e.y)),.45)),at=vec3(P,10.);
  vec3 c=uColour*(lightOn(at,N,1.)*.7+lightAround(at)*.28);o=vec4(held(c)*.72,1.)*a*(1.-uClear);
  if(uClear>0.)o.rgb+=held(lightAround(at)*(.1+.65*(1.-N.z))*vec3(.84,.96,1.08)+shineOn(at,N,20.,1.))*a*uClear;}`;
