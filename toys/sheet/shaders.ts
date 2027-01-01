import { MOST_FLAMES } from '../../src/data/light.ts';
import { CARRIES, OPTICS } from '../../src/draw/shaders/glass.ts';

const THICK = 8;
/** Where a place on the sheet is seen. `e.z` is 1 at the back of a broken edge. */
const LIES = `
uniform vec2 at,mid,ax;uniform vec4 lie;
mat3 lies(){float ct=cos(lie.y),st=sin(lie.y),cr=cos(lie.x),sr=sin(lie.x);vec2 pp=vec2(-ax.y,ax.x);vec3 A0=vec3(ax,0),A1=vec3(pp*ct,st);
  return mat3(cr,sr,0,-sr,cr,0,0,0,1)*mat3(A0*ax.x+A1*pp.x,A0*ax.y+A1*pp.y,vec3(-pp*st,ct));}
vec2 placed(mat3 M,vec2 q,float back){vec3 v=M*vec3(q-mid,-back*${THICK}.);v.xy*=1.+v.z/420.;vec2 P=at+v.xy;return P+(vec2(1230.,560.)-P)*(-v.z*.0011)*step(.5,back);}
invariant gl_Position;`;
/** Which way the glass faces. Rolled glass is never quite flat, which bends what is seen through it. Its mirror is left straight: bent bars look like cracks. */
const FACES = `
vec3 flat_(vec2 l){return vec3(l*vec2(.0021,.0019),1.);}
vec2 wave(vec2 l,float seed){return (vec2(ns(l*.009+seed),ns(l*.009+seed+9.))-.5)*.3+(vec2(ns(l*.05),ns(l*.05+9.))-.5)*.08;}
vec3 near(vec3 N){return N.z<0.?-N:N;}`;

/** e: what it is (0 face, 1 broken edge, 2 crack), how far across it or in from its edge, front or back, and when it is first seen. */
export const VERTEX = `${LIES}
in vec2 q,n;in vec4 e;out vec2 l,P;out vec3 E;flat out float born;flat out vec4 K;out vec2 X;flat out vec2 turn;flat out float sc;flat out vec3 M0,M1,M2;out vec3 V;
void main(){
  mat3 M=lies();M0=M[0];M1=M[1];M2=M[2];P=placed(M,q,e.z);
  l=q;E=e.xyz;born=e.w;K=vec4(lie.z,0,0,lie.w);X=vec2(0);turn=vec2(cos(lie.x),sin(lie.x));sc=1.;V=M*vec3(n,0);gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

const PICTURE = `${OPTICS}in vec3 E,V;flat in float born;flat in vec3 M0,M1,M2;uniform float now;`;
/** A crack in glass that still hangs together. */
export const CRACK = `${PICTURE}
void main(){
  if(now<born)discard;vec3 tint=exp(-soaks()*.55),at=vec3(P,20.);
  vec2 n=normalize(V.xy+1e-5);float d=abs(E.y),w=max(fwidth(E.y),.05),core=smoothstep(.34+w,.34-w*.5,d),glint=.35+1.5*pow(ns(l*.05+K.w),2.);
  vec3 c=(lightOn(at,normalize(vec3(n,.2)),1.)+lightOn(at,normalize(vec3(-n,.2)),1.)*.6+shineOn(at,normalize(vec3(n*.5,1.)),26.,1.))*glint*core*mix(tint,vec3(1),.5);
  c+=vec3(.9,1.,.96)*core*exp(-(now-born)*9.)*.5;float al=max(core*.4,smoothstep(1.,.2,d)*step(0.,E.y)*.38);o=vec4(c,al);}`;
/** The side of the glass where it is broken through. */
export const BROKEN = `${PICTURE}
void main(){
  vec3 s=soaks(),tint=exp(-s*.55),at=vec3(P,20.),N=normalize(V+vec3(ns(l*.2)-.5,ns(l*.2+17.)-.5,.35));if(N.z<0.)N=-N;
  vec3 c=behind(N.xy*20.,.09,1.2)*exp(-s*1.6)+carried(s,60.,.7,.5,at,N)*.9+(mirror(at,N,0.)*.06+shineOn(at,N,22.,1.)*.4)*mix(tint,vec3(1),.5);
  float a=smoothstep(0.,.12,E.z)*smoothstep(1.,.88,E.z)*.35+.65;o=vec4(c*a,a);}`;
/**
 * The light in a face is worked out only at the corners of the mesh, which lie closer together than any of it changes.
 * A: light the glass adds whether or not it ends nearby. T: how much it has turned.
 * D: where the glass must lean to mirror the window, how bright that is, and how much it mirrors.
 * F: which way it faces. The window's bars and the flames are small, so they are found in every pixel. lit: how many flames may burn.
 * B: how it leans as it bends what is behind it, which is seen at U.
 */
const LIT = `in vec2 q;out vec2 l,U,B;flat out vec4 K;out vec3 A,F;out vec4 D;flat out float T;flat out int lit;
${CARRIES}${FACES}
vec3 N,here;
void light(mat3 M){
  vec2 P=placed(M,q,0.);l=q;K=vec4(lie.z,0,0,lie.w);F=M*flat_(l);T=1.-abs(M[2].z);here=vec3(P,20.);
  N=near(normalize(M*normalize(flat_(l)+vec3(wave(l,K.w),0))));vec3 G=near(normalize(F));
  float p,mirrors=.05+.6*pow(1.-clamp(N.z,0.,1.),3.);vec3 L=toLight(uDay,here,uDayTint.a,p);D=vec4(slope(L)-vec2(0,l.y*.0012),p*8.1*mirrors,mirrors);lit=0;for(int i=0;i<${MOST_FLAMES};i++)if(uFlame[i].w>0.)lit=i+1;
  A=arch(here,G.xy/max(G.z,.10),l.y*.0012)*mirrors+shineOn(here,N,60.,1.)*.05;
  gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);B=N.xy*uMap.xy*.5;U=gl_Position.xy*.5+.5;}`;
const SEEN = `in vec2 l,U,B;in vec3 A,F;in vec4 D;flat in vec4 K;flat in float T;flat in int lit;uniform sampler2D S;out vec4 o;
${CARRIES}
vec3 mirrored(){vec3 at=vec3(((gl_FragCoord.xy/uPicture.xy)*2.-1.-uMap.zw)/uMap.xy,20.);vec2 a=F.xy*(F.z<0.?-1.:1.)/max(abs(F.z),.10*length(F));return uDayTint.rgb*D.z*panes(a-D.xy)+flames(at,a,lit)*D.w;}`;

/** Well inside the glass, where what it carries is the same kind of light too, and goes into A. C: how it colours what is behind it. */
export const FACE_VERTEX = `${LIES}${LIT}
flat out vec3 C;
void main(){light(lies());vec3 s=soaks();A+=carried(s,14.,.05+.55*T,.0,here,N)*(.38+.4*T);C=exp(-s*(.42+.5*T))*1.5;U+=B*9.;}`;
export const FACE = `${SEEN}
flat in vec3 C;
void main(){o=vec4(textureLod(S,U,.3).rgb*C+A+mirrored(),1);}`;

/** Where the glass ends nearby. e: 0 there, and 1 at the corners farther in. J, G, H: the light on its far side, on this side, and from everywhere. */
export const RIM_VERTEX = `${LIES}${LIT}
in float e;out float E;out vec3 J,G,H;
void main(){light(lies());E=e;J=lightOn(here,vec3(-N.xy,N.z*.35),1.);G=lightOn(here,N,1.);H=lightAround(here);}`;
export const RIM = `${SEEN}
in float E;in vec3 J,G,H;
void main(){
  vec3 s=soaks();float edge=smoothstep(.55,.0,E);vec2 d=B*(9.+20.*edge);
  vec3 c=vec3(textureLod(S,U+d*.94,.3).r,textureLod(S,U+d,.3).g,textureLod(S,U+d*1.06,.3).b)*exp(-s*(.42+.5*T+.5*edge))*1.5;
  c+=carries(s,14.+30.*edge,.05+.55*T+.3*edge,.0,J,G,H)*(.38+.4*T)+A+mirrored();
  o=vec4(c+mix(exp(-s*.55),vec3(1),.35)*smoothstep(.16,.02,E)*(H*.12+G*.25),1);}`;
