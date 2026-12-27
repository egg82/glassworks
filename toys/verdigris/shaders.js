// All GLSL. World units: disc centre (0,0), radius 1, y up, z toward the eye. Eye at (0,0,5).
(function (root) {
'use strict';
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.; a*=.5; } return s; }
float vn3(vec3 p){ float z=floor(p.z),f=fract(p.z); f=f*f*(3.-2.*f); return mix(vn(p.xy+z*37.1),vn(p.xy+(z+1.)*37.1),f); }
`;
const QUAD = HEAD + `
layout(location=0) in vec2 q; uniform vec4 uRect; uniform vec2 uHalf; out vec2 vP; out vec2 vUv;
void main(){ vUv=q*.5+.5; vP=mix(uRect.xy,uRect.zw,vUv); gl_Position=vec4(vP/uHalf,0.,1.); }`;

const FLOORY = '-1.13';

// ---------- the hall: marched once, kept as a picture ----------
const HALL = HEAD + NOISE + `
in vec2 vP; out vec4 o; const float FY=${FLOORY};
float box(vec3 p, vec3 b){ vec3 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.); }
float torusLink(vec3 p, float len, float r, float t){ p.y-=clamp(p.y,-len,len); return length(vec2(length(p.xy)-r,p.z))-t; }
float mat;
float chain(vec3 p){
  vec3 q=vec3(abs(p.x)-.62,p.y,p.z+.06); if(q.y<.74) return length(vec3(q.x,q.y-.86,q.z))-.02;
  float per=.105; float id=floor((q.y-.93)/per); vec3 c=q; c.y=mod(q.y-.93,per)-per*.5;
  vec3 a=c, b=c; float odd=mod(id,2.); if(odd>.5) a=a.zyx;
  float d=torusLink(a,.036,.019,.0085);
  b.y-=per*sign(b.y); if(odd<.5) b=b.zyx; d=min(d,torusLink(b,.036,.019,.0085));
  if(q.y<.92) d=max(d,.93-q.y);
  vec3 l=q-vec3(.035,.80,.0); d=min(d,length(vec2(length(l.xy)-.085,l.z))-.020);
  return d;
}
float map(vec3 p){
  float ax=abs(p.x), z1=mod(p.z+1.75,2.6)-1.3; if(p.z>.95) z1=p.z+.45;
  float wob=(vn3(p*5.)-.5)*.022+(vn3(p*17.)-.5)*.006;
  vec3 q=vec3(ax-2.12,p.y,z1);
  float d=box(q,vec3(.19,3.,.19))-.012;
  d=min(d,box(q-vec3(0,FY+.10,0),vec3(.25,.12,.25))-.012); d=min(d,box(q-vec3(0,FY+.27,0),vec3(.215,.03,.215))-.012);
  d=min(d,box(q-vec3(0,.80,0),vec3(.25,.045,.25))-.012); d=min(d,box(q-vec3(0,.71,0),vec3(.215,.02,.215))-.012);
  float arc=max(max(abs(q.x)-.15,.84-p.y),1.10-length(vec2(1.3-abs(z1),p.y-.84))); d=min(d,arc);
  float nave=max(max(max(abs(z1)-.15,.84-p.y),1.93-length(vec2(p.x,p.y-.84))),ax-2.3); d=min(d,nave);
  float lip=max(abs(abs(z1)-.0)-.19,abs(length(vec2(p.x,p.y-.84))-1.99)-.05); lip=max(lip,.84-p.y); d=min(d,lip);
  d=min(d,4.0-ax); d=min(d,p.z+13.);
  d+=wob;
  vec2 s=p.xz*vec2(1.25,1.5); s.x+=.5*mod(floor(s.y),2.); vec2 g=abs(fract(s)-.5); float gr=smoothstep(.47,.497,max(g.x,g.y));
  float fl=p.y-FY+gr*.012-(vn(p.xz*3.)-.5)*.02-(vn(p.xz*13.)-.5)*.006;
  mat=fl<d?1.:0.; d=min(d,fl);
  vec3 b=p-vec3(-1.72,-.72,-.35); float c=cos(.30),sn=sin(.30); b.xy=mat2(c,sn,-sn,c)*b.xy; float pl=box(b,vec3(.05,.46,.022))-.004; if(pl<d){d=pl;mat=2.;}
  float ch=chain(p); if(ch<d){d=ch;mat=3.;}
  return d*.8;
}
float mapS(vec3 p){ return map(p); }
vec3 nrm(vec3 p){ vec2 e=vec2(.0016,0); return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx))); }
float rope(vec2 p, vec2 a, vec2 b, float sag, float w, out float sh){
  float t=clamp((p.x-a.x)/(b.x-a.x),0.,1.); float y=mix(a.y,b.y,t)-sag*4.*t*(1.-t); float dy=(b.y-a.y-sag*4.*(1.-2.*t))/(b.x-a.x);
  float d=(p.y-y)/sqrt(1.+dy*dy); if(p.x<min(a.x,b.x)||p.x>max(a.x,b.x)) d=1.;
  float s=(p.x-a.x)*sqrt(1.+dy*dy); sh=.80+.20*sin(s*190.+d/w*2.2); sh*=.45+.55*clamp(d/w*.5+.6,0.,1.);
  return smoothstep(w,w*.72,abs(d));
}
float vrope(vec2 p, float x, float y0, float w, out float sh){ float d=p.x-x-.006*sin(p.y*3.); sh=(.80+.20*sin(p.y*190.+d/w*2.2))*(.6+.4*cos(d/w*1.4)); 
  float k=smoothstep(w,w*.7,abs(d))*step(y0,p.y); float kn=smoothstep(w*1.9,w*1.6,length((p-vec2(x,y0+.02))*vec2(1.,.55))); return max(k,kn); }
void main(){
  vec3 ro=vec3(0,0,5), rd=normalize(vec3(vP,0.)-ro); float t=2.6; bool hit=false;
  for(int i=0;i<150;i++){ float d=map(ro+rd*t); if(d<.0012*t*.3){hit=true;break;} t+=d; if(t>20.) break; }
  vec3 lp=vec3(0,.84,.55), col=vec3(0); vec3 fog=vec3(.0075,.0140,.0165);
  if(hit){
    vec3 p=ro+rd*t; map(p); float m=mat; vec3 n=nrm(p);
    float tx=fb(p.xy*4.+p.z*3.), t2=fb((p.xz+p.yy)*11.);
    vec3 al=m>2.5?vec3(.16,.13,.10):m>1.5?vec3(.24,.14,.07)*(.6+.8*fb(p.xy*vec2(30.,5.))):vec3(.25,.215,.175)*(.45+.6*tx+.4*t2);
    if(m<.5){ float cr=fb(p.xy*3.1+p.z); al*=1.-.32*smoothstep(.018,.0,abs(cr-.47)); }
    vec3 L=lp-p; float dl=length(L); L/=dl; float sh=1.,s=.03;
    if(m<2.5||p.y<-1.) for(int i=0;i<44;i++){ float d=mapS(p+n*.01+L*s); sh=min(sh,11.*d/s); if(d<.001) break; s+=clamp(d,.02,.25); if(s>dl-.1) break; }
    sh=clamp(sh,0.,1.); { float k=(lp.z-0.)/max(lp.z-p.z,.001); if(m>.5&&m<1.5) sh=mix(sh,1.,.5)*mix(.10,1.,smoothstep(-2.0,.75,p.z))*mix(.22,1.,exp(-p.x*p.x*.75)); else if(p.z<0.){ vec2 c=mix(lp.xy,p.xy,k); sh*=mix(.10,1.,smoothstep(.62,1.35,length(c))); } }
    float cone=smoothstep(.80,.97,L.y);
    float dif=max(dot(n,L),0.)*sh; float att=1./(.35+dl*dl*.9);
    float ao=clamp(map(p+n*.12)/.09,0.,1.)*.6+.4;
    vec3 warm=vec3(1.,.66,.33)*dif*att*(1.5+3.2*cone);
    vec3 H=normalize(L-rd); if(m>2.5) warm+=vec3(1.,.72,.4)*pow(max(dot(n,H),0.),26.)*att*3.*sh;
    vec3 cool=vec3(.100,.150,.170)*(.55+.45*n.y+.35*max(dot(n,normalize(vec3(-.4,.3,.8))),0.))*ao;
    vec3 bounce=vec3(.20,.12,.06)*max(dot(n,normalize(vec3(-p.x,-.2-p.y*.3,.9-p.z))),0.)*ao/(1.+dl*dl*.45);
    col=al*(warm+cool+bounce);
    if(m>2.5) col+=al*.5*pow(max(n.y*.6+n.z*.6,0.),3.)*vec3(.5,.42,.34);
    float f=1.-exp(-max(t-4.3,0.)*.30); col=mix(col,fog,f);
  } else col=fog;
  float mist=fb(vP*vec2(1.4,3.)+3.)*smoothstep(-.1,-1.0,vP.y); col+=vec3(.010,.014,.015)*mist;
  float sh; vec3 rc=vec3(.20,.125,.06); float k; vec2 w=vP;
  float g=1./(1.+dot(w-vec2(0,.8),w-vec2(0,.8))*.8);
  k=rope(w,vec2(-2.6,-.02),vec2(-1.02,1.34),.34,.015,sh); col=mix(col,rc*sh*g*.62,k);
  k=rope(w,vec2(-1.95,.56),vec2(-1.28,1.34),.20,.010,sh); col=mix(col,rc*sh*g*.42,k);
  k=rope(w,vec2(1.08,1.34),vec2(2.5,.22),.16,.014,sh); col=mix(col,rc*sh*g*.55,k);
  k=vrope(w,-1.58,.12,.012,sh); col=mix(col,rc*sh*g*.4,k); k=vrope(w,1.06,.62,.012,sh); col=mix(col,rc*sh*g*.5,k); k=vrope(w,1.69,.02,.013,sh); col=mix(col,rc*sh*g*.4,k);
  o=vec4(col,1.);
}`;

// ---------- the lantern, marched once into a sprite ----------
const LANTERN = HEAD + NOISE + `
in vec2 vP; out vec4 o; float mat;
float box(vec3 p, vec3 b){ vec3 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.); }
vec3 hexf(vec3 p, out float a){ a=atan(p.x,p.z); float s=1.0472; float k=floor(a/s+.5); a-=k*s; float r=length(p.xz); return vec3(sin(a)*r,p.y,cos(a)*r); }
float frus(vec3 q, float y0, float y1, float r0, float r1){ float t=clamp((q.y-y0)/(y1-y0),0.,1.); float r=mix(r0,r1,t); return max((q.z-r)*.93,max(y0-q.y,q.y-y1)); }
float map(vec3 p){
  float a; vec3 q=hexf(p,a);
  float glass=frus(q,-.105,.10,.066,.098); float d=glass; mat=1.;
  float t=clamp((q.y+.105)/.205,0.,1.), r=mix(.066,.098,t);
  float bar=length(vec2(abs(q.x)-r*.577,q.z-r))-.0065; bar=max(bar,max(-.11-q.y,q.y-.105));
  float m=bar; m=min(m,frus(q,.10,.122,.112,.116)-.002); m=min(m,frus(q,.122,.185,.108,.030)-.002); m=min(m,frus(q,.185,.205,.034,.024)-.002);
  m=min(m,frus(q,-.128,-.105,.066,.078)-.002); m=min(m,frus(q,-.150,-.128,.030,.055)-.002); m=min(m,length(p-vec3(0,-.163,0))-.013);
  m=min(m,length(vec2(length(p.xy-vec2(0,.228))-.021,p.z))-.006);
  vec3 c=p; c.y=mod(p.y-.250,.062)-.031; float id=mod(floor((p.y-.250)/.062),2.); if(id>.5) c=c.zyx; c.y-=clamp(c.y,-.018,.018);
  float ch=length(vec2(length(c.xy)-.012,c.z))-.005; if(p.y>.245) m=min(m,ch);
  if(m<d){d=m;mat=0.;} return d;
}
void main(){
  vec3 ro=vec3(vP*1.03,1.), rd=normalize(vec3(-vP*.05+vec2(0.,.05),-1.)); float t=.5; bool hit=false;
  ro.xz=mat2(.966,.259,-.259,.966)*ro.xz; rd.xz=mat2(.966,.259,-.259,.966)*rd.xz;
  for(int i=0;i<120;i++){ float d=map(ro+rd*t); if(d<.0006){hit=true;break;} t+=d*.8; if(t>1.6) break; }
  if(!hit){ o=vec4(0); return; }
  vec3 p=ro+rd*t; map(p); float m=mat; vec2 e=vec2(.0012,0);
  vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
  vec3 c;
  if(m>.5){ vec2 f=vP-vec2(0.,-.025); f.x+=.004*sin(f.y*40.); float fl=exp(-dot(f*vec2(34.,14.),f*vec2(34.,14.))); float halo=exp(-dot(f*vec2(11.,8.),f*vec2(11.,8.)));
    c=vec3(1.,.93,.66)*fl*3.6+vec3(1.,.50,.13)*(halo*1.05+.20); c*=.8+.3*vn(p.xy*60.); c+=.10*pow(max(n.x*.7+n.z*.5,0.),6.); }
  else { vec3 al=vec3(.50,.30,.11); float k=max(dot(n,normalize(vec3(-.3,.5,.8))),0.); float up=max(-n.y,0.);
    c=al*(.10+.28*k)+vec3(1.,.8,.5)*pow(k,14.)*.35; c+=al*vec3(1.,.7,.35)*(1.4*exp(-abs(p.y)*9.)*(1.-n.z*.55)+up*.7); c*=.7+.6*vn(p.xy*70.); }
  o=vec4(c,1.);
}`;

// ---------- height, displacement, material, glow for the disc face ----------
const SURF = HEAD + NOISE + `
in vec2 vP; layout(location=0) out vec4 o;
uniform sampler2D uIds, uPlate, uProf; uniform int uCount; uniform vec4 uMode[8]; uniform vec2 uModeC[8]; uniform float uTime, uTremble;
vec4 plate(int i){ return texelFetch(uPlate,ivec2(i&63,i>>6),0); }
float ridge(float d,float w){ return smoothstep(w,0.,abs(d)); }
float relief(vec2 p){                                   // the cast bronze under the crust
  float r=length(p),a=atan(p.y,p.x),h=0.;
  h+=.020*smoothstep(.925,.945,r)*smoothstep(1.005,.985,r);
  h+=.011*ridge(r-.80,.016)+.009*ridge(r-.845,.010)+.005*ridge(r-.905,.006);
  float s=.7853982, k=floor(a/s+.5), lk=0.; for(int j=-1;j<=1;j++){ float b=a-(k+float(j))*s; vec2 q=vec2(cos(b),sin(b))*r; lk=max(lk,ridge(length((q-vec2(.285,0.))*vec2(.92,1.))-.138,.012)); }
  h+=.010*lk;                 // eight interlaced links
  float pet=.560-.110*pow(abs(sin(4.*a)),1.5)*1.; h+=.010*ridge((r-pet)*.86,.013);                    // petal line
  h+=.007*ridge(r-.665,.008);
  h+=.010*ridge(r-.115,.011); h+=.016*sqrt(max(0.,1.-r*r/.0081));
  float bd=6.2831853/48.,ba=mod(a,bd)-bd*.5; vec2 bp=vec2(r-.735,ba*.735); h+=.010*sqrt(max(0.,1.-dot(bp,bp)/.00022));
  return h;
}
void main(){
  float r=length(vP); if(r>1.03){ o=vec4(0); return; }
  vec4 id=texture(uIds,vP*.5+.5)*255.+.5; int a=int(id.r)+((int(id.b)&15)<<8), b=int(id.g)+((int(id.b)>>4)<<8); float e=(id.a-.5)/255.*.016;
  vec4 A=plate(a),B=plate(b); float la=floor(A.r*255.+.5), lb=floor(B.r*255.+.5); float wet=step(7.5,la); la-=8.*wet; lb-=8.*step(7.5,lb);
  float st=.0125, n=fb(vP*22.), n2=vn(vP*95.);
  float ha=la>0.?.006+la*st:0., hb=lb>0.?.006+lb*st:0.;
  float ea=smoothstep(0.,.0042,e);
  float same=1.-step(.5,abs(la-lb));
  float vein=smoothstep(.40,.52,vn(vP*7.+3.))*.5;
  float crack=(1.-smoothstep(0.,.0026,e))*(vein*.55+A.b*1.0)*same;
  float h=ha; if(la>0.){ h=mix(min(ha,mix(ha,hb,.55)),ha,ea); h+=((n-.5)*.018+(n2-.5)*.0045)*min(1.,la*.5); h-=crack*.012; h+=A.g*.007*(1.+uTremble*sin(uTime*47.+float(a)*1.7)); }
  else if(lb>0.) h=mix(hb*.25,0.,smoothstep(0.,.002,e));
  float rel=relief(vP); h+=rel*(la>0.?.75:1.);
  float d=0.,an=atan(vP.y,vP.x); for(int i=0;i<uCount;i++){ float g=texture(uProf,vec2((r*255.+.5)/256.,(uMode[i].x+.5)/64.)).r; d+=uMode[i].z*g*(uModeC[i].x*cos(uMode[i].y*an)+uModeC[i].y*sin(uMode[i].y*an)); }
  float glow=A.g*(1.-smoothstep(.0004,.0050,e)*.80);
  o=vec4(h,d,la+(la>0.?.5*wet:0.)+.25*clamp(A.b,0.,.99),la>0.?glow:-A.a);
}`;

const LIGHT = `
uniform vec3 uLamp; uniform float uLampI; uniform vec4 uHead; uniform vec3 uGrip; uniform vec4 uHead2; uniform vec3 uGrip2; 
float coneAt(vec2 p){ float y=uLamp.y-p.y; float c=uLamp.x-(uLamp.x*1.6)*0.; float w=.085+max(y,0.)*.40; return smoothstep(w*1.12,w*.80,abs(p.x-c+uLamp.x*y*.35))*smoothstep(-.02,.10,y); }
float segNear(vec3 p, vec3 l, vec3 c, float R){ float t=dot(c-p,l); float d=length(p+l*max(t,0.)-c); return t<0.?1.:smoothstep(R*.65,R*(1.35+t*.8),d); }
float toolShade(vec3 p){ vec3 l=normalize(uLamp-p); float s=1.; if(uHead.w>0.){ s*=segNear(p,l,uHead.xyz,uHead.w); for(int i=1;i<5;i++) s*=segNear(p,l,mix(uHead.xyz,uGrip,float(i)*.22),.022); }
  if(uHead2.w>0.){ s*=segNear(p,l,uHead2.xyz,uHead2.w); for(int i=1;i<5;i++) s*=segNear(p,l,mix(uHead2.xyz,uGrip2,float(i)*.22),.022); } return mix(.25,1.,s); }
`;
const PALETTE = `
vec3 crustCol(float l, float n, float m){
  vec3 chalk=mix(vec3(.25,.36,.28),vec3(.52,.53,.42),smoothstep(.36,.62,n));
  vec3 verd=mix(vec3(.040,.165,.120),vec3(.135,.320,.225),smoothstep(.3,.7,n));
  vec3 deep=mix(vec3(.020,.095,.078),vec3(.060,.185,.135),n);
  vec3 cup=mix(vec3(.045,.019,.011),vec3(.125,.053,.026),n);
  vec3 c=l<1.5?cup:l<2.5?deep:l<3.5?verd:mix(verd,chalk,clamp(.35+(l-3.5)*.4+(m-.5)*2.2,0.,1.));
  return c;
}`;

// ---------- the disc ----------
const DISC = HEAD + NOISE + LIGHT + PALETTE + `
in vec2 vP; out vec4 o; uniform sampler2D uSurf; uniform vec2 uSway; uniform float uTime,uGlow,uDone,uWave,uDraw; uniform vec4 uHit; uniform vec4 uSwell; uniform vec2 uAim; uniform float uPile;
vec4 S(vec2 p){ return texture(uSurf,p/2.08+.5); }
vec3 env(vec3 R){ float y=R.y*.5+.5; vec3 c=mix(vec3(.030,.018,.012),vec3(.36,.19,.085),smoothstep(.30,.95,y)); c+=vec3(1.,.66,.34)*.55*smoothstep(.16,.0,abs(R.x+.32))*smoothstep(-.1,.5,R.y+.35); c+=vec3(.10,.14,.15)*smoothstep(.45,.9,abs(R.x)); return c; }
void main(){
  vec2 p=vP-uSway; float r=length(p); vec3 col=vec3(0); float al=0.;
  { vec2 q=(vP-vec2(0.,-1.165))/vec2(.12+uPile,.045+uPile*.09); al=.72*smoothstep(1.25,.45,length(q))*smoothstep(0.,.12,uPile); }
  float aa=fwidth(r);
  // swell: a line of light that closes on the rim and lands on the beat
  if(uSwell.x>0.){ float rr=1.022+uSwell.y*.16; float ln=exp(-pow((r-rr)/(.0045+.010*uSwell.z),2.)); float ang=atan(p.x,p.y)/6.2831853+.5; 
    col+=vec3(1.,.68,.32)*ln*uSwell.x*(.10+1.05*uSwell.z*uSwell.z); float seg=uSwell.w; float on=step(ang,seg/4.)*smoothstep(.0,.004,abs(fract(ang*4.+.5)-.5)-.02+.0);
    col+=vec3(1.,.72,.38)*on*exp(-pow((r-1.034)/.0045,2.))*(.55+.5*uSwell.z); }
  if(r<1.03){
    float edge=smoothstep(1.0+aa,1.0-aa,r);
    vec4 s=S(p); vec2 e=vec2(1./560.,0.);
    vec4 sx=S(p+e),sX=S(p-e),sy=S(p+e.yx),sY=S(p-e.yx);
    vec2 gh=vec2(sx.r-sX.r,sy.r-sY.r)/(2.*e.x), gd=vec2(sx.g-sX.g,sy.g-sY.g)/(2.*e.x);
    float lay=floor(s.b), fr=s.b-lay; float wet=step(.49,fr); float wear=(fr-.5*wet)*4.; bool crust=s.b>.9;
    vec3 P=vec3(p,s.r), Ld=uLamp-P; float dl=length(Ld); vec3 L=Ld/dl, V=normalize(vec3(-p*.2,1.));
    float cone=coneAt(p); float att=uLampI*(.62+1.15*cone)/(.42+dl*dl*.72);
    vec3 fill=vec3(.050,.075,.082)+vec3(.12,.078,.045)*smoothstep(-1.2,.4,-p.y)*.5;
    float sh=1.; vec2 ld=normalize(L.xy); float sl=L.z/max(length(L.xy),.05); for(int i=1;i<=10;i++){ float d=float(i)*float(i)*.00075+.0012; float hh=S(p+ld*d).r; sh=min(sh,1.-smoothstep(.0,.0085,hh-s.r-sl*d-.0012)); }
    float blur=textureLod(uSurf,p/2.08+.5,4.5).r, blur2=textureLod(uSurf,p/2.08+.5,2.8).r; float ao=clamp(1.-max(blur-s.r,0.)*22.-max(blur2-s.r,0.)*26.,.22,1.);
    float ts=toolShade(P); sh*=ts;
    if(crust){
      vec3 N=normalize(vec3(-gh*1.05-gd*.30,1.)); float n=fb(p*13.+3.), m=fb(p*4.6+31.), sp=vn(p*170.);
      vec3 a=crustCol(lay,n,m); a=mix(a,vec3(.22,.085,.035),smoothstep(.56,.68,fb(p*8.+50.))*.55*step(1.5,lay)); a=mix(a,vec3(.46,.48,.39),smoothstep(.50,.72,fb(p*3.1+vec2(70.,4.))*.75+fb(p*27.)*.35)*.75*step(1.5,lay)); a*=.62+.62*sp; a=mix(a,a*vec3(.42,.72,.74),wet*.62); a*=1.-.22*wear;
      float cvx=clamp((s.r-blur2)*46.,-.4,.9); a*=1.+.50*cvx;
      float d=max(dot(N,L),0.); vec3 H=normalize(L+V); float k=pow(max(dot(N,H),0.),mix(18.,70.,wet))*mix(.05,.55,wet);
      col+=(a*(vec3(1.,.80,.56)*d*att*sh*2.55+fill*ao*1.9)+vec3(1.,.8,.55)*k*att*sh)*edge*ao;
      col+=(vec3(1.,.42,.08)*max(s.a,0.)*1.15+a*vec3(1.,.55,.2)*smoothstep(.02,.12,s.a)*.8)*uGlow*edge;
    } else {
      vec3 N=normalize(vec3(-gh*1.25-gd*1.0,1.)); float br=vn(vec2(r*420.,atan(p.y,p.x)*3.))*.6+vn(vec2(r*1100.,atan(p.y,p.x)*5.))*.4; float wear2=fb(p*6.+9.);
      N=normalize(N+vec3(p/max(r,.02)*(br-.5)*.075*(1.-.7*uDone),0.));
      vec3 T=normalize(vec3(-p.y,p.x,0.)+1e-4); T=normalize(T-N*dot(N,T)); vec3 H=normalize(L+V); float th=dot(T,H); float nh=max(dot(N,H),0.);
      float an=pow(max(1.-th*th,0.),mix(90.,170.,uDone)); float lobe=an*pow(nh,mix(9.,12.,uDone)); float tight=pow(nh,190.);
      vec3 F=vec3(.92,.50,.205); F=mix(F,F*vec3(.62,.50,.44),smoothstep(.36,.68,wear2)*.8*(1.-uDone)); F*=.80+.36*br;
      float d=max(dot(N,L),0.); vec3 R=reflect(-V,N);
      col+=F*(vec3(1.,.82,.58)*(d*.30+lobe*2.5+tight*1.6)*att*sh+env(R)*mix(.50,1.0,uDone)*ao+fill*.6)*edge*ao;
      float fa=atan(p.x,p.y)+dot(gd,vec2(-p.y,p.x)/max(r,.05))*1.6, sw=uLamp.x*1.4; float sheen=pow(abs(cos(fa*.5-.62+sw)),70.)*.9+pow(abs(cos(fa*.5+.95+sw)),46.)*.55+pow(abs(cos(fa*.5-1.42+sw*.6)),90.)*.65+pow(abs(cos(fa*.5+.30+sw)),160.)*.5;
      col+=F*vec3(1.,.80,.52)*sheen*(.55+.6*br)*(.34+.20*uDone)*uLampI*mix(.5,1.,ts)*edge*ao*smoothstep(.0,.12,r);
      float fresh=max(-s.a,0.); col+=F*vec3(1.,.8,.5)*fresh*(.55+1.6*lobe)*edge;
      float w=uWave-r; float ring=exp(-w*w*90.)*step(.001,uWave); col+=F*ring*1.6*edge*(.35+min(length(gh)*1.6,1.6)); 
      col+=F*vec3(1.,.8,.5)*min(length(gh),1.)*uDone*.20*edge;
    }
    float side=smoothstep(.985,1.0,r); col*=1.-.55*side*step(p.y,.5);
    if(uHit.z>=0.){ float q=length(p-uHit.xy); for(int i=0;i<3;i++){ float rr=uHit.z*1.15-float(i)*.05; if(rr>0.) col+=vec3(.80,.66,.46)*exp(-pow((q-rr)/.0045,2.))*uHit.w*.5*edge*(1.-float(i)*.25); } }
    float q=length(p-uAim); float w1=.0032; col+=vec3(1.,.86,.62)*(smoothstep(w1*2.,w1*.6,abs(q-mix(.050,.018,uDraw)))*.42)*uGlow*edge;
    // the cast edge of the plate, seen a little from below the lamp
    float lip=(1.-edge)*smoothstep(1.026,1.018,r); float ny=p.y/r; col+=lip*mix(vec3(.045,.030,.020),vec3(.36,.20,.09),smoothstep(-.4,1.,ny))*(.70+.18*vn(p*60.));
    al=max(al,max(edge,smoothstep(1.026,1.018,r)));
  }
  o=vec4(col,al);
}`;

// ---------- flakes: every one a small bent plate ----------
const FLAKE_V = HEAD + LIGHT + `
layout(location=0) in vec2 c; layout(location=1) in vec4 a; layout(location=2) in vec4 b; uniform vec2 uHalf; uniform float uGold;
out vec3 vN; out vec3 vW; out vec3 vK; flat out float vLay; out float vSide;
float h(float n){ return fract(sin(n)*43758.547); }
void main(){
  float ang=c.x*1.0472, seed=floor(b.w*512.); float rad=c.y<0.?0.:a.z*(.62+.62*h(seed*7.1+mod(c.x,6.)*3.3)); vec2 q=vec2(cos(ang),sin(ang)*.86)*rad;
  float cr=cos(a.w),sr=sin(a.w); q=mat2(cr,sr,-sr,cr)*q; float ct=cos(b.x),s2=sin(b.x);
  vec3 p=vec3(q.x,q.y*ct,q.y*s2); vec3 n=vec3(0.,-s2,ct); float cy=cos(b.y),sy=sin(b.y); p=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy); n=vec3(n.x*cy+n.z*sy,n.y,-n.x*sy+n.z*cy);
  vSide=n.z<0.?1.:0.; if(n.z<0.) n=-n; float under=c.y>1.5||c.y<-1.5?1.:0.; p.y-=under*a.z*.26; vK=vec3(under,rad/max(a.z,1e-4),h(seed*3.7));
  vW=vec3(a.xy+p.xy,.12+p.z); vN=n; vLay=b.z; gl_Position=vec4(vW.xy/uHalf,0.,1.);
}`;
const FLAKE_F = HEAD + NOISE + LIGHT + PALETTE + `
in vec3 vN; in vec3 vW; in vec3 vK; flat in float vLay; in float vSide; out vec4 o; uniform float uGold; uniform vec4 uHeap;
void main(){
  vec3 N=normalize(vN); vec3 Ld=uLamp-vW; float dl=length(Ld); vec3 L=Ld/dl; float cone=coneAt(vW.xy);
  float n=vK.z; vec3 a=crustCol(vLay,.25+.6*n,.3+.6*n); if(vSide>.5) a=mix(a,vec3(.16,.10,.06),.55); a*=.80+.45*vn(vW.xy*150.+n*90.); a=mix(a,a*1.35,smoothstep(.55,1.,vK.y)*.7);
  float att=uLampI*(.55+1.35*cone)/(.42+dl*dl*.50); vec3 V=vec3(0,0,1),H=normalize(L+V); float d=max(dot(N,L),0.)*.85+.15;
  vec3 g=vec3(.96,.585,.24); a=mix(a,g*.62,uGold); att=mix(att,min(att,.95),uGold);
  vec3 c=a*(vec3(1.,.80,.56)*d*att*2.7+vec3(.05,.07,.078)*1.6)*mix(.48,1.15,fract(n*7.7)); c+=mix(vec3(.7,.75,.6)*.10,g*1.1,uGold)*pow(max(dot(N,H),0.),24.)*att;
  if(vK.x>.5) c*=.30;
  o=vec4(c,1.);
}`;

// ---------- lantern sprite, light shaft, motes ----------
const SPRITE = HEAD + `
in vec2 vUv; in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform vec4 uBox; uniform vec3 uTurn; uniform float uGain;
void main(){ vec2 d=vP-uTurn.xy; float c=cos(uTurn.z),s=sin(uTurn.z); d=mat2(c,-s,s,c)*d+uTurn.xy; vec2 u=(d-uBox.xy)/(uBox.zw-uBox.xy); if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))) discard; vec4 t=texture(uTex,u); o=vec4(t.rgb*uGain,t.a); }`;
const SHAFT = HEAD + NOISE + LIGHT + `
in vec2 vP; out vec4 o; uniform float uTime,uMotes;
void main(){ float y=uLamp.y-vP.y; float c=coneAt(vP); float f=c*exp(-max(y,0.)*.95)*(.75+.5*fb(vP*vec2(2.2,1.2)+vec2(uTime*.05,uTime*.08)));
  vec2 g=vP-uLamp.xy; float r2=dot(g,g); vec3 col=vec3(1.,.70,.36)*(f*.135+.055*exp(-r2*4.5)+.07*exp(-r2*40.));
  float m=0.; for(int i=0;i<3;i++){ float k=float(i); vec2 q=vP*(7.+k*4.)+vec2(sin(uTime*.13+k)*.6,uTime*(.10+.04*k)); vec2 id=floor(q); vec2 j=vec2(h21(id+k),h21(id+9.+k)); float d=length(fract(q)-.2-.6*j); m+=smoothstep(.030,.0,d)*step(.72,h21(id+3.7*k))*(.5+.5*sin(uTime*(.5+j.x)+j.y*6.)); }
  col+=vec3(1.,.78,.48)*m*(.05+.55*c*exp(-max(y,0.)*.5))*uMotes; o=vec4(col*uLampI,0.); }`;

// ---------- the mallet ----------
const TOOL = HEAD + NOISE + `
in vec2 vP; out vec4 o; uniform vec3 uG,uU,uA,uW; uniform float uLen,uKind,uScale,uFade; uniform vec3 uLamp; uniform float uLampI; float mat;
float cyl(vec3 p,float r,float h,float k){ vec2 d=vec2(length(p.xz)-r+k,abs(p.y)-h+k); return min(max(d.x,d.y),0.)+length(max(d,0.))-k; }
vec3 loc(vec3 p){ p-=uG; return vec3(dot(p,uU),dot(p,uA),dot(p,uW))/uScale; }
float map(vec3 w){ vec3 p=loc(w); float d; 
  if(uKind>2.5){ vec3 h=p-vec3(uLen,0,0); d=cyl(h,.115,.34,.014)+(vn3(vec3(atan(h.x,h.z)*3.,h.y*2.,1.))-.5)*.008; mat=1.; float cap=cyl(h-vec3(0,.29,0),.125,.075,.03); if(cap<d){d=cap;mat=2.;} float b1=cyl(h+vec3(0,.20,0),.122,.022,.006); if(b1<d){d=b1;mat=2.;} return d*uScale; }
  float t=clamp(p.x/uLen,0.,1.); vec3 q=p; q.x-=clamp(p.x,0.,uLen+.09); d=length(q)-mix(.024,.0185,t)+.003*smoothstep(.10,.0,p.x); mat=0.;
  vec3 h=p-vec3(uLen,0,0); float hd;
  if(uKind<.5){ hd=cyl(h,.074,.112,.045)+(vn3(h*60.)-.5)*.004; hd=min(hd,cyl(h+vec3(0,.05,0),.077,.012,.006)); mat=hd<d?4.:0.; }
  else if(uKind<1.5){ hd=cyl(h,.080+.006*cos(h.y*14.),.128,.012); mat=hd<d?1.:0.; }
  else { hd=cyl(h,.074,.125,.016); hd=min(hd,cyl(vec3(h.x,abs(h.y)-.105,h.z),.086,.026,.01)); mat=hd<d?2.:0.; }
  return min(d,hd)*uScale; }
void main(){
  vec3 ro=vec3(0,0,5),rd=normalize(vec3(vP,0.)-ro); float t=(uG.z>0.?3.0:3.4); bool hit=false; float mn=1.;
  for(int i=0;i<70;i++){ float d=map(ro+rd*t); mn=min(mn,d); if(d<.0008){hit=true;break;} t+=d*.92; if(t>5.4) break; }
  if(!hit) discard;
  vec3 p=ro+rd*t; map(p); float m=mat; vec2 e=vec2(.0012,0); vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
  vec3 l=loc(p); vec3 L=uLamp+vec3(0,0,.9)-p; float dl=length(L); L/=dl; vec3 H=normalize(L-rd); float d=max(dot(n,L),0.); vec3 a; float sp=.1,pw=20.;
  if(m<.5){ float g=vn(vec2(l.x*7.,atan(l.y,l.z)*3.))*.5+vn(vec2(l.x*22.,atan(l.y,l.z)*9.))*.5; a=mix(vec3(.13,.058,.026),vec3(.33,.17,.075),g); sp=.18; }
  else if(m<1.5){ vec3 h=l-vec3(uLen,0,0); float rr=length(h.xz); float g; if(abs(h.y)>.118&&uKind<2.5||abs(h.y)>.33) g=.5+.5*sin(rr*330.+vn(h.xz*40.)*3.); else g=vn(vec2(atan(h.x,h.z)*9.,h.y*9.))*.55+vn(vec2(atan(h.x,h.z)*30.,h.y*16.))*.45; a=mix(vec3(.17,.078,.032),vec3(.47,.255,.115),g); sp=.16; }
  else if(m<2.5){ a=vec3(.085,.085,.09)*(.7+.6*vn(l.xy*50.)); sp=1.1; pw=34.; }
  else { a=vec3(.52,.44,.33)*(.6+.6*vn3(l*85.)); sp=.02; if(abs(l.y+.05)<.013) a=vec3(.20,.08,.04); }
  float ao=clamp(map(p+n*.035)/.03,.3,1.); float rim=pow(1.-max(dot(n,-rd),0.),3.);
  vec3 c=a*(vec3(1.,.80,.56)*d*uLampI*2.1/(.45+dl*dl*.55)+vec3(.085,.10,.105)*(.6+.4*n.y)*1.2+vec3(.22,.12,.05)*max(-n.z*.2-n.x*.5,0.))*ao;
  c+=vec3(1.,.80,.55)*pow(max(dot(n,H),0.),pw)*sp*uLampI/(.5+dl*dl*.6); c+=vec3(1.,.62,.30)*rim*.10*ao;
  o=vec4(c*uFade,uFade); }`;

const DOWN = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uCut;
void main(){ vec3 c=vec3(0); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c+=texture(uTex,vUv+vec2(i,j)*uPx).rgb*(i==0?2.:1.)*(j==0?2.:1.); c/=16.; if(uCut>0.){ float m=max(c.r,max(c.g,c.b)); c*=max(m-uCut,0.)/max(m,1e-4); c=min(c,vec3(4.)); } o=vec4(c,1.); }`;
const UP = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uAmt;
void main(){ vec3 c=vec3(0); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c+=texture(uTex,vUv+vec2(i,j)*uPx*1.3).rgb*(i==0?2.:1.)*(j==0?2.:1.); o=vec4(c/16.*uAmt,0.); }`;
const FINAL = HEAD + NOISE + `in vec2 vUv; out vec4 o; uniform sampler2D uTex,uBloom; uniform float uTime,uExp;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture(uTex,vUv).rgb+texture(uBloom,vUv).rgb*.42; vec2 v=vUv-.5; c*=1.-dot(v,v)*.62; c=aces(c*uExp); c=pow(c,vec3(1./2.2)); c+=(h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.014; o=vec4(c,1.); }`;
const BLIT = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uGain; void main(){ o=vec4(texture(uTex,vUv).rgb*uGain,1.); }`;

root.VShaders = { QUAD, HALL, LANTERN, SURF, DISC, FLAKE_V, FLAKE_F, SPRITE, SHAFT, TOOL, DOWN, UP, FINAL, BLIT };
})(globalThis);
