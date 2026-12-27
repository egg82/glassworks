import { BEAM, PIER, PLAY } from '../../data/room.ts';
import { FURNACE, PIER_Z, WALL_Z, WINDOW } from '../../data/light.ts';

const f = (n: number) => (n < 0 ? `(${n.toFixed(3)})` : n.toFixed(3));
/** Where the back wall meets the floor. */
export const SKIRTING = PLAY.height * 0.8;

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

const STONE = `
void pier(vec2 p,float side,out vec3 N,out vec3 base){
  float by=p.y/74.,row=floor(by),jx=fract((p.x-${f(PIER / 2)})/${f(PIER)}+.5+.5*mod(row,2.));
  float jy=min(fract(by),1.-fract(by))*74.,e=min(jy,min(jx,1.-jx)*${f(PIER)}),k=smoothstep(.5,4.5,e-ns(p*.2)*1.6);
  float edge=side*(p.x-(side<0.?0.:${f(PLAY.width)}));float round_=smoothstep(26.,0.,edge);
  base=vec3(.21,.19,.175)*(.5+.6*fbm(p*.05+row*5.))*mix(.3,1.,k)*(.7+.5*h1(vec2(row,floor(jx*2.))));
  N=normalize(vec3(-side*round_*1.1+(ns(p*.25)-.5)*.5,(ns(p*.25+7.)-.5)*.5-(1.-k)*.4,1.));}
// an arch of cut stones round an opening: d is the distance outside it, a the way round
void arch(vec2 p,float d,float a,float count,inout vec3 N,inout vec3 base){
  if(d<0.||d>34.)return;float s=fract(a*count),e=min(min(s,1.-s)*40.,min(d,34.-d));float k=smoothstep(.5,4.,e);
  base=vec3(.25,.22,.20)*(.55+.6*fbm(p*.06))*mix(.3,1.,k)*(.75+.4*h1(vec2(floor(a*count),3.)));N=normalize(vec3((vec2(ns(p*.3),ns(p*.3+4.))-.5)*.5,1.));}
float archway(vec2 p,vec2 foot,float w,float h){vec2 q=p-foot;float top=-(h-w);return q.y<top?length(q-vec2(0,top))-w:max(abs(q.x)-w,q.y);}
`;

const ROSE = `
const float ARC=.5235988,SA=.2588190,CA=.9659258;
float quat(vec2 p,float c,float r){p=abs(p);p=p.x>p.y?p:p.yx;return min(length(p-vec2(c,0.))-r,length(p)-c*1.12);}
// the round window: how far a point lies outside its nearest opening
float rose(vec2 p){
  float r=length(p),an=atan(p.x,-p.y),w=floor(an/ARC+.5),a=an-w*ARC;vec2 q=vec2(sin(a),cos(a))*r,s=vec2(abs(q.x),q.y);
  if(r<.19)return min(quat(p,.070,.052),max(r-.176,.013-quat(p,.070,.052)));
  float pe=min(max(max(s.x*CA-s.y*SA+.013,.206-r),s.y-.590),min(min(length(q-vec2(0,.655))-.070,length(q-vec2(0,.590))-.092),length(s-vec2(.075,.605))-.062)),o=pe;
  if(r>.59){float ro=length(q-vec2(0,.842))-.080;vec2 b=s-vec2(SA,CA)*.815;b=vec2(b.x*CA-b.y*SA,b.x*SA+b.y*CA);float qu=quat(b,.035,.034);o=min(min(o,ro),min(qu,max(max(r-.952,.60-r),.018-min(min(ro,qu),pe))));}
  return o;}
void roseAt(vec2 p,inout vec3 N,inout vec3 base,inout float open){
  vec2 q=(p-vec2(${f(PLAY.width / 2)},${f(PLAY.height * 0.435)}))/${f(PLAY.height * 0.335)};float r=length(q);if(r>1.12){base*=mix(.35,1.,smoothstep(1.10,1.34,r));return;}
  float e=.0035,d=rose(q);vec2 g=vec2(rose(q+vec2(e,0))-d,rose(q+vec2(0,e))-d)/e;
  if(d<-.0075){open=1.;N=normalize(vec3(-g*smoothstep(.03,0.,-d)*.5,1.));base=vec3(.012,.016,.024)*(.6+.8*fbm(p*.02));return;}
  float dep=smoothstep(.002,-.0075,d),bev=1.-smoothstep(0.,.0135,d);vec2 gr=vec2(fbm(q*42.),fbm(q*42.+9.))-.5;
  N=normalize(vec3(-g*bev*mix(1.25,2.6,dep)+gr*.8,1.));float block=1.;
  if(r>1.){float k=atan(q.x,-q.y)/6.2831853*28.,j=min(min(fract(k),1.-fract(k))*.225,min(r-1.,1.12-r));block=mix(.22,1.,smoothstep(0.,.010,j-ns(q*60.)*.004))*(.72+.5*h1(vec2(floor(k),1.)));}
  base=vec3(.115,.105,.10)*(.45+.95*fbm(q*17.))*block*mix(1.,.42,dep);}
`;

/**
 * The room, painted once: colour and how much of the window a place can see, then which way the surface faces and how far
 * back it is. `R` turns the target's pixels into places.
 */
export const PAINT = `
in vec2 v;uniform vec4 R;layout(location=0)out vec4 A;layout(location=1)out vec4 B;
${BRICKS}${STONE}${ROSE}
void main(){
  vec2 p=vec2(v.x,1.-v.y)*R.xy+R.zw;vec3 N=vec3(0,0,1),base;float day=1.,back=1.,open=0.;
  float side=p.x<0.?-1.:1.;bool pr=(p.x<0.&&p.x>-${f(PIER)})||(p.x>${f(PLAY.width)}&&p.x<${f(PLAY.width + PIER)});
  // the window's light comes down across the wall as one long patch
  float sl=(p.x-90.)-p.y*1.18;day=.20+.80*smoothstep(-170.,40.,sl)*smoothstep(760.,300.,sl);
  if(pr){
    back=0.;pier(p,side,N,base);day=.62;
    float w=archway(p,vec2(${f(WINDOW.x)},${f(WINDOW.bottom)}),${f(WINDOW.halfWidth)},${f(WINDOW.bottom - WINDOW.top)});arch(p,w,atan(p.x-${f(WINDOW.x)},p.y-${f(WINDOW.top + 90)})/6.2832,18.,N,base);
    float m=archway(p,vec2(${f(FURNACE.x)},${f(FURNACE.foot)}),${f(FURNACE.halfWidth)},${f(FURNACE.height)});arch(p,m,atan(p.x-${f(FURNACE.x)},p.y-${f(FURNACE.foot - 200)})/6.2832,22.,N,base);
    if(m>0.&&m<70.)base*=mix(.35,1.,smoothstep(0.,70.,m+20.*fbm(p*.03))); // soot
    if(w<0.||m<0.)base=vec3(.01);
  }else if(p.y<${f(SKIRTING)}){
    wall(p,N,base);roseAt(p,N,base,open);
    float in_=side<0.?-p.x-${f(PIER)}:min(p.x,${f(PLAY.width)}-p.x);if(p.x>=0.&&p.x<=${f(PLAY.width)})base*=mix(.45,1.,smoothstep(0.,60.,in_));
    base*=1.-.6*exp(-(${f(SKIRTING)}-p.y)/16.);
  }else{
    float z=(p.y-${f(SKIRTING)})/${f(PLAY.height - SKIRTING)},dz=1./(.28+z);vec2 g=vec2((p.x-${f(PLAY.width / 2)})/${f(PLAY.height)}*dz*3.1,dz*2.2);g.x+=.37+mod(floor(g.y*1.6),2.)*.4;g.y*=1.6;
    vec2 id=floor(g),q=abs(fract(g)-.5);float jn=smoothstep(.5,.485,q.x+ns(g*9.)*.012)*smoothstep(.5,.47,q.y+ns(g*9.+3.)*.02);
    base=vec3(.19,.17,.155)*(.55+.6*h1(id))*(.55+.8*fbm(g*4.))*mix(mix(1.,.22,smoothstep(.0,.35,z)),1.,jn);N=normalize(vec3((ns(g*22.)-.5)*.5,-1.,.42+(ns(g*17.)-.5)*.3));back=1.-z*.9;day=.5;
  }
  // the ceiling, and the iron beam everything hangs from
  if(p.y<${f(BEAM)}){back=.35;float y=p.y-${f(BEAM - 34)};
    if(y>0.){float fl=smoothstep(3.,5.,min(y,34.-y));base=vec3(.085,.078,.078)*(.5+.9*fbm(p*vec2(.03,.12)));N=normalize(vec3(0.,(y-17.)/34.*(1.-fl)*3.+(1.-fl)*.6,1.));vec2 rv=vec2(mod(p.x,74.)-37.,y-17.);float rr=length(rv);if(rr<6.)N=normalize(vec3(rv/6.,.8));else if(rr<9.)base*=.5;day=.5;}
    else{float b=p.y/58.;base=vec3(.15,.085,.045)*(.6+.9*fbm(vec2(p.x*.008,p.y*.09)+floor(b)*3.))*mix(.25,1.,smoothstep(0.,.06,min(fract(b),1.-fract(b))));N=normalize(vec3(0.,.35,1.));day=.22;base*=exp(y/520.);}
  }else if(p.y<${f(BEAM + 16)})base*=mix(.35,1.,smoothstep(${f(BEAM)},${f(BEAM + 16)},p.y));
  A=vec4(sqrt(base),day);B=vec4(N.xy*.5+.5,back,open);}`;

/** The painted room under this moment's lights. */
export const LIGHT = `
in vec2 v;uniform sampler2D A,B;uniform vec4 R;out vec4 o;
void main(){
  vec4 a=texture(A,v),b=texture(B,v);vec3 base=a.rgb*a.rgb;vec2 n=b.xy*2.-1.;vec3 N=vec3(n,sqrt(max(.02,1.-dot(n,n))));
  vec3 P=vec3(vec2(v.x,1.-v.y)*R.xy+R.zw,mix(${f(PIER_Z)},${f(WALL_Z)},b.z));
  vec3 c=base*lightOn(P,N,a.a);if(b.a>.5)c+=shineOn(P,N,30.,a.a*.5)*.035;
  float sl=(P.x-90.)-P.y*1.18;c+=uDayTint.rgb*.012*smoothstep(-120.,120.,sl)*smoothstep(700.,300.,sl)*exp(-P.y/900.)*(.55+.7*fbm(P.xy*.006+uPicture.w*.01)); // dust in the beam
  o=vec4(c,1);}`;
