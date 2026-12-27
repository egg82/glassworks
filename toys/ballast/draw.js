// WebGL2 view of the sim: raymarched cloud sea, baked rock, lit sprites, light bloom.
(function (root) {
'use strict';
const VS = `#version 300 es
out vec2 q;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);q=p;gl_Position=vec4(p,0,1);}`;
const HEAD = `#version 300 es
precision highp float;precision highp sampler3D;in vec2 q;out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.17));}
`;
const CLOUD = HEAD + `
uniform sampler3D N;uniform float asp,camY,hor,curve,under,t,smog;uniform vec3 lit,mid,dark,fogc,hL,hR,sLo,sHi;
float top(vec2 p){return -1.75+3.3*texture(N,vec3(p*.055,.1+t*.0012)).g+.9*(texture(N,vec3(p*.021+.3,.5)).r-.5);}
float dens(vec3 p,float hh){float e=texture(N,p*vec3(.21,.3,.21)+vec3(t*.004,0,0)).g;float f=texture(N,p*vec3(.62,.8,.62)-vec3(t*.007,0,0)).g;return clamp((hh-p.y)*2.1-(1.-e)*1.15-(1.-f)*.5+.35,0.,1.);}
void main(){
 vec2 n=vec2(q.x*asp,q.y);float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*.35;
 vec3 c=vec3(0);float a=0.;
 if(under<.999){
  vec3 d=vec3(n.x*.62,(q.y-hor)*.62,1.);vec3 L=normalize(vec3(.75,.5,.25));
  float side=smoothstep(-1.2,1.5,n.x);vec3 hz=mix(hL,hR,side);
  for(int i=0;i<64;i++){
   float s=1.1*pow(64.,(float(i)+j)/64.),ds=s*.067;vec3 p=vec3(0,camY,0)+d*s;float y=p.y+curve*(p.z*p.z+p.x*p.x*.6);
   if(y>1.9||y<-2.6)continue;vec3 w=vec3(p.x,y,p.z+t*.05);float hh=top(w.xz);if(y>hh+.3)continue;
   float k=dens(w,hh);if(k<.01)continue;
   vec3 w2=w+L*.42;float sh=exp(-2.3*dens(w2,top(w2.xz)));
   float up=smoothstep(-1.1,.55,y);vec3 col=mix(dark,mix(mid,lit,sh*(.55+.45*side)),up*.55+sh*.45);
   col=mix(col,hz,1.-exp(-s*.013));col=mix(fogc,col,mix(1.,smoothstep(1.4,5.5,s+q.y*2.),smog));
   float al=1.-exp(-k*ds*4.2);c+=(1.-a)*al*col;a+=(1.-a)*al;if(a>.985)break;
  }
 }
 if(under>.001){
  float v=0.,w=.5;vec2 p=n;for(int i=0;i<4;i++){float z=float(i)*.23+.1;float m=texture(N,vec3(p*(.10+.07*float(i))+vec2(t*.004*(1.+float(i)),camY*.09*(1.+float(i))),z)).r;v+=w*m;w*=.62;p+=m*.35;}
  float g=smoothstep(-1.1,1.3,q.y+(v-.55)*.9);vec3 s=mix(sLo,sHi,g);float glow=exp(-length((n-vec2(1.1,1.15))*vec2(.6,1.)));s+=sHi*glow*.5*(.5+v);s*=.72+.52*v;
  c=mix(c,s,under);a=mix(a,1.,under);
 }
 o=vec4(c,a);}`;
const SKY = HEAD + `
uniform sampler2D C;uniform sampler3D N;uniform float asp,hor,stars,t,limb;uniform vec3 zen,midc,hL,hR,sunc;
void main(){vec2 n=vec2(q.x*asp,q.y);float e=q.y-hor;float side=smoothstep(-1.3,1.6,n.x+q.y*.2);
 float br=texture(N,vec3(n*vec2(.10,.24)+q.y*.05,.3)).r-.5,br2=texture(N,vec3(n*vec2(.32,.9),.7+t*.0008)).r-.5;
 float ee=max(0.,e+br*.16+br2*.05);
 vec3 hz=mix(hL,hR,side);vec3 c=mix(hz,midc,smoothstep(.0,mix(.62,.2,limb),ee));c=mix(c,zen,smoothstep(mix(.35,.12,limb),mix(1.15,.62,limb),ee));
 vec2 sp=vec2(1.62,hor+.14);float r=length((n-sp)*vec2(.8,1.));c+=sunc*(exp(-r*1.8)*.20+exp(-r*5.)*.22);
 if(stars>0.){for(int k=0;k<2;k++){vec2 g=n*(k==0?26.:58.);vec2 id=floor(g),f=fract(g)-.5;float h=h1(id+float(k)*7.);if(h>.86){vec2 of=(h2(id)-.5)*.7;float b=pow((h-.86)/.14,3.);float tw=.75+.25*sin(t*(1.+h*3.)+h*90.);c+=stars*tw*(.6+1.6*b)*vec3(.85,.9,1.)*smoothstep(k==0?.12:.16,0.,length(f-of))*smoothstep(.05,.4,e);}}
  float mw=texture(N,vec3(n*.35+vec2(n.y*.3,0),.2)).r*texture(N,vec3(n*.9,.6)).r;c+=stars*vec3(.10,.08,.16)*smoothstep(.25,.6,mw)*exp(-pow((n.y*.8-n.x*.45-.25)*1.6,2.))*1.2;}
 vec2 cp=1.1/vec2(textureSize(C,0)),cu=q*.5+.5;vec4 cl=.2*(texture(C,cu)+texture(C,cu+cp)+texture(C,cu-cp)+texture(C,cu+cp*vec2(1,-1))+texture(C,cu+cp*vec2(-1,1)));c=c*(1.-cl.a)+cl.rgb;c+=limb*mix(vec3(.25,.4,.9),sunc,.35+.4*side)*exp(-abs(e+.015)*16.)*.55*(1.-cl.a*.75);o=vec4(c,1);}`;
// baked once: albedo+alpha, normal+crevice
const ROCK = `#version 300 es
precision highp float;in vec2 q;layout(location=0) out vec4 o;layout(location=1) out vec4 nn;
float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.17));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3+9.)*.15+vn(p*9.1)*.08;}
vec4 vor(vec2 p,out vec2 id){vec2 i=floor(p),f=p-i;float a=9.,b=9.;vec2 ca=vec2(0);id=i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=g+.12+.76*h2(i+g)-f;float d=dot(c,c);if(d<a){b=a;a=d;ca=c;id=i+g;}else if(d<b)b=d;}return vec4(sqrt(b)-sqrt(a),ca,sqrt(a));}
float W(float d){return 8.45*(1.-pow(clamp(d/6.7,0.,1.),1.22))+.12*sin(d*5.);}
void main(){
 vec2 p=vec2(q.x*9.,-3.7+q.y*4.4);p+=(vec2(fb(p*1.3),fb(p*1.3+40.))-.5)*.34;
 float side=clamp(1.-pow(abs(p.x)/8.5,2.),0.,1.),colx=p.x*.82,ci=floor(colx+.35*sin(colx*1.7)),lip=-.10-.62*sqrt(side)-.26*h1(vec2(ci,3.))*sqrt(side);
 float yT=.07-.62*smoothstep(7.1,8.4,abs(p.x));
 vec3 alb;vec3 n;float al=1.,cr=1.;
 if(p.y>lip){ // the trodden top, seen at a low angle
  if(p.y>yT||abs(p.x)>8.4)al=0.;vec2 id;vec4 v=vor(vec2(p.x*.8,p.y*2.6),id);float f=fb(p*vec2(1.6,7.));
  alb=mix(vec3(.62,.47,.35),vec3(.80,.64,.47),f)*(.88+.2*h1(id));cr=smoothstep(.0,.09,v.x);alb*=.62+.38*cr;float gr=smoothstep(.5,.72,fb(p*vec2(1.1,3.)+7.)+smoothstep(4.,8.,abs(p.x))*.28);alb=mix(alb,vec3(.42,.43,.20)*(.7+.6*f),gr*.75);
  n=normalize(vec3((h1(id)-.5)*.25,.95,.45));alb*=mix(1.12,.9,smoothstep(lip,lip+.12,p.y));
 }else{
  float d=lip-p.y;vec2 s=vec2(p.x/(1.-.085*d),d);vec2 id,ib;vec4 v=vor(vec2(s.x*.86,s.y*.40+.25*h1(vec2(ci,1.))),id);
  vec2 c=vec2(s.x+v.y/.86,s.y+v.z/.40);float cx=c.x*(1.-.085*max(c.y,0.));if(abs(cx)>W(max(c.y,.0)+.25)||abs(p.x)>W(d*.9)+.55)al=0.;
  vec4 u=vor(s*vec2(1.9,1.05)+id*3.7,ib);vec4 z=vor(s*vec2(4.6,3.1)+ib*1.7,ib);
  vec2 r=h2(id+3.)-.5,r2=h2(ib)-.5;n=vec3(r.x*1.75+p.x*.075,r.y*.8-.05,.75);n.xy+=r2*.42;n.xy-=v.yz*vec2(.5,.35);n=normalize(n);
  float e=smoothstep(0.,.10,v.x),e2=smoothstep(0.,.07,u.x);cr=mix(.18,1.,e)*mix(.72,1.,e2);
  alb=mix(vec3(.44,.33,.26),vec3(.64,.49,.375),h1(id+9.))*(.82+.36*fb(p*3.))*(.9+.2*h1(ib+4.));alb*=mix(.94,1.08,fb(vec2(p.x*9.,p.y*2.)));
  float hi=smoothstep(.10,.16,v.x)*(1.-smoothstep(.16,.26,v.x));alb+=hi*.10*vec3(1.,.8,.55)*step(0.,-v.y+.3*v.z);alb*=1.+.35*smoothstep(.22,.0,d);
 }
 o=vec4(alb*al,al);nn=vec4((n.xy*.5+.5)*al,cr*al,al);}`;
const ROCKF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A,B;uniform vec2 L;uniform vec3 sun,amb,gnd,fogc;uniform float haze,sag;
void main(){vec4 a=texture(A,uv);if(a.a<.01)discard;vec4 b=texture(B,uv);vec3 n;n.xy=b.xy/a.a*2.-1.;n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));float cr=b.z/a.a;
 float d=max(0.,dot(n,normalize(vec3(L,.55)))),up=n.y*.5+.5,dep=(1.-uv.y);vec3 c=a.rgb/a.a*(mix(gnd,amb,up)*(.55+.45*cr)*mix(1.,.62,smoothstep(.1,.9,dep))+sun*d*1.15*cr*mix(1.,.5,smoothstep(.15,.95,dep)));
 c=mix(c,fogc,clamp(haze+smoothstep(.45,1.05,dep)*sag,0.,1.));o=vec4(c*a.a,a.a);}`;
const RV = `#version 300 es
uniform vec4 R;uniform vec4 V;out vec2 uv;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);uv=c;vec2 p=(c-.5)*R.zw*2.;p=vec2(p.x*cos(V.w)-p.y*sin(V.w),p.x*sin(V.w)+p.y*cos(V.w))+R.xy;gl_Position=vec4(p.x*V.x,(p.y-V.z)*V.y,0,1);}`;
const SV = `#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec2 r;layout(location=2) in vec4 u;layout(location=3) in vec4 c;layout(location=4) in vec4 m;uniform vec4 V;out vec2 uv;out vec4 tint;out vec4 mm;flat out vec2 rot;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);uv=mix(u.xw,u.zy,k);vec2 p=(k*2.-1.)*a.zw;p=vec2(p.x*r.x-p.y*r.y,p.x*r.y+p.y*r.x)+a.xy;tint=c;mm=m;rot=r;gl_Position=vec4(p.x*V.x,(p.y-V.z)*V.y,0,1);}`;
// m: lit (1 lit, 0 flat, -1 contact shade), fog, glow, additive
const SF = `#version 300 es
precision highp float;in vec2 uv;in vec4 tint;in vec4 mm;flat in vec2 rot;out vec4 o;uniform sampler2D A,B;uniform vec2 L;uniform vec3 sun,amb,gnd,fogc,rimc;
void main(){vec4 t=texture(A,uv);const float e=1./1024.;
 if(mm.x<-.5){float g=smoothstep(mm.y>.5?.42:.05,mm.y>.5?.8:.6,texture(B,uv).g);o=vec4(tint.rgb*g*tint.a,g*tint.a);return;}
 if(mm.x<.5){vec4 c=t*vec4(tint.rgb,1.)*tint.a;o=vec4(c.rgb,c.a*(1.-mm.w));return;}
 float sx=texture(B,uv+vec2(e,0)).r-texture(B,uv-vec2(e,0)).r,sy=texture(B,uv+vec2(0,e)).r-texture(B,uv-vec2(0,e)).r,wx=texture(B,uv+vec2(e*4.,0)).g-texture(B,uv-vec2(e*4.,0)).g,wy=texture(B,uv+vec2(0,e*4.)).g-texture(B,uv-vec2(0,e*4.)).g,lx=texture(B,uv+vec2(e,0)).b-texture(B,uv-vec2(e,0)).b,ly=texture(B,uv+vec2(0,e)).b-texture(B,uv-vec2(0,e)).b;
 vec2 ll=vec2(L.x*rot.x+L.y*rot.y,L.x*rot.y-L.y*rot.x);float edge=texture(B,uv+normalize(ll)*e*4.5).r;
 if(t.a<.004)discard;
 vec2 g=vec2(sx+wx*1.1+lx*1.6,-(sy+wy*1.1+ly*1.6));g=vec2(g.x*rot.x-g.y*rot.y,g.x*rot.y+g.y*rot.x);
 vec3 n=normalize(vec3(-g*1.7,.8));float d=max(0.,dot(n,normalize(vec3(L,.6))));float rim=smoothstep(.25,.95,clamp(t.a-edge,0.,1.));
 vec3 alb=t.rgb/t.a*tint.rgb;vec3 c=alb*(mix(gnd,amb,n.y*.5+.5)+sun*d)*tint.a+rim*rimc*(.35+alb*.9)*tint.a;c+=mm.z*vec3(1.,.72,.4)*(.10+.5*rim+.25*alb);c=mix(c,fogc,mm.y);o=vec4(c*t.a,t.a);}`;
const WISP = HEAD + `
uniform sampler3D N;uniform float asp,t,amt,camY,cloudy;uniform vec3 fogc,midc;
void main(){vec2 n=vec2(q.x*asp,q.y);float a=texture(N,vec3(n*vec2(.17,.30)+vec2(t*.006,-camY*.35),.15+t*.002)).r,b=texture(N,vec3(n*vec2(.42,.62)+vec2(t*.013,-camY*.8),.6)).g;
 float f=smoothstep(-.42,-1.15,q.y+(a-.5)*1.3+(b-.5)*.35)*amt;f=max(f*.92,cloudy*(.45+.55*smoothstep(.3,.65,a*.6+b*.4)));vec3 c=mix(fogc,midc,clamp(b*.5+smoothstep(-1.,.2,q.y)*.55+cloudy*.5,0.,1.));o=vec4(c*f,f);}`;
const DOWN = HEAD + `uniform sampler2D C;uniform vec2 px;uniform float cut;void main(){vec2 u=q*.5+.5;vec3 c=texture(C,u+px*vec2(-1,-1)).rgb+texture(C,u+px*vec2(1,-1)).rgb+texture(C,u+px*vec2(-1,1)).rgb+texture(C,u+px*vec2(1,1)).rgb;c*=.25;if(cut>0.){float m=max(c.r,max(c.g,c.b));c*=smoothstep(cut,cut+.5,m);}o=vec4(c,1);}`;
const POST = HEAD + `uniform sampler2D C,B1,B2,B3;uniform sampler3D N;uniform float asp,bloom,t;void main(){vec2 u=q*.5+.5;vec3 c=texture(C,u).rgb;c+=(texture(B1,u).rgb*.4+texture(B2,u).rgb*.5+texture(B3,u).rgb*.6)*bloom;
 float g=texture(N,vec3(q*vec2(asp,1.)*2.3,.4)).r+texture(N,vec3(q*vec2(asp,1.)*6.1,.8)).r-1.;c*=1.+g*.03;c*=1.-.30*pow(length(q*vec2(.72,.62)),2.6);vec3 x=max(vec3(0),c);c=mix(x,1.-.22*exp(-(x-.78)/.22),step(.78,x));c+=(h1(gl_FragCoord.xy+fract(t))-.5)/200.;o=vec4(c,1);}`;

const hex = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16) / 255);
// the climb, keyed by altitude and blended between
const SM = { sLo: '#5a4030', sHi: '#e0b080' };
const KEYS = [
  { a: 0,    camY: -2.4, hor: .05, zen: '#7a5a3a', mid: '#6b4d33', hL: '#5a412c', hR: '#94693c', lit: '#c89a68', mc: '#8a6848', dk: '#4a3526', fog: '#33241a', sun: [.62, .44, .26], amb: [.60, .49, .37], gnd: [.27, .20, .15], rim: [.66, .46, .25], L: [.35, .94], haze: .13, stars: 0, limb: 0, wisp: .85, sLo: '#2e2018', sHi: '#a87844' },
  { a: .34,  camY: -.9,  hor: .06, zen: '#9a7048', mid: '#8a6240', hL: '#7a5638', hR: '#b9834a', lit: '#e0b07a', mc: '#a07a56', dk: '#5a4230', fog: '#4a3425', sun: [.80, .56, .33], amb: [.66, .53, .41], gnd: [.31, .23, .18], rim: [.9, .62, .34], L: [.45, .89], haze: .12, stars: 0, limb: 0, wisp: .9, sLo: '#3f2c20', sHi: '#d09a5c' },
  { a: .47,  camY: 2.05, hor: .10, zen: '#84626a', mid: '#b98078', hL: '#d69c80', hR: '#f4cd8c', lit: '#fbdcae', mc: '#d3a08c', dk: '#7d5e58', fog: '#4b3329', sun: [1.0, .70, .40], amb: [.62, .53, .53], gnd: [.36, .26, .23], rim: [1.25, .86, .48], L: [.80, .60], haze: .035, stars: 0, limb: 0, wisp: .88, ...SM },
  { a: .68,  camY: 2.7,  hor: .02, zen: '#5b4a6e', mid: '#a96f80', hL: '#de9a80', hR: '#ffd083', lit: '#ffd9a4', mc: '#cd9190', dk: '#6d5064', fog: '#5a3f44', sun: [1.05, .68, .38], amb: [.56, .48, .56], gnd: [.38, .27, .28], rim: [1.35, .85, .5], L: [.86, .5], haze: .015, stars: .12, limb: .25, wisp: .55, ...SM },
  { a: .82,  camY: 5,    hor: -.22, zen: '#171a3c', mid: '#3c3566', hL: '#9a6284', hR: '#ffae78', lit: '#f0b8a0', mc: '#8a6a92', dk: '#3c3558', fog: '#2c2844', sun: [.98, .66, .48], amb: [.38, .40, .60], gnd: [.36, .27, .36], rim: [1.3, .9, .72], L: [.9, .3], haze: 0, stars: .75, limb: .8, wisp: .22, ...SM },
  { a: 1.0,  camY: 8,    hor: -.42, zen: '#080b22', mid: '#1a1d48', hL: '#5a4a86', hR: '#ff9f78', lit: '#c9a0b4', mc: '#5d5488', dk: '#25254a', fog: '#15163a', sun: [.95, .72, .62], amb: [.32, .37, .60], gnd: [.32, .25, .36], rim: [1.2, .95, .9], L: [.9, .22], haze: 0, stars: 1, limb: 1, wisp: 0, ...SM },
  { a: 1.35, camY: 13,   hor: -.60, zen: '#04061a', mid: '#0d1236', hL: '#4c5aa8', hR: '#ffb48c', lit: '#a9a4d0', mc: '#4a5290', dk: '#1a2050', fog: '#0c1030', sun: [1.05, .84, .70], amb: [.36, .42, .66], gnd: [.32, .28, .42], rim: [1.35, 1.1, 1.0], L: [.85, .35], haze: 0, stars: 1.2, limb: 1.15, wisp: 0, ...SM },
];
for (const k of KEYS) for (const f in k) if (typeof k[f] === 'string') k[f] = hex(k[f]);
function envAt(alt) {
  let i = 0; while (i < KEYS.length - 2 && alt > KEYS[i + 1].a) i++; const A = KEYS[i], B = KEYS[i + 1], f = Math.max(0, Math.min(1, (alt - A.a) / (B.a - A.a))), e = {};
  for (const k in A) e[k] = Array.isArray(A[k]) ? A[k].map((v, j) => v + (B[k][j] - v) * f) : A[k] + (B[k] - A[k]) * f; return e;
}

function create(canvas, art) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const prog = (v, f) => {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) + s.slice(0, 200)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u };
  };
  const use = (P, vals) => { gl.useProgram(P.p); let unit = 0; for (const k in P.u) { const [loc, type] = P.u[k], v = vals[k]; if (v === undefined) throw new Error('uniform ' + k); if (type === gl.SAMPLER_2D || type === gl.SAMPLER_3D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(type === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, v); gl.uniform1i(loc, unit++); } else if (type === gl.FLOAT) gl.uniform1f(loc, v); else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v); else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v); else gl.uniform4fv(loc, v); } };
  const P = { cloud: prog(VS, CLOUD), sky: prog(VS, SKY), bake: prog(VS, ROCK), rock: prog(RV, ROCKF), spr: prog(SV, SF), wisp: prog(VS, WISP), down: prog(VS, DOWN), post: prog(VS, POST) };
  const empty = gl.createVertexArray(), tri = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function target(w, h, hdr, mips, n) {
    const f = gl.createFramebuffer(), tex = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (let i = 0; i < (n || 1); i++) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, hdr && half ? gl.RGBA16F : gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); tex.push(t); }
    return { f, t: tex[0], tex, w, h, free() { tex.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(f); } };
  }
  const into = T => { gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.f : null); gl.viewport(0, 0, T ? T.w : canvas.width, T ? T.h : canvas.height); };

  // tiling 3D noise: R soft fbm, G billows (inverted cell noise)
  const N3 = (function () {
    const n = 48, d = new Uint8Array(n * n * n * 2), rnd = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 873208821) ^ Math.imul(s, 1103515245); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const Q = t => t * t * (3 - 2 * t), mx = (p, r, t) => p + (r - p) * t;
    const val = (x, y, z, f, s) => { const X = x * f, Y = y * f, Z = z * f, i = X | 0, j = Y | 0, k = Z | 0, a = Q(X - i), b = Q(Y - j), c = Q(Z - k), g = (u, v, w) => rnd((i + u) % f, (j + v) % f, (k + w) % f, s); return mx(mx(mx(g(0, 0, 0), g(1, 0, 0), a), mx(g(0, 1, 0), g(1, 1, 0), a), b), mx(mx(g(0, 0, 1), g(1, 0, 1), a), mx(g(0, 1, 1), g(1, 1, 1), a), b), c); };
    const cell = (x, y, z, f, s) => { const X = x * f, Y = y * f, Z = z * f, i = X | 0, j = Y | 0, k = Z | 0; let b = 9; for (let c = -1; c < 2; c++) for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const I = (i + u + f) % f, J = (j + v + f) % f, K = (k + c + f) % f, dx = i + u + rnd(I, J, K, s) - X, dy = j + v + rnd(I, J, K, s + 1) - Y, dz = k + c + rnd(I, J, K, s + 2) - Z, e = dx * dx + dy * dy + dz * dz; if (e < b) b = e; } return Math.max(0, 1 - Math.sqrt(b)); };
    let o = 0; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x / n, b = y / n, c = z / n; d[o++] = 255 * Math.min(1, Math.max(0, (val(a, b, c, 4, 1) * .5 + val(a, b, c, 8, 2) * .27 + val(a, b, c, 16, 3) * .15 + val(a, b, c, 24, 4) * .08 - .5) * 1.5 + .5)); d[o++] = 255 * Math.min(1, (cell(a, b, c, 4, 11) * .6 + cell(a, b, c, 8, 21) * .28 + cell(a, b, c, 16, 31) * .14) * 1.25); }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, n, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, d); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t;
  })();
  const tex2 = (src, data, n) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); else { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); } gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const TA = tex2(art.canvas), TB = tex2(null, art.relief.data, art.relief.size);
  const rock = target(2048, 1002, false, true, 2); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, rock.w, rock.h); gl.disable(gl.BLEND); use(P.bake, {}); tri(); for (const t of rock.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }

  // sprite batch
  const ST = 18, MAX = 6000, buf = new Float32Array(ST * MAX), vb = gl.createBuffer(), va = gl.createVertexArray(); let n = 0;
  gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); [[4, 0], [2, 4], [4, 6], [4, 10], [4, 14]].forEach(([s, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, ST * 4, o * 4); gl.vertexAttribDivisor(i, 1); });
  function put(name, x, y, rot, sx, sy, r, g, b, a, lit, fog, glow, add) { if (n >= MAX) return; const s = art.at[name]; let o = n++ * ST; for (const v of [x, y, s.hw * sx, s.hh * sy, Math.cos(rot), Math.sin(rot), s.u0, s.v0, s.u1, s.v1, r, g, b, a, lit, fog || 0, glow || 0, add || 0]) buf[o++] = v; }
  function line(x0, y0, x1, y1, w, r, g, b, a, add) { const s = art.at.dot, l = Math.hypot(x1 - x0, y1 - y0); put('dot', (x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0), (l / 2 + w * .4) / s.hw, w / s.hh, r, g, b, a, 0, 0, 0, add); const o = (n - 1) * ST, u = (s.u0 + s.u1) / 2, v = (s.v0 + s.v1) / 2, e = .002; buf[o + 6] = u - e; buf[o + 7] = v - e; buf[o + 8] = u + e; buf[o + 9] = v + e; }
  function flush(U) { if (!n) return; use(P.spr, U); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, n * ST); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); n = 0; }

  const D = { gl, parts: [], links: [], pops: [], shake: 0, time: 0, still: false, viewH: 18.8, cy: 1.35, zoom: 1, res: 1 };
  let T = null;
  D.resize = function () {
    const dpr = Math.min(root.devicePixelRatio || 1, 2) * D.res, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr)); if (T && canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h; if (T) for (const k in T) T[k].free(); const s = k => target(Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k)), true), cw = Math.min(640, Math.ceil(w / 3));
    T = { cloud: target(cw, Math.ceil(cw * h / w), true), main: s(1), b0: s(4), b1: s(8), b2: s(16), b3: s(32) };
  };
  const isl = { x: 0, y: 0, c: 1, s: 0 };
  D.toWorld = (px, py) => { const W = canvas.clientWidth, H = canvas.clientHeight, vh = D.view, x = (px / W - .5) * vh * W / H - isl.x, y = D.cy + (.5 - py / H) * vh - isl.y; return { x: x * isl.c + y * isl.s, y: -x * isl.s + y * isl.c }; };
  D.toScreen = (x, y) => { const W = canvas.clientWidth, H = canvas.clientHeight, vh = D.view, X = x * isl.c - y * isl.s + isl.x, Y = x * isl.s + y * isl.c + isl.y; return { x: (X / (vh * W / H) + .5) * W, y: (.5 - (Y - D.cy) / vh) * H, unit: H / vh }; };
  const rnd = Math.random, part = o => { if (D.parts.length < 900) D.parts.push(Object.assign({ t: 0, life: 1, vx: 0, vy: 0, g: 0, s: 1, grow: 0, rot: 0, w: 0, c: [1, 1, 1], a: 1, k: 'soft', lit: 0, add: 0, drag: 1 }, o)); };
  const dust = (x, y, m, c) => { for (let i = 0; i < m; i++) { const a = rnd() * 6.28, v = 1 + rnd() * 2.5; part({ x, y, vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v * .7, life: .5 + rnd() * .7, s: .5 + rnd() * .6, grow: 1.3, c: c || D.env.mc, a: .34, drag: 3 }); } };
  const bits = (e, m, v, up) => { for (let i = 0; i < m; i++) part({ k: e.mat === 'wood' || e.mat === 'piano' ? 'plank' : 'chip', x: e.x, y: e.y, vx: (rnd() - .5) * v, vy: up + rnd() * 6, g: 24, w: (rnd() - .5) * 16, life: .8 + rnd() * .6, s: .3 + rnd() * .4, lit: 1, rot: rnd() * 6 }); };

  D.events = function (S, list) {
    for (const e of list) {
      if (e.type === 'hit') { const k = Math.min(1, e.v / 16) * Math.min(1.6, Math.pow(e.kg / 20, .3)); dust(e.x, e.y, Math.min(6, 1 + 4 * k | 0)); if (k > .5) bits(e, 4 * k, 9, 2); if (e.kg > 200 && e.v > 7) D.shake = Math.max(D.shake, .10); }
      if (e.type === 'grab') dust(e.x, e.y, 3);
      if (e.type === 'throw') bits(e, 5, 7, -2);
      if (e.type === 'gone') { D.pops.push({ x: Math.max(-11, Math.min(11, e.x)), y: -.6, t: 0, n: '+' + e.kg, s: .62 + Math.min(1.1, Math.pow(e.kg, .36) * .085) }); if (D.pops.length > 14) D.pops.shift(); }
      if (e.type === 'crash') { const vis = Math.max(0, 1 - e.alt * 1.1); if (vis > 0) { part({ x: e.x * .8, y: -8.2, life: .8, s: 3 + Math.pow(e.kg, .3), grow: 1, c: [1, .55, .22], a: .22 * vis, add: 1, front: 1 }); for (let i = 0; i < 4; i++) part({ x: e.x * .8 + (rnd() - .5) * 2, y: -8.6, vy: 1.2 + rnd(), life: 2, s: 2 + rnd() * 2, grow: 1.2, c: D.env.sHi, a: .16 * vis, front: 1 }); } }
      if (e.type === 'tug') { for (let i = 0; i < 9 + e.streak * 4; i++) { const a = rnd() * 6.28, v = 4 + rnd() * 9; part({ k: 'dot', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 18, life: .25 + rnd() * .35, s: .12 + rnd() * .14, c: [1.8, 1.05, .45], add: 1 }); } D.shake = Math.max(D.shake, .05); }
      if (e.type === 'snap') {
        const c = S.chains[e.i]; for (let s = c.ringAt * .55; s < 13; s += .4) { const p = link(c, s, 1), k = Math.exp(-s * .3); D.links.push({ x: p.x, y: p.y, a: p.a, vx: (rnd() - .5) * 6 - c.dx * 5 * k, vy: 5 * k - rnd() * 3, w: (rnd() - .5) * 12, k: p.k }); }
        for (let i = 0; i < 44; i++) { const a = rnd() * 6.28, v = 5 + rnd() * 16; part({ k: 'dot', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 14, life: .4 + rnd() * .7, s: .12 + rnd() * .2, c: [1.9, 1.15, .5], add: 1 }); }
        dust(e.x, e.y, 10); D.shake = .18; for (let i = 0; i < 22; i++) part({ k: 'chip', x: (rnd() - .5) * 13, y: -1.5 - rnd() * 3, vx: (rnd() - .5) * 3, vy: -1 - rnd() * 3, g: 16, w: (rnd() - .5) * 8, life: 1.8, s: .3 + rnd() * .7, lit: 1, rot: rnd() * 6 });
      }
      if (e.type === 'stomp') { for (let i = 0; i < 46; i++) { const x = (rnd() - .5) * 15.5; part({ x, y: .1, vx: (x - e.x) * .5, vy: 1.5 + rnd() * 3.5, life: .7 + rnd() * .6, s: .9 + rnd() * 1.1, grow: 1.4, c: D.env.mc, a: .32, drag: 2 }); } D.shake = .14; }
      if (e.type === 'spring') for (let i = 0; i < 6; i++) part({ x: e.x, y: .5, vx: 2 + rnd() * 4, vy: 5 + rnd() * 5, life: .45, s: .6, grow: 1, c: [1, .9, .75], a: .3, drag: 2 });
    }
  };
  const S_ = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // where along its run a chain link sits, and which way it lies
  function link(c, s, tight) {
    const sl = 1 - tight, f = u => { const b = Math.exp(-Math.pow((u - c.ringAt) / 1.7, 2)), w = Math.sin(u * .55 - D.time * 1.1 + c.i * 2) * .22 * sl * Math.min(1, u / 5) + Math.sin(u * 4 - D.time * 46) * .035 * c.ring; return { x: c.ax + c.dx * u * (1 - .45 * sl * Math.min(1, u / 7)) + w + c.rx * b, y: c.ay + c.dy * u + c.ry * b }; };
    const p = f(s), q = f(s + .1); return { x: p.x, y: p.y, a: Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2, k: Math.round(s / .4) & 1 ? 'linkB' : 'linkA' };
  }
  function chain(c, sc, dx, dy, back) {
    const fogAt = y => Math.min(.94, D.env.haze + S_(-3.4, -8.6, y) * (.35 + .6 * D.env.wisp) + (back ? .28 : 0));
    if (c.state === 'gone') { if (!back) for (let i = 0; i < 3; i++) { const a = Math.sin(D.time * 1.7 + c.i) * .12 * i; put(i & 1 ? 'linkB' : 'linkA', c.ax + a * .3, c.ay - .2 - i * .4, a, sc, sc, 1, 1, 1, 1, 1, fogAt(c.ay)); } return; }
    const hot = c.state === 'taut' ? .25 + .75 * (1 - c.hp / c.max) : 0;
    for (const odd of [1, 0]) for (let i = 0; i < 40; i++) { if ((i & 1) !== odd) continue; const s = .15 + i * .4 * sc, p = link(c, s, c.tight); if (p.y + dy < D.cy - D.view * .56) break; const near = back ? 0 : hot * Math.exp(-Math.pow((s - c.ringAt) / 1.3, 2)); put(i & 1 ? 'linkB' : 'linkA', p.x + dx, p.y + dy, p.a, sc * 1.12, sc * 1.12, 1 + near, 1 + near * .2, 1, 1, 1, fogAt(p.y + dy) * (1 - near * .7), near * .8); }
  }
  const TINT = { car: [[1, 1, 1], [1.12, .92, .72], [1.25, .62, .5]], fridge: [[1, 1, 1], [1.3, 1.12, .95], [1.1, .85, .72]], suitcase: [[1, 1, 1], [.62, .85, .9], [1.0, 1.15, .7]], sofa: [[1, 1, 1], [1.7, .72, .62], [1.5, 1.05, .6]], drum: [[1, 1, 1], [.55, 1.05, 1.3], [.95, 1.35, .9]], bike: [[1, 1, 1], [.75, 1.3, 1.5]], bucket: [[1, 1, 1], [1.25, .8, .65]] };
  const tint = b => { const L = TINT[b.kind], q = L ? L[b.id * 7 % L.length] : [1, 1, 1], v = .92 + .16 * ((b.id * 37 % 100) / 100); return [q[0] * v, q[1] * v, q[2] * v]; };
  const mid = (b, a, sc) => { const c = Math.cos(a), s = Math.sin(a); return [(c * b.cx - s * b.cy) * sc, (s * b.cx + c * b.cy) * sc]; };
  function body(b, x, y, a, sc, shade, fog, glow) { const [ox, oy] = mid(b, a, sc), t = tint(b); put(b.kind, x - ox, y - oy, a, sc, sc, t[0], t[1], t[2], shade, 1, fog, glow); }
  const toView = from => { for (let i = from; i < n; i++) { const o = i * ST, x = buf[o], y = buf[o + 1], c = buf[o + 4], s = buf[o + 5]; buf[o] = x * isl.c - y * isl.s + isl.x; buf[o + 1] = x * isl.s + y * isl.c + isl.y; buf[o + 4] = c * isl.c - s * isl.s; buf[o + 5] = s * isl.c + c * isl.s; } };

  D.frame = function (S, dt, hand) {
    D.resize(); D.time += dt; const t = D.time, E = D.env = envAt(S.alt), asp = canvas.width / canvas.height;
    D.view = Math.max(D.viewH * D.zoom * (1 + .10 * S_(.4, 1, S.alt) + .22 * S_(0, 8, S.ending)), 22 / asp); D.shake = Math.max(0, D.shake - dt * .6);
    const m = D.still ? .3 : 1, sk = D.still ? 0 : D.shake, tl = S.tilt * m + Math.sin(t * .31) * .004 * m;
    isl.x = Math.sin(t * .23) * .12 * m + Math.sin(t * 61) * sk * .5; isl.y = S.bob * .62 * m + Math.sin(t * .41) * .10 * m + Math.sin(t * 53) * sk; isl.c = Math.cos(tl); isl.s = Math.sin(tl);
    const inCloud = Math.exp(-Math.pow((S.alt - .405) / .035, 2)), V = [2 / (D.view * asp), 2 / D.view, D.cy, tl], sun = E.sun.map(v => v * (1 - .3 * inCloud));
    const base = { N: N3, asp, t, hor: E.hor - isl.y * .012, fogc: E.fog, hL: E.hL, hR: E.hR };
    gl.disable(gl.BLEND); into(T.cloud); use(P.cloud, { ...base, camY: E.camY, curve: .0002 + .011 * S_(.7, 1.1, S.alt), under: 1 - S_(.375, .425, S.alt), smog: E.wisp, lit: E.lit, mid: E.mc, dark: E.dk, sLo: E.sLo, sHi: E.sHi }); tri();
    into(T.main); use(P.sky, { ...base, C: T.cloud.t, stars: E.stars, limb: E.limb, zen: E.zen, midc: E.mid, sunc: E.sun }); tri();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U = { A: TA, B: TB, L: E.L, sun, amb: E.amb, gnd: E.gnd, fogc: E.fog.map((v, i) => v * .45 + E.mc[i] * .55), rimc: E.rim.map(v => v * .8), V };
    // far city, sinking away
    const cf = 1 - S_(.2, .36, S.alt); if (cf > 0) for (const [k, x, sc, a] of [[1.15, -9, 2.3, .30], [1.15, 10, 2.3, .30], [1.9, 2, 3.6, .42]]) put('city', x, -5.2 - S.alt * 14 * k + .5 * sc, 0, sc, sc, E.fog[0], E.fog[1], E.fog[2], a * cf, 0);
    // things on their way down
    let k0 = n; for (const f of S.fallers) if (f.s > .06) body(f.b, f.x, f.y, f.a, f.s, 1, Math.min(.96, (1 - f.s) * 1.15), 0);
    for (const i of [0, 1]) if (S.chains[i].state !== 'gone') chain(S.chains[i], .72, S.chains[i].dx < 0 ? 3.7 : -3.7, -3.2, true); for (const i of [0, 1]) chain(S.chains[i], 1, 0, 0);
    // the tree stands behind the heap; leaves come with the light
    const TS = .93, grow = .55 * S_(.37, .47, S.alt) + .45 * S_(1.5, 7, S.ending), tips = art.tips; put('tree', 0, -.15 + 5 * TS, Math.sin(t * .7) * .006 * m, TS, TS, 1, 1, 1, .85, 1, E.haze);
    for (const back of [1, 0]) tips.forEach(([x, y], i) => { const st = i * 37 % tips.length / tips.length, g = Math.max(0, Math.min(1, grow * 1.8 - st * .8)) * (back ? 1.5 : 1.15); if (g <= 0) return; const a = i * 2.4, r = back ? .28 : .12, up = Math.min(1, Math.max(0, (y - 2.2) / 2.4)), bl = S_(3 + st * 4, 5 + st * 4, S.ending), v = back ? .55 : .8 + .4 * up; put('leaf', x * TS + Math.cos(a) * r + Math.sin(t * 1.1 + i) * .03 * m, (y + 5) * TS - .15 + Math.sin(a) * r, a + Math.sin(t * .9 + i) * .05 * m, g, g, v * (1.05 + bl * .55), v * (1.02 + bl * .02), v * (.8 + bl * 1.5), 1, 1, E.haze, bl * .12); });
    toView(k0); flush(U);
    use(P.rock, { ...U, A: rock.tex[0], B: rock.tex[1], R: [isl.x + 3.7 * isl.s, isl.y - 3.7 * isl.c, 9, 4.4], haze: E.haze, sag: .15 + .6 * E.wisp }); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    k0 = n;
    for (let i = 0; i < 26; i++) { const x = (i / 25 * 2 - 1) * 7.4 + Math.sin(i * 9.1) * .3; if (Math.abs(x) > 3 && i % 3) put('tuft', x, .10 - .5 * S_(7, 8.3, Math.abs(x)), Math.sin(t * 1.3 + i) * .05 * m, .7 + .5 * Math.abs(Math.sin(i * 3.3)), .7 + .5 * Math.abs(Math.sin(i * 5.1)), .9, .9, .9, 1, 1, E.haze); }
    if (S.own.spring) put('mattress', 7.1, .06 - .1 * S.springKick, -.10, 1, 1 - .5 * S.springKick * Math.cos(t * 40), 1, 1, 1, 1, 1, E.haze, S.springKick * .3);
    // heap: a dark mass behind it first, then heavy things, then light ones on top
    const B = S.bodies.slice().sort((p, q) => (p.held - q.held) || (q.kg - p.kg) || (p.id - q.id)), cols = new Float32Array(40).fill(-9), col = x => Math.max(0, Math.min(39, Math.floor(x * 2) + 20));
    for (const b of B) { const rest = b.asleep ? 1 : b.held ? 0 : Math.max(0, 1 - (S.t - b.touch) * 3); b.rest = b.rest === undefined ? rest : b.rest + (rest - b.rest) * Math.min(1, dt * 9); if (b.rest > .3) for (let i = col(b.x - b.r * .7); i <= col(b.x + b.r * .7); i++) cols[i] = Math.max(cols[i], b.y + b.r * .7); }
    const depth = b => Math.max(0, Math.min(1, (cols[col(b.x)] - b.y - .5) / 5)) * b.rest;
    for (const b of B) if (b.rest > .02 && depth(b) > .02 && Math.hypot(b.vx, b.vy) < 1.5) { const k = 1 + (.05 + .5 * Math.min(1, depth(b) * 3.5)) / b.r, [ox, oy] = mid(b, b.a, k); put(b.kind, b.x - ox, b.y - oy, b.a, k, k, E.fog[0] * .6 + .03, E.fog[1] * .55 + .015, E.fog[2] * .55 + .01, b.rest, -1, 1); }
    for (const b of B) {
      const dep = depth(b), [ox, oy] = mid(b, b.a, 1); if (b.rest > .05) put(b.kind, b.x - ox - .05, b.y - oy - .07, b.a, 1.03, 1.03, .06, .035, .03, .42 * b.rest, -1);
      const sp = Math.hypot(b.vx, b.vy); if (!b.held && b.thrown && S.t - b.thrown < 1.2 && sp > 9) { const l = Math.min(3.4, sp * .085), ux = b.vx / sp, uy = b.vy / sp; for (const o of [-.45, .1, .5]) for (let i = 0; i < 5; i++) { const px = b.x - uy * b.r * o, py = b.y + ux * b.r * o, f0 = l * i / 5, f1 = l * (i + 1) / 5; line(px - ux * f0, py - uy * f0, px - ux * f1, py - uy * f1, .03, 1, .86, .62, .16 * (1 - i / 5), 1); } }
      body(b, b.x, b.y, b.a, 1, 1 - .40 * dep, E.haze, b.glow);
    }
    for (const i of [2, 3]) { const c = S.chains[i]; put('plate', c.ax, c.ay + .1, 0, 1, 1, 1, 1, 1, 1, 1, E.haze); chain(c, 1.12, 0, 0); }
    for (const c of S.chains) if (c.state === 'taut') { const p = S.ringPos(c), beat = .5 + .5 * Math.sin(t * 6.3), k = 1 + .08 * beat + .25 * c.ring; put('soft', p.x, p.y, 0, 4.4 * k, 4.4 * k, 1, .6, .25, .20 + .12 * beat + .3 * c.ring, 0, 0, 0, 1); put('ring', p.x, p.y, 0, k, k, 1.1, 1.1, 1.1, 1, 1, 0, .4 + .5 * c.ring); }
    for (let i = D.links.length - 1; i >= 0; i--) { const l = D.links[i]; l.vy -= 24 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.a += l.w * dt; if (l.y < -14) { D.links.splice(i, 1); continue; } put(l.k, l.x, l.y, l.a, 1.1, 1.1, 1, 1, 1, 1, 1, S_(-3, -9, l.y) * E.wisp); }
    for (const p of D.parts) if (!p.front) drawPart(p);
    // the pull between hand and thing, so weight can be seen as lag
    for (const j of S.grabs) { if (j.rx === undefined) continue; const x = j.b.x + j.rx, y = j.b.y + j.ry, hx = S.hand.x, hy = S.hand.y, l = Math.hypot(x - hx, y - hy); if (l < .12) continue; const sag = j.lead ? 0 : Math.max(0, .5 - l * .12); for (const [w, c] of [[.065, [.13, .07, .04]], [.036, [.82, .62, .38]]]) { let px = hx, py = hy; for (let i = 1; i <= 8; i++) { const f = i / 8, qx = hx + (x - hx) * f, qy = hy + (y - hy) * f - Math.sin(f * 3.14) * sag; line(px, py, qx, qy, w, ...c, 1); px = qx; py = qy; } } put('dot', x, y, 0, .8, .8, .85, .62, .36, 1, 0); }
    for (let i = D.pops.length - 1; i >= 0; i--) { const p = D.pops[i]; p.t += dt; if (p.t > 1.25) { D.pops.splice(i, 1); continue; } const a = Math.min(1, p.t * 14) * (1 - S_(.7, 1.25, p.t)), s = p.s * (1 + .35 * Math.exp(-p.t * 14)), w = .38 * s, y = p.y + 1.5 * (1 - Math.exp(-p.t * 2.4)); [...p.n].forEach((c, k) => { const x = p.x + (k - (p.n.length - 1) / 2) * w; put('c' + c, x + .03, y - .04, 0, s, s, .1, .05, .03, a * .5, 0); put('c' + c, x, y, 0, s, s, 1, .92, .74, a, 0); }); }
    toView(k0); flush(U);
    if (E.wisp > .01 || inCloud > .01) { use(P.wisp, { N: N3, asp, t, amt: E.wisp, camY: E.camY, cloudy: inCloud * .8, fogc: E.fog, midc: E.mc }); tri(); }
    for (const p of D.parts) if (p.front) drawPart(p);
    for (let i = D.parts.length - 1; i >= 0; i--) { const p = D.parts[i]; p.t += dt; if (p.t > p.life) { D.parts[i] = D.parts[D.parts.length - 1]; D.parts.pop(); continue; } const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.w * dt; }
    if (S.ending > 5 && rnd() < dt * 14) { const q = tips[rnd() * tips.length | 0]; part({ k: 'petal', x: q[0] * TS, y: (q[1] + 5) * TS, vx: .4 + rnd(), vy: -.2 + rnd() * .3, g: .16, life: 6, s: .7 + rnd() * .5, c: [1.1, .82, .86], w: 1 + rnd() * 2, drag: .3 }); }
    if (hand && hand.show) { const nm = hand.closed ? 'handC' : 'handO', g = S.own.gloves, k = (g ? 1.0 : .86) * (hand.scale || 1), c = g ? [1.15, .72, .6] : [1, 1, 1], r = .12 + Math.max(-.5, Math.min(.5, -hand.vx * .012)); k0 = n; put(nm, hand.x + .03, hand.y - .06, r, k, k, 0, 0, 0, .4, -1); put(nm, hand.x, hand.y, r, k, k, ...c, 1, 1, 0, hand.over ? .22 : 0); toView(k0); }
    flush(U);
    gl.disable(gl.BLEND); let src = T.main; for (const [i, b] of [T.b0, T.b1, T.b2, T.b3].entries()) { into(b); use(P.down, { C: src.t, px: [1 / src.w, 1 / src.h], cut: i ? 0 : .82 }); tri(); src = b; }
    into(null); use(P.post, { C: T.main.t, B1: T.b1.t, B2: T.b2.t, B3: T.b3.t, N: N3, asp, bloom: .55, t }); tri();
  };
  function drawPart(p) { const f = p.t / p.life, a = p.a * (p.k === 'soft' ? Math.min(1, p.t * 12) * (1 - f) * (1 - f) : 1 - f * f), s = p.s * (1 + p.grow * f) * (p.lit ? Math.min(1, (1 - f) * 4) : 1); put(p.k, p.x, p.y, p.rot, s, s, p.c[0], p.c[1], p.c[2], p.lit ? 1 : a, p.lit, 0, 0, p.add); }
  D.env = envAt(0); D.view = D.viewH; return D;
}
root.BallastDraw = { create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
