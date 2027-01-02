import { COLOURS } from '../../data/colours.ts';
import { KIND_NAMES } from '../../data/glass.ts';
import { MOST_FLAMES } from '../../data/light.ts';
import { f } from './sides.ts';
import { CUT, NOT_GLASS, STUFF } from './stuff.ts';

/** How far a thin wall bends what is behind it outward, for how far out the wall is. */
export const BENDS = '(7.+26.*u*u)';

/**
 * One vertex: the piece's middle, this corner from it, where the middle lay in the whole vessel, then turn, size, how brightly it
 * is lit up and how many walls of glass it stands behind, its look, and the heights between which it is left: where it was snapped off above, and below.
 */
export const GLASS_SIZES = [2, 2, 2, 4, 4, 2];
export const GLASS_NAMES = ['c', 'q', 'm', 't', 'k', 'x'];

/** Loose glass is a piece tumbling: `t` also holds the way its axis lies and how far it has turned over. */
export const SHARD_SIZES = [2, 2, 2, 4, 4, 2];
/**
 * In the air it has depth as well. `r`: which way is out across this edge, then 0 for the face or 1 and 2 for the outer and inner side of
 * the broken edge, then 1, or 0 for glass that stays flat. `z`: how far out the piece's middle is, how far from that a corner may lie, and
 * how thick the edge is.
 */
export const SOLID_SIZES = [...SHARD_SIZES, 4, 3];
export const SOLID_NAMES = [...GLASS_NAMES, 'r', 'z'];
export const SHARD_VERTEX = `
in vec2 c,q,m;in vec4 t,k;in vec2 x;in vec4 r;in vec3 z;uniform sampler2D F;
out vec2 l,P;flat out vec4 K;out vec2 X;flat out vec2 turn;flat out float sc,rim;flat out vec3 M0,M1,M2;out vec3 V;out float across;
// The wall at a place on the vessel: how far out it is, and which way it faces. A pressed brick is flat.
vec4 wall(vec2 at,vec4 p){if(p.w>.5&&p.w<1.5)return vec4(0,0,1,0);float u=clamp(at.x/max(p.x,1.),-1.,1.),z=sqrt(1.-u*u);return vec4(normalize(vec3(u,-clamp(p.z,-3.5,3.5),z+.02)),z*p.x);}
void main(){
  float cr=cos(t.x),sr=sin(t.x),cp=cos(t.z),sp=sin(t.z),ct=cos(t.w),st=sin(t.w);sc=t.y;turn=vec2(cr,sr);l=m+q;K=k;X=vec2(x.x*sc,x.y);
  vec4 p=texture(F,vec2((l.y+110.)/220.,(k.y+.5)/${KIND_NAMES.length}.)),w=wall(l,p);
  // seen from behind, the face is the inner side of the wall
  float inner=r.z>.5?r.z-1.:smoothstep(.12,-.12,ct);
  vec3 o=vec3(q,z.y*tanh(clamp((w.w-z.x)/max(z.y,1.),-9.,9.))*r.w)-w.xyz*z.z*inner*r.w;
  vec2 ax=vec2(cp,sp),pp=vec2(-sp,cp);vec3 A0=vec3(ax,0),A1=vec3(pp,0),ex=A0*ax.x+vec3(pp*ct,st)*pp.x,ey=A0*ax.y+vec3(pp*ct,st)*pp.y,ez=vec3(-pp*st,ct);
  mat3 Z=mat3(cr,sr,0,-sr,cr,0,0,0,1);M0=Z*ex;M1=Z*ey;M2=Z*ez;mat3 M=mat3(M0,M1,M2);
  // out across the edge, and along the wall
  vec3 out_=vec3(r.xy,0);V=M*normalize(out_-w.xyz*dot(out_,w.xyz));rim=min(r.z,1.);across=r.z-1.;
  vec3 v=M*o;v.xy*=sc*(1.+v.z*sc/420.*k.z);P=c+v.xy;gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

export const GLASS_VERTEX = `
in vec2 c,q,m;in vec4 t,k;in vec2 x;out vec2 l,P;flat out vec4 K;out vec2 X;flat out vec2 turn;flat out float sc,lit,walls;
void main(){float a=cos(t.x),b=sin(t.x);sc=t.y;lit=t.z;walls=t.w;turn=vec2(a,b);vec2 z=q*sc;P=c+vec2(z.x*a-z.y*b,z.x*b+z.y*a);l=m+q;K=k;X=x;gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

const colour = (c: readonly number[]) => `vec3(${c.map(v => v.toFixed(3)).join()})`;
/** The colours glass comes in, by number. */
export const TINT = `const vec3 TINTS[${COLOURS.length}]=vec3[](${COLOURS.map(c => colour(c.glass)).join()});vec3 tintOf(float h){return TINTS[int(h+.5)];}`;

/** What glass does with light, for a program that has a place `l` in the glass and its look `K`: how it colours and mirrors. */
export const CARRIES = `${TINT}
vec3 soaks(){vec3 c=tintOf(K.x);c=mix(c,c.gbr,.07*(h1(vec2(K.w,3.))-.3));return -log(clamp(c,.02,.97));}
// Light carried inside the glass, coloured by it. It goes in on the side that faces a light and pools on the far side, and some
// comes from everywhere. edge: 0 where the glass is seen flat on, 1 where it turns away. sol: 0 a thin wall, 1 solid glass.
// far, near, all: the light on its far side, on this side, and from everywhere.
vec3 carries(vec3 s,float g,float edge,float sol,vec3 far,vec3 near,vec3 all){
  return exp(-s*(.5+g/60.))*(far*(.07+.65*pow(edge,1.4))*(.35+.65*sol)+near*(.04+.14*sol))
    +exp(-s*(.95+g/60.))*all*(.045+.33*pow(edge,1.3)+.20*sol)*(.45+1.1*ns(l*vec2(.03,.05)+K.w));}
vec3 carried(vec3 s,float g,float edge,float sol,vec3 at,vec3 N){return carries(s,g,edge,sol,lightOn(at,vec3(-N.xy,N.z*.35),1.),lightOn(at,N,1.),lightAround(at));}
vec2 slope(vec3 L){vec3 H=normalize(L+vec3(0,0,1));return H.xy/max(H.z,.15);} // which way the glass must face to mirror a light
// How bright the barred window is in a mirror, this far from its middle.
float panes(vec2 w){w.x+=w.y*.10;vec2 s=smoothstep(vec2(.15,.27),vec2(.125,.24),abs(w));float bars=smoothstep(.006,.016,abs(w.x))*smoothstep(.006,.018,abs(fract(w.y/.16+.5)-.5)*.16);return s.x*s.y*(.25+.75*bars);}
// The furnace arch and the air, mirrored by glass that leans this way.
vec3 arch(vec3 at,vec2 a,float run){float p;vec3 L=toLight(uFire,at,uFireTint.a,p);vec2 w=a-slope(L);w.y+=run*.5;return uFireTint.rgb*p*2.6*exp(-dot(w*vec2(3.2,1.7),w*vec2(3.2,1.7)))+uAir.rgb*1.1*max(0.,.6-a.y);}
// The first few flames, mirrored the same way.
vec3 flames(vec3 at,vec2 a,int many){
  vec3 c=vec3(0);for(int i=0;i<many;i++){if(uFlame[i].w<=0.)break;float p;vec3 L=toLight(uFlame[i],at,uFlameTint.a,p);vec2 w=a-slope(L);c+=uFlameTint.rgb*p*(6.*exp(-dot(w,w)*90.)+.7*exp(-dot(w,w)*7.));}
  return c;}
// The room's own lights, mirrored: the barred window, the furnace arch, and every flame.
vec3 mirror(vec3 at,vec3 N,float run){vec2 a=N.xy/max(N.z,.10);float p;vec3 L=toLight(uDay,at,uDayTint.a,p);return uDayTint.rgb*1.5*p*5.4*panes(a-slope(L)+vec2(0,run))+arch(at,a,run)+flames(at,a,${MOST_FLAMES});}
`;

/** The same for a picture of glass, and how it bends what is behind it. */
export const OPTICS = `
in vec2 l,P;flat in vec4 K;in vec2 X;flat in vec2 turn;flat in float sc;uniform sampler2D F,S;out vec4 o; // K: colour, kind, how warm, seed
vec4 prof(float y){return texture(F,vec2((y+110.)/220.,(K.y+.5)/${KIND_NAMES.length}.));}
// How far inside its broken edge a snapped piece is here. The edge has teeth, and they are small where the glass was narrow. Wood comes off clean.
float fromEnd(float end,float side){if(abs(end)>500.)return 99.;vec4 p=prof(end+side);float a=p.w>${f(CUT.wood - 0.5)}?.01:min(9.,p.x*.35),t=l.x/max(a*.9,1.)+K.w;return (l.y-end)*side-a*mix(h1(vec2(floor(t),7.)),h1(vec2(floor(t)+1.,7.)),fract(t));}
float fromBreak(){return min(fromEnd(X.x,1.),fromEnd(X.y,-1.));}
vec3 behind(vec2 d,float split,float blur){vec2 u=gl_FragCoord.xy/uPicture.xy,k=vec2(d.x,-d.y)*uPicture.z/uPicture.xy;return vec3(textureLod(S,u+k*(1.-split),blur).r,textureLod(S,u+k,blur).g,textureLod(S,u+k*(1.+split),blur).b);}
${CARRIES}${STUFF}`;

export const GLASS_FRAGMENT = `${OPTICS}flat in float lit,walls;
void main(){
  vec4 pr=prof(l.y);float r=pr.x,ax=abs(l.x),dr=clamp(pr.z,-3.5,3.5);if(r<=.3||ax>=r)discard;float bd=min((r-ax)/sqrt(1.+pr.z*pr.z),fromBreak())*sc;if(bd<=0.)discard; // bd: to the outline
  vec3 s=soaks(),tint=exp(-s*.55);mat2 M=mat2(turn.x,turn.y,-turn.y,turn.x);
  float u=l.x/r,nz=sqrt(1.-u*u),th=asin(u),cut=0.,groove=0.;vec3 n=vec3(u,-dr,nz);
  if(pr.w>${NOT_GLASS}){vec3 m=normalize(n);float al=clamp(bd*1.1,0.,1.);o=vec4(stuff(pr.w,l,u,vec3(M*m.xy,m.z),vec3(P,nz*r*sc),M)*pow(.8,walls)*al,al);return;}
  if(pr.w>.5&&pr.w<1.5){float qx=ax-62.,qy=abs(l.y)-47.,q=max(qx,qy),gv=(q+14.)/3.2;vec2 gd=qx>qy?vec2(sign(l.x),0.):vec2(0.,sign(l.y));n=vec3(gd*(smoothstep(-9.,-1.,q)*1.3-gv*exp(-gv*gv)*1.1)+vec2(l.x/62.,l.y/47.)*.40,1.);nz=.85;cut=exp(-gv*gv)*.22;}
  else if(pr.w>1.5&&pr.w<2.5){float a=th*10.;n=normalize(vec3(sin(th+cos(a)*.5),-dr,nz));cut=.5*pow(.5+.5*sin(a),4.);groove=pow(.5-.5*sin(a),2.);}
  else if(pr.w>.5){float a=th*3.4/1.5708*1.5+.5*step(1.,mod(l.y+200.,38.)/19.),fa=fract(a+.5)-.5,aq=(a-fa)/3.4*1.5708/1.5,yb=fract((l.y+200.)/19.)-.5;n=vec3(sin(mix(th,aq,.8)),-dr+yb*1.5,cos(mix(th,aq,.8)));cut=max(smoothstep(.38,.5,abs(fa)),smoothstep(.38,.5,abs(yb)))*.55;}
  float se=K.w;vec2 wb=vec2(ns(l*vec2(.05,.045)+se),ns(l*vec2(.05,.045)+se+31.))-.5;wb+=(vec2(ns(l*.16+se),ns(l*.16+se+9.))-.5)*.10;
  n=normalize(normalize(n)+vec3(wb*.17,0.));vec3 N=vec3(M*n.xy,n.z),at=vec3(P,nz*r*sc);
  float ch=2.*r*nz,ri=pr.y,cav=ri>ax?2.*sqrt(ri*ri-ax*ax):0.,g=(ch-cav)*sc,sol=1.-cav/ch; // sol: 0 thin wall, 1 solid glass
  float bub=0.;{vec2 b=l/9.+se,i=floor(b);if(h1(i)>.80){vec2 c=fract(b)-.5-(vec2(h1(i+1.),h1(i+2.))-.5)*.5;c.y*=.7;float R=.05+.10*h1(i+5.),d=length(c)/R;if(d<1.)bub=(d>.62?-.35:.0)+step(length(c/R-vec2(-.3,-.35)),.32)*1.1;}}
  vec3 T=exp(-s*(g/31.+.06));vec2 off=mix(N.xy*${BENDS},-N.xy*r*sc*1.7,sol*sol);
  vec3 c=behind(off,.05+.10*sol,1.1)*T*2.0;
  c+=carried(s,g,1.-nz,sol,at,N);
  float fr=.045+.75*pow(1.-clamp(N.z,0.,1.),4.),run=l.y*sc*.0095;
  if(cav>0.)c+=mirror(at,normalize(vec3(-N.xy*1.1,max(nz,.12))),run)*T*tint*.030; // the far wall mirrors too, through the colour
  c+=mirror(at,N,run)*fr*(1.-.4*cut);
  float rim=smoothstep(3.,.3,bd);vec3 near=lightOn(at,N,1.);c+=tint*cut*near*.5+mix(tint,vec3(1),.35)*rim*(near*.22+lightAround(at)*.05);
  c+=vec3(1.,.36,.09)*min(K.z,1.)*1.4*smoothstep(9.,0.,bd);
  // glass out of the furnace: its own colour is gone, yellow-white inside and red toward its edge, and it throws its light whatever shines on it
  if(K.z>1.){float h=clamp(nz*.75+.35*ns(l*.045+se)+.25*sol-.12,0.,1.);c=c*.12+mix(vec3(1.5,.16,.02),mix(vec3(2.,.62,.08),vec3(2.5,1.7,.75),smoothstep(.55,.95,h)),smoothstep(.15,.6,h));}
  c+=lit*exp(-s*1.5)*(.45+.9*pow(1.-nz,1.5)+.35*sol); // light from inside, brightest where the glass is deep
  // behind a wall it is darker, and that wall still shows a little
  c*=(1.+bub)*(1.-.5*groove)*pow(.8,walls);float al=clamp(bd*1.1,0.,1.)*(walls>0.?.82:1.);o=vec4(c*al,al);}`;

const SHARD_FACE = `${OPTICS}flat in vec3 M0,M1,M2;
void face(){
  vec4 pr=prof(l.y);float r=pr.x,ax=abs(l.x),dr=clamp(pr.z,-3.5,3.5),e=X.x;if(r<=.3||ax>=r)discard;mat3 M=mat3(M0,M1,M2);
  if(pr.w>${NOT_GLASS}){vec3 n=M*normalize(vec3(l.x/r,-dr,1.));if(n.z<0.)n=-n;float al=clamp(e*1.2,0.,1.)*clamp((r-ax)*sc,0.,1.)*(X.y>0.?1.-.28*X.y:1.+X.y);o=vec4(stuff(pr.w,l,l.x/r,n,vec3(P,20.),mat2(1))*al,al);return;}
  vec3 s=soaks(),tint=exp(-s*.55);float u=l.x/r,nz=sqrt(1.-u*u);vec2 wb=vec2(ns(l*.13+K.w),ns(l*.13+K.w+9.))-.5;
  vec3 N=M*normalize(normalize(vec3(u*.75,-dr*.35,nz+.15))+vec3(wb*.35,0));if(N.z<0.)N=-N;
  vec2 ge=vec2(dFdx(e),-dFdy(e));ge/=max(length(ge),1e-4);float bv=smoothstep(4.6,1.,e),rip=sin(e*2.1+wb.x*14.)*smoothstep(9.,3.,e)*.22; // ge: toward the middle. bv: the ground edge
  // K.z: 0 while it still stands where it was in the vessel, 1 once it is on its own. One wall of the glass, so clearer than the whole.
  vec3 B=normalize(N-vec3(ge,0.)*(bv*1.2+rip)*K.z),at=vec3(P,20.);float g=(6.5/(.28+N.z)+bv*9.*K.z)*min(sc,1.4),edge=mix(1.-nz,(1.-N.z)*.8,K.z);
  vec3 c=behind(mix(N.xy*12.,B.xy*30.,K.z),.07,1.1*(1.-K.z))*exp(-s*(g/26.+.06))*2.0+carried(s,g,edge,.10,at,mix(N,B,K.z))*1.2;
  c+=mirror(at,B,l.y*sc*.0095*(1.-K.z))*(.045+.7*pow(1.-clamp(B.z,0.,1.),3.))*mix(tint,vec3(1),.5)+shineOn(at,B,110.,1.)*mix(tint,vec3(1),.5)*.07;
  c+=mix(tint,vec3(1),.30)*(1.-smoothstep(.4,2.2,e))*(lightOn(at,normalize(vec3(ge,.3)),1.)*.55+lightAround(at)*.05);
  float al=clamp(e*1.2,0.,1.)*clamp((r-ax)*sc,0.,1.);al*=X.y>0.?mix(1.,smoothstep(0.,16.,e)*.72,X.y):1.+X.y;o=vec4(c*al,al);}`;

export const SHARD_FRAGMENT = `${SHARD_FACE}
flat in float rim;in vec3 V;in float across;
void main(){
  if(rim<.5){face();return;}
  // Only what faces us shows. The far side of the edge is behind the face.
  vec3 N=normalize(V);if(N.z<=0.||K.z<=0.)discard;
  vec2 b=l*.22+K.w;N=normalize(N+vec3(ns(b)-.5,ns(b+17.)-.5,0.)*.7);
  vec3 s=soaks(),tint=exp(-s*.55),at=vec3(P,20.);
  // Light has come a long way through the glass to get here, so it is deeper in colour than the face, and bright only where it mirrors a light.
  vec3 c=behind(N.xy*24.,.09,1.2)*exp(-s*2.4)*.9+carried(s,75.,.55,.5,at,N)*.5;
  c+=(mirror(at,N,0.)*(.04+.5*pow(1.-clamp(N.z,0.,1.),4.))+shineOn(at,N,26.,1.)*.34)*mix(tint,vec3(1),.45);
  float w=max(fwidth(across),1e-4),al=clamp(min(across,1.-across)/w+.5,0.,1.)*K.z;al*=X.y>0.?1.-.5*X.y:1.+X.y;o=vec4(c*al,al);}`;

/** A crack: place, place in the vessel, then across it from -1 to 1 with which way across is, how wide, look with how new it is, and the heights between which the piece is left. */
export const CRACK_SIZES = [2, 2, 4, 4, 2];
export const CRACK_NAMES = ['p', 'l_', 'a', 'k', 'x'];
export const CRACK_VERTEX = `
in vec2 p,l_,x;in vec4 a,k;out vec2 l,P;flat out vec4 K;out vec4 A;out vec2 X;flat out vec2 turn;flat out float sc;
void main(){l=l_;P=p;K=k;A=a;X=x;turn=vec2(1,0);sc=1.;gl_Position=vec4(p*uMap.xy+uMap.zw,0,1);}`;
export const CRACK_FRAGMENT = `${OPTICS}in vec4 A;
void main(){
  vec4 pr=prof(l.y);if(abs(l.x)>=pr.x-.3||fromBreak()<0.||pr.w>${NOT_GLASS})discard;vec3 tint=exp(-soaks()*.35),at=vec3(P,18.);vec2 n=normalize(A.yz);float d=A.x*A.w,w=A.w*.16,aa=max(fwidth(d),.02);
  // two faces with a gap between them: each catches the lights it faces, and the break goes down into the glass to one side
  float core=smoothstep(w+aa,w-aa*.5,abs(d)),deep_=smoothstep(A.w,w,d)*step(0.,d),dark=smoothstep(A.w*.75,w,-d)*step(d,0.),glint=.25+1.5*pow(ns(l*.16+K.w),1.6);
  vec3 one=lightOn(at,normalize(vec3(n,.18)),1.)+shineOn(at,normalize(vec3(n*.6+(ns(l*.2+K.w)-.5)*.6,1.)),30.,1.)*.5,two=lightOn(at,normalize(vec3(-n,.18)),1.);
  vec3 c=mix(tint,vec3(1),.40)*(one*.85+two*.40+lightAround(at)*.07)*glint*core+tint*(one*.5+two*.3)*deep_*deep_*glint;
  c+=mix(tint,vec3(1),.6)*K.z*core*.8;float al=max(core*.45,max(deep_*deep_*.30,dark*dark*.45));o=vec4(c,al);}`;
