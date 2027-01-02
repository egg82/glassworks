import { BEAM, PLAY } from '../../data/room.ts';
import { FURNACE, MOONBEAM, NEAR_Z, SIDE, WALL_Z, WINDOW } from '../../data/light.ts';
import { CELLAR_WALL } from './cellar.ts';
import { PANTRY_WALL } from './pantry.ts';
import { PARLOUR_WALL } from './parlour.ts';
import { ROSE } from './recess.ts';
import { EYE, f, SIDES } from './sides.ts';
import { SMITHY_WALL } from './smithy.ts';

/** Where the back wall meets the floor. */
export const SKIRTING = SIDE.foot;

const BRICKS = `
float bricks(vec2 p,out vec2 id,out float face){
  vec2 b=vec2(p.x/52.,p.y/19.);b.x+=mod(floor(b.y),2.)*.5;id=floor(b);
  vec2 q=abs(fract(b)-.5)*vec2(52.,19.),e=vec2(26.,9.5)-q;float j=ns(p*.11)*2.2+ns(p*.33)*1.2;
  face=smoothstep(1.2,3.4,min(e.x,e.y)-j*.55);return face*(2.4+1.6*h1(id))+fbm(p*.10+id*7.)*2.6*(.4+face*.6);}
void wall(vec2 p,out vec3 N,out vec3 base){
  vec2 id,z;float m,o,h=bricks(p,id,m),hx=bricks(p+vec2(1,0),z,o),hy=bricks(p+vec2(0,1),z,o);
  N=normalize(vec3(h-hx,h-hy,1.7));float dirt=smoothstep(.25,.75,fbm(p*vec2(.02,.006)+9.));
  base=mix(vec3(.15,.125,.11),mix(vec3(.23,.115,.08),vec3(.15,.10,.09),h1(id+3.)),m)*(.45+.9*h1(id))*(.45+.8*fbm(p*.012+4.))*mix(1.,.45,dirt);}
`;

export const ARCHWAY = `
float archway(vec2 p,vec2 foot,float w,float h){vec2 q=p-foot;float top=-(h-w);return q.y<top?length(q-vec2(0,top))-w:max(abs(q.x)-w,q.y);}
`;

const STONE = `${ARCHWAY}
// an arch of cut stones round an opening: d is the distance outside it, a the way round
void arch(vec2 p,float d,float a,float count,inout vec3 N,inout vec3 base){
  if(d<0.||d>34.)return;float s=fract(a*count),e=min(min(s,1.-s)*40.,min(d,34.-d));float k=smoothstep(.5,4.,e);
  base=vec3(.25,.22,.20)*(.55+.6*fbm(p*.06))*mix(.3,1.,k)*(.75+.4*h1(vec2(floor(a*count),3.)));N=normalize(vec3((vec2(ns(p*.3),ns(p*.3+4.))-.5)*.5,1.));}
`;

/** How far into the side walls the beam goes: they are nearer than it from there on. */
const BEAM_ENDS = 96;

export const MOON = `
// the window's shape at a place on its wall, soft by a few units, with the shadows of its bars
float pane(vec2 w,float soft){vec2 q=w-vec2(${f(WINDOW.far)},${f(WINDOW.bottom)});float bars=smoothstep(0.,soft*.5,abs(q.x)+1.)*smoothstep(0.,soft*.6,abs(fract(q.y/54.)-.5)*54.+1.);
  return smoothstep(soft,-soft,archway(w,vec2(${f(WINDOW.far)},${f(WINDOW.bottom)}),${f(WINDOW.halfWidth)},${f(WINDOW.bottom - WINDOW.top)}))*mix(1.,bars,.6);}
// how much moonlight reaches a place this far out from the back wall: back along the beam to the window's wall
float moon(vec3 at,float soft){float t=at.x/${f(MOONBEAM.across)};return t<=0.?0.:pane(vec2(at.z+t,at.y-t*${f(MOONBEAM.down)}),soft);}
`;

/**
 * The room, painted once: colour and how much of the window a place can see, then which way the surface faces, how far
 * back it is, and how light the night is behind it. `R` turns the target's pixels into places, and `stuff` is the number of what the walls are made of.
 */
export const PAINT = `
in vec2 v;uniform vec4 R;uniform float stuff;layout(location=0)out vec4 A;layout(location=1)out vec4 B;
${SIDES}${BRICKS}${PANTRY_WALL}${PARLOUR_WALL}${SMITHY_WALL}${CELLAR_WALL}${STONE}${ROSE}${MOON}
// the wall at p, whatever it is made of. px is the size of a pixel there
void surface(vec2 p,float px,out vec3 N,out vec3 base){if(stuff>3.5)cellar(p,N,base);else if(stuff>2.5)smithy(p,N,base);else if(stuff>1.5)parlour(p,px,N,base);else if(stuff>.5)pantry(p,px,N,base);else wall(p,N,base);}
void main(){
  vec2 p=vec2(v.x,1.-v.y)*R.xy+R.zw;vec3 N=vec3(0,0,1),base;float day,back=1.,open=0.,side=p.x<${f(PLAY.width / 2)}?-1.:1.;
  // courses of bare brick don't quite meet in the corner, and neither do rough stones
  bool rough=stuff>3.5,bare=stuff<.5||stuff>2.5&&!rough;float d=side<0.?-p.x:p.x-${f(PLAY.width)},uneven=rough?(fbm(vec2(p.y*.03,side))-.5)*22.:!bare?0.:(h1(vec2(floor(p.y/19.),side))-.5)*9.,px=fwidth(v.x)*R.x;vec3 w=sideAt(vec2(p.x+(abs(d)<14.?side*uneven:0.),p.y));
  bool beam=p.y>${f(BEAM - 34)}&&p.y<${f(BEAM)}&&d<${f(BEAM_ENDS)};
  if(beam){
    back=.35;float y=p.y-${f(BEAM - 34)},fl=smoothstep(3.,5.,min(y,34.-y));base=vec3(.085,.078,.078)*(.5+.9*fbm(p*vec2(.03,.12)));N=normalize(vec3(0.,(y-17.)/34.*(1.-fl)*3.+(1.-fl)*.6,1.));
    vec2 rv=vec2(mod(p.x,74.)-37.,y-17.);float rr=length(rv);if(rr<6.)N=normalize(vec3(rv/6.,.8));else if(rr<9.)base*=.5;day=.5;base*=mix(.4,1.,smoothstep(0.,14.,${f(BEAM_ENDS)}-d));
  }else if(w.y<${f(SIDE.top)}){
    float b=p.y/58.;base=vec3(.15,.085,.045)*(.6+.9*fbm(vec2(p.x*.008,p.y*.09)+floor(b)*3.))*mix(.25,1.,smoothstep(0.,.06,min(fract(b),1.-fract(b))));N=normalize(vec3(0.,.35,1.));day=.22;base*=exp((p.y-${f(SIDE.top)})/520.);back=.35;
    if(d>0.)base*=mix(.4,1.,smoothstep(0.,60.,${f(SIDE.top)}-w.y));
  }else if(w.y<${f(SIDE.foot)}){
    float corner=smoothstep(0.,110.,abs(d)+18.*(fbm(p*.03)-.5));
    if(w.x<0.){
      surface(p,px,N,base);roseAt(p,fwidth(p.x),N,base,open);float lit=moon(vec3(p,0.),6.+p.x*.03);day=.18+.67*lit;base*=mix(vec3(1.),vec3(.95,1.15,1.5),lit);if(p.y<${f(BEAM + 16)})base*=mix(.35,1.,smoothstep(${f(BEAM)},${f(BEAM + 16)},p.y));
    }else{
      vec2 q=vec2(w.x*side,w.y);surface(q+vec2(side<0.?(bare?26.:0.):stuff<.5?26.:${f(PLAY.width)},0.),px*1.6,N,base);back=clamp(1.-w.x/140.,0.,1.);
      vec2 hole=side<0.?vec2(${f(WINDOW.far)},${f(WINDOW.bottom)}):vec2(${f(FURNACE.far)},${f(FURNACE.foot)}),size=side<0.?vec2(${f(WINDOW.halfWidth)},${f(WINDOW.bottom - WINDOW.top)}):vec2(${f(FURNACE.halfWidth)},${f(FURNACE.height)});
      float o=archway(w.xy,hole,size.x,size.y)+(side<0.?0.:7.);arch(w.xy,o,atan(w.x-hole.x,w.y-(hole.y-size.y+size.x))/6.2832,side<0.?18.:22.,N,base); // the furnace's reach in a little behind the fire, or their dark inner joint shows as a gap beside it
      if(side>0.&&o>0.&&o<70.)base*=mix(.35,1.,smoothstep(0.,70.,o+20.*fbm(q*.03))); // soot
      if(o<0.)base=vec3(.01);
      // the wall faces across the room, and a little towards the player
      N=normalize(vec3(-side*(N.z*.82-N.x*.4),N.y,N.z*.57+N.x*.6*side));day=side<0.?.30:.45;base*=mix(1.,.3,smoothstep(230.,760.,d));
      if(p.y>${f(BEAM)}&&d<${f(BEAM_ENDS)})base*=mix(.4,1.,smoothstep(${f(BEAM)},${f(BEAM + 16)},p.y));
    }
    base*=mix(.30,1.,corner)*(1.-.6*exp(-(${f(SIDE.foot)}-w.y)/16.));
  }else{
    float k=(p.y-${f(EYE)})/${f(SIDE.foot - EYE)},z=(p.y-${f(SKIRTING)})/${f(PLAY.height - SKIRTING)},far=${f(SIDE.near)}*(1.-1./k);vec2 g=vec2((p.x-${f(PLAY.width / 2)})/k/190.,far/105.);g.x+=.37+mod(floor(g.y),2.)*.4;
    vec2 id=floor(g),q=abs(fract(g)-.5);float jn=smoothstep(.5,.485,q.x+ns(g*9.)*.012)*smoothstep(.5,.47,q.y+ns(g*9.+3.)*.02);
    base=vec3(.19,.17,.155)*(.55+.6*h1(id))*(.55+.8*fbm(g*4.))*mix(mix(1.,.22,smoothstep(.0,.35,z)),1.,jn);N=normalize(vec3((ns(g*22.)-.5)*.5,-1.,.42+(ns(g*17.)-.5)*.3));
    back=1.-clamp(z,0.,1.)*.9;float lit=moon(vec3(p.x,${f(SIDE.foot)},far),8.+p.x*.03)*exp(-far/170.);day=.38+.6*lit;base*=mix(vec3(1.),vec3(1.05,1.3,1.65),lit);if(d>-60.)base*=mix(.35,1.,smoothstep(0.,70.,(w.y-${f(SIDE.foot)})*1.4+max(0.,-d)));
  }
  A=vec4(sqrt(base),day);B=vec4(N.xy*.5+.5,back,open);}`;

/** The painted room under this moment's lights. `dulls` is how much of the flames' light the walls lose, and how far down. */
export const LIGHT = `
in vec2 v;uniform sampler2D A,B;uniform vec4 R;uniform vec2 dulls;out vec4 o;
${ARCHWAY}${MOON}
void main(){
  vec4 a=texture(A,v),b=texture(B,v);vec3 base=a.rgb*a.rgb;vec2 n=b.xy*2.-1.;vec3 N=vec3(n,sqrt(max(.02,1.-dot(n,n))));
  vec3 P=vec3(vec2(v.x,1.-v.y)*R.xy+R.zw,mix(${f(NEAR_Z)},${f(WALL_Z)},b.z));
  vec3 c=base*(lampsOn(P,N,a.a)+flamesOn(P,N)*(1.-dulls.x*smoothstep(dulls.y+60.,dulls.y-60.,P.y)*smoothstep(${f(BEAM - 10)},${f(BEAM + 10)},P.y)));if(b.a>.02)c+=(shineOn(P,N,30.,a.a*.5)*.035+vec3(.016,.027,.052))*b.a;
  // dust in the beam, thinner as it goes
  if(P.x>0.&&P.x<900.&&P.y<${f(SIDE.foot)}){float s=0.;for(int i=0;i<3;i++)s+=moon(vec3(P.xy,20.+float(i)*50.),60.);c+=uDayTint.rgb*.009*s*exp(-P.x/500.)*(.55+.7*fbm(P.xy*.006+uPicture.w*.01));}
  o=vec4(c,1);}`;
