import { KIND_NAMES } from '../../data/glass.ts';
import { MOST_FLAMES } from '../../data/light.ts';

/** One vertex: the piece's middle, this corner from it, where the middle lay in the whole vessel, turn and size, then look. */
export const GLASS_SIZES = [2, 2, 2, 2, 4, 2];
export const GLASS_NAMES = ['c', 'q', 'm', 't', 'k', 'x'];

export const GLASS_VERTEX = `
in vec2 c,q,m,t;in vec4 k;in vec2 x;out vec2 l,P;flat out vec4 K;out vec2 X;flat out vec2 turn;flat out float sc;
void main(){float a=cos(t.x),b=sin(t.x);sc=t.y;turn=vec2(a,b);vec2 z=q*sc;P=c+vec2(z.x*a-z.y*b,z.x*b+z.y*a);l=m+q;K=k;X=x;gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/** What glass does with light: how it bends, colours and mirrors. */
const OPTICS = `
in vec2 l,P;flat in vec4 K;in vec2 X;flat in vec2 turn;flat in float sc;uniform sampler2D F,S;out vec4 o; // K: colour, kind, -, seed
vec4 prof(float y){return texture(F,vec2((y+110.)/220.,(K.y+.5)/${KIND_NAMES.length}.));}
vec3 tintOf(float h){return h<.5?vec3(.78,.035,.06):h<1.5?vec3(.93,.45,.04):h<2.5?vec3(.06,.58,.24):vec3(.06,.17,.80);}
vec3 soaks(){vec3 c=tintOf(K.x);c=mix(c,c.gbr,.07*(h1(vec2(K.w,3.))-.3));return -log(clamp(c,.02,.97));}
vec3 behind(vec2 d,float split,float blur){vec2 u=gl_FragCoord.xy/uPicture.xy,k=vec2(d.x,-d.y)*uPicture.z/uPicture.xy;return vec3(textureLod(S,u+k*(1.-split),blur).r,textureLod(S,u+k,blur).g,textureLod(S,u+k*(1.+split),blur).b);}
vec2 slope(vec3 L){vec3 H=normalize(L+vec3(0,0,1));return H.xy/max(H.z,.15);} // which way the glass must face to mirror a light
// The room's own lights, mirrored: the barred window, the furnace arch, and every flame.
vec3 mirror(vec3 at,vec3 N,float run){
  vec2 a=N.xy/max(N.z,.10);float p;vec3 L=toLight(uDay,at,uDayTint.a,p);
  vec2 w=a-slope(L);w.y+=run;w.x+=w.y*.10;vec2 s=smoothstep(vec2(.15,.27),vec2(.125,.24),abs(w));float bars=smoothstep(.006,.016,abs(w.x))*smoothstep(.006,.018,abs(fract(w.y/.16+.5)-.5)*.16);
  vec3 c=uDayTint.rgb*1.5*p*5.4*s.x*s.y*(.25+.75*bars);
  L=toLight(uFire,at,uFireTint.a,p);w=a-slope(L);w.y+=run*.5;c+=uFireTint.rgb*p*2.6*exp(-dot(w*vec2(3.2,1.7),w*vec2(3.2,1.7)));
  for(int i=0;i<${MOST_FLAMES};i++){if(uFlame[i].w<=0.)continue;L=toLight(uFlame[i],at,uFlameTint.a,p);w=a-slope(L);c+=uFlameTint.rgb*p*(6.*exp(-dot(w,w)*90.)+.7*exp(-dot(w,w)*7.));}
  return c+uAir.rgb*1.1*max(0.,.6-a.y);}
`;

export const GLASS_FRAGMENT = `${OPTICS}
void main(){
  vec4 pr=prof(l.y);float r=pr.x,ax=abs(l.x),dr=clamp(pr.z,-3.5,3.5);if(r<=.3||ax>=r)discard;float bd=(r-ax)*sc/sqrt(1.+pr.z*pr.z); // bd: to the outline
  vec3 s=soaks(),tint=exp(-s*.55);mat2 M=mat2(turn.x,turn.y,-turn.y,turn.x);
  float u=l.x/r,nz=sqrt(1.-u*u),th=asin(u),cut=0.;vec3 n=vec3(u,-dr,nz);
  if(pr.w>.5&&pr.w<1.5){float qx=ax-62.,qy=abs(l.y)-47.,q=max(qx,qy),gv=(q+14.)/3.2;vec2 gd=qx>qy?vec2(sign(l.x),0.):vec2(0.,sign(l.y));n=vec3(gd*(smoothstep(-9.,-1.,q)*1.3-gv*exp(-gv*gv)*1.1)+vec2(l.x/62.,l.y/47.)*.40,1.);nz=.85;cut=exp(-gv*gv)*.22;}
  else if(pr.w>.5){float a=th*3.4/1.5708*1.5+.5*step(1.,mod(l.y+200.,38.)/19.),fa=fract(a+.5)-.5,aq=(a-fa)/3.4*1.5708/1.5,yb=fract((l.y+200.)/19.)-.5;n=vec3(sin(mix(th,aq,.8)),-dr+yb*1.5,cos(mix(th,aq,.8)));cut=max(smoothstep(.38,.5,abs(fa)),smoothstep(.38,.5,abs(yb)))*.55;}
  float se=K.w;vec2 wb=vec2(ns(l*vec2(.05,.045)+se),ns(l*vec2(.05,.045)+se+31.))-.5;wb+=(vec2(ns(l*.16+se),ns(l*.16+se+9.))-.5)*.10;
  n=normalize(normalize(n)+vec3(wb*.17,0.));vec3 N=vec3(M*n.xy,n.z),at=vec3(P,nz*r*sc);
  float ch=2.*r*nz,ri=pr.y,cav=ri>ax?2.*sqrt(ri*ri-ax*ax):0.,g=(ch-cav)*sc,sol=1.-cav/ch; // sol: 0 thin wall, 1 solid glass
  float bub=0.;{vec2 b=l/9.+se,i=floor(b);if(h1(i)>.80){vec2 c=fract(b)-.5-(vec2(h1(i+1.),h1(i+2.))-.5)*.5;c.y*=.7;float R=.05+.10*h1(i+5.),d=length(c)/R;if(d<1.)bub=(d>.62?-.35:.0)+step(length(c/R-vec2(-.3,-.35)),.32)*1.1;}}
  vec3 T=exp(-s*(g/31.+.06));vec2 off=mix(N.xy*(7.+26.*u*u),-N.xy*r*sc*1.7,sol*sol);
  vec3 c=behind(off,.05+.10*sol,1.1)*T*2.0;
  // light carried inside: it goes in on the side that faces it and pools, coloured, on the far side
  vec3 deep=exp(-s*(.5+g/60.)),far=lightOn(at,vec3(-N.xy,N.z*.35),1.),near=lightOn(at,N,1.);
  c+=deep*far*(.10+.62*pow(1.-nz,1.4))*(.35+.65*sol)+deep*near*(.05+.14*sol);
  float fr=.045+.75*pow(1.-clamp(N.z,0.,1.),4.),run=l.y*sc*.0095;
  if(cav>0.)c+=mirror(at,normalize(vec3(-N.xy*1.1,max(nz,.12))),run)*T*tint*.030; // the far wall mirrors too, through the colour
  c+=mirror(at,N,run)*fr*(1.-.4*cut);
  float rim=smoothstep(3.,.3,bd);c+=tint*cut*near*.5+mix(tint,vec3(1),.35)*rim*(near*.22+far*.10);
  c*=1.+bub;float al=clamp(bd*1.1,0.,1.);o=vec4(c*al,al);}`;
