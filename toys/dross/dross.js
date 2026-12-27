{
// The vat's surface is a square texture over x,z in [-1.1,1.1]. sim: crust height, heat of the bare metal, and how far the
// crust there has been carried (so its plates travel with it). surf: that, turned into relief and glow, with mips that
// double as soft light. view: one ray per pixel against vat, blade and relief. Then bloom and a grade.
const c=document.getElementById('c'),gl=c.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
const hint=document.getElementById('h');if(!gl||!gl.getExtension('EXT_color_buffer_float')){hint.textContent='This needs WebGL 2 with float textures.';throw 0}
const N=512,M=1024;
const NOISE=`float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+7.3));}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
`;
const prog=fs=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,'out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}'],[gl.FRAGMENT_SHADER,'in vec2 v;out vec4 o;\n'+NOISE+fs]]){const h=gl.createShader(t);gl.shaderSource(h,'#version 300 es\nprecision highp float;precision highp int;\n'+s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}return{p,u}};
const SIM=prog(`uniform sampler2D s;uniform vec4 B;uniform vec2 n;uniform float w,dt,down,grow,seed,flux;uniform vec3 K;
void main(){vec2 p=(v-.5)*2.2;vec2 q=vec2(-n.y,n.x),r=p-B.xy;float step_=B.z,t=dot(r,n),a=abs(dot(r,q));vec2 src=p;float sq=1.;
 float ragged=(ns(p*34.)-.5)*.03;
 if(down>.5&&t>0.){float k=smoothstep(w+.07,w-.03,a+ragged)*exp(-t/.13),u=step_*k;src=p-n*u;sq=1.+u/.13;}
 vec4 x=texture(s,src/2.2+.5);x.zw+=src-p;x.x*=sq;
 if(down>.5&&t<=0.&&t>-step_-.012&&a<w+ragged){x.x*=.02;x.y=1.;}
 vec2 e=vec2(1./512.,0);float av=(texture(s,v+e).x+texture(s,v-e).x+texture(s,v+e.yx).x+texture(s,v-e.yx).x)*.25;
 x.x+=(av-x.x)*.35*smoothstep(.10,.24,x.x)*smoothstep(.02,.06,av);x.x=min(x.x,.26);
 float fl=0.;for(int i=0;i<4;i++){vec2 z=i==0?e.xy:i==1?-e.xy:i==2?e.yx:-e.yx;float nb=texture(s,v+z).x,df=nb-x.x,ok=smoothstep(.012,.05,min(nb,x.x));fl+=sign(df)*(max(abs(df)-.0062,0.)*ok+max(abs(df)-.075,0.)*(1.-ok)*.5);}x.x+=fl*.2;
 float lo=min(min(texture(s,v+e).x,texture(s,v-e).x),min(texture(s,v+e.yx).x,texture(s,v-e.yx).x));if(lo<.018&&x.x>.02){x.x=max(0.,x.x-flux*dt);if(x.x<=.02)x.y=max(x.y,.85);}
 if(K.z>0.){float k=length(p-K.xy)+(ns(p*22.+seed)-.5)*.09;if(k<K.z){x.x*=.02;x.y=1.15;}else x.x+=.075*exp(-(k-K.z)*16.);}
 float R=length(p);if(R>.985)x.x*=exp(-dt*9.);
 x.y=max(.30,x.y-dt*.055);
 float want=.050+.045*fbm(p*4.+seed);if(grow>0.){float g=smoothstep(0.,1.,grow*1.6-R*.6);x.x=mix(x.x,want,g*.12);x.zw*=1.-g*.12;}
 o=x;}`);
const SURF=prog(`uniform sampler2D s;uniform float t,seed;
vec2 vor(vec2 p,out vec2 id){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=g+h2(i+g+seed)*.86-f;float d=dot(q,q);if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
void main(){vec4 x=texture(s,v);vec2 p=(v-.5)*2.2,m=p+x.zw;vec2 id,id2;vec2 wob=vec2(fbm(m*5.),fbm(m*5.+9.))-.5;
 vec2 a=vor(m*5.2+wob*.9,id),b=vor(m*13.+wob*1.4,id2);float big=a.y-a.x,sm=b.y-b.x;
 float solid=smoothstep(.012,.034,x.x+(fbm(m*9.)-.5)*.018);
 float crumple=smoothstep(.08,.22,x.x);
 float gap=smoothstep(.0,.13,big+(fbm(m*30.)-.5)*.05),hair=smoothstep(0.,.10,sm);
 float open=(1.-gap)*(1.-crumple*.8);
 float fold=abs(sin((x.z*n_()+x.w*14.)+fbm(m*9.)*5.))*crumple;
 float H=x.x*(.75+.5*h1(id+seed))+.020*smoothstep(0.,.30,big)+.006*hair*(1.-crumple)+.014*fbm(m*26.)+.012*fold+.040*crumple*smoothstep(0.,.35,sm)*(.4+h1(id2+3.));
 H*=solid;H*=1.-open*.92;
 float bare=1.-solid*(1.-open);
 float heat=mix(.52+.25*ns(p*3.+t*.2),x.y,1.-solid);
 o=vec4(H,bare,heat,bare*(.25+heat)*(solid>.5?.55:1.)*step(length(p),1.02));}`.replace('x.z*n_()','x.z*12.'));
const VIEW=prog(`uniform sampler2D S,D;uniform float t,asp,tot,w,lift,dip;uniform vec2 B,n;uniform vec2 zoom,B2,n2;uniform float two,w2;uniform vec3 ca,cb,cc,lc;
const float RI=1.02,RO=1.17,RH=.15;
vec2 uv(vec2 p){return p/2.2+.5;}
float glow(vec2 p,float l){return textureLod(S,uv(p),l).a;}
vec3 hot(float k){return ca*smoothstep(0.,.45,k)*1.1+cb*smoothstep(.30,.85,k)*1.5+cc*smoothstep(.80,1.25,k)*2.;}
float cyl(vec3 o,vec3 d,float r,bool far){float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),q=b*b-a*(dot(o.xz,o.xz)-r*r);if(q<0.)return -1.;q=sqrt(q);return (-b+(far?q:-q))/a;}
vec3 iron(vec3 p,vec3 N,vec3 d,float g,vec3 toward,float grime){
 vec3 L=normalize(toward);float df=max(dot(N,L)*.6+.4,0.);vec3 al=vec3(.20,.165,.15)*(.45+.75*grime);
 vec3 warm=lc*g;float sp=pow(max(dot(reflect(d,N),L),0.),14.);
 vec3 K=normalize(vec3(-.5,.8,.35));float kd=max(dot(N,K),0.),ks=pow(max(dot(reflect(d,N),K),0.),30.);
 return al*warm*df*2.1+warm*sp*.55*grime+al*vec3(.30,.36,.48)*kd*.75+vec3(.35,.42,.55)*ks*.10*grime;}
vec4 box(vec3 o,vec3 d,vec3 c,mat3 A,vec3 h,out vec3 N){vec3 q=(o-c)*A,e=d*A;vec3 m=1./e,k=abs(m)*h,a=-m*q-k,b=-m*q+k;float x=max(max(a.x,a.y),a.z),y=min(min(b.x,b.y),b.z);if(x>y||y<0.)return vec4(-1);N=A*(-sign(e)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz));return vec4(x,q+e*x);}
float cap(vec3 o,vec3 d,vec3 a,vec3 b,float r){vec3 ba=b-a,oa=o-a;float bb=dot(ba,ba),bd=dot(ba,d),bo=dot(ba,oa),rd=dot(d,oa),oo=dot(oa,oa),A=bb-bd*bd,Bq=bb*rd-bo*bd,C=bb*oo-bo*bo-r*r*bb,h=Bq*Bq-A*C;if(h<0.)return -1.;float x=(-Bq-sqrt(h))/A,y=bo+x*bd;return y>0.&&y<bb?x:-1.;}
void skim(vec3 ro,vec3 d,vec2 B,vec2 n,float w,float lift,float dip,inout vec3 col,inout float T){vec3 q=vec3(-n.y,0.,n.x),fw=normalize(vec3(n.x,-.32,n.y)),up=cross(fw,q);if(up.y<0.)up=-up;vec3 C=vec3(B.x,.115+lift*.32-dip*.012,B.y)-vec3(n.x,0,n.y)*.020;mat3 A=mat3(q,up,fw);vec3 N;vec4 h=box(ro,d,C,A,vec3(w,.105,.013),N);float g=glow(B-n*.12,3.4)*1.3+glow(B+n*.1,4.)*.7+.10;
  vec3 top=C+up*.10,end=top+vec3(.95,1.15,.10);float hk=cap(ro,d,top,end,.030);
  if(hk>0.&&hk<T){T=hk;vec3 p=ro+d*hk,ax=normalize(end-top),N2=normalize(p-top-ax*dot(p-top,ax));col=iron(p,N2,d,.12+g*exp(-length(p-top)*1.4),vec3(B.x-p.x,-.6,B.y-p.z),.75);}
  if(h.x>0.&&h.x<T){T=h.x;vec3 p=ro+d*h.x;float hh=(h.z+.105)/.21,ed=max(abs(h.y)-w+.012,abs(h.z)-.093);float gn=.06+.42*fbm(h.yz*vec2(9.,34.))*fbm(h.yz*40.+3.)*2.;col=iron(p,normalize(N+up*(ns(h.yz*vec2(8.,120.))-.5)*.35),d,g*(.75-hh*.55),-up-vec3(n.x,0,n.y)*.4+vec3(0,.1,0),gn+.2);
   col+=ca*g*exp(-hh*7.)*1.4+vec3(1.,.55,.2)*smoothstep(-.004,.006,ed)*g*.30*exp(-hh*3.5);float br=length(vec2(abs(h.y)-.045,h.z-.06));if(br<.016)col=iron(p,normalize(N+vec3(0,.5,0)),d,g*.8,vec3(0,-1,0),1.)*1.5;}}
void main(){
 vec2 s=(v*2.-1.)*vec2(asp,1.)*zoom.x;
 vec3 ro=vec3(0.,1.93,-1.86),ta=vec3(0.,-.10,.02),f=normalize(ta-ro),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r),d=normalize(f*2.45+r*s.x+u*s.y);
 float T=1e3;vec3 col=vec3(0);float flick=.92+.08*ns(vec2(t*3.,1.));float G=tot*flick;
 // the room: wall behind, floor below
 {float tw=(3.0-ro.z)/d.z,tf=(-1.25-ro.y)/d.y;bool wall=tw>0.&&(tw<tf||tf<0.);T=wall?tw:tf;vec3 p=ro+d*T;vec2 b=wall?p.xy*vec2(2.1,4.6):p.xz*vec2(1.5,1.5);
  if(wall)b.x+=mod(floor(b.y),2.)*.5;vec2 e=abs(fract(b)-.5);float mort=smoothstep(.5,.455,e.x)*smoothstep(.5,wall?.43:.46,e.y);float tone=.55+.7*h1(floor(b))*.7+.35*fbm(b*5.);
  vec3 al=vec3(.072,.056,.052)*mix(.35,tone,mort);float dist=length(p-vec3(0,.2,0));vec3 N=wall?vec3(0,0,-1):vec3(0,1,0);
  col=al*lc*(.10+G)*17./(1.+dist*dist*.6)*(wall?1.:.5*smoothstep(1.2,2.6,length(p.xz)));col+=al*vec3(.13,.16,.22)*2.2*(wall?smoothstep(-1.5,2.,p.y):.6);}
 // outside of the vat, near side
 {float x=cyl(ro,d,RO,false);if(x>0.&&x<T){vec3 p=ro+d*x;if(p.y<RH){T=x;vec3 N=normalize(vec3(p.x,0,p.z));float an=atan(p.z,p.x),pl=abs(fract(an*2.5465)-.5);float gr=fbm(vec2(an*9.,p.y*7.));
   float band=smoothstep(.10,.115,abs(p.y+.30));vec2 rv=vec2((fract(an*12.7324)-.5)*.49,(p.y+.30));float rr=length(rv);if(rr<.045){N=normalize(N+vec3(0,1,0)*rv.y*14.+vec3(-N.z,0,N.x)*rv.x*14.);gr=.9;}
   col=iron(p,N,d,(.10+.9*G)*exp(-(RH-p.y)*1.5),vec3(p.x*.3,1.,p.z*.3),gr*(.6+.4*band))*(.35+.65*smoothstep(.0,.03,pl))*smoothstep(-1.35,.1,p.y);}}}
 // rim
 {float x=(RH-ro.y)/d.y;vec3 p=ro+d*x;float R=length(p.xz);if(x>0.&&x<T+.001&&R>RI&&R<RO){T=x;float an=atan(p.z,p.x),k=an*5.0930;vec2 rv=vec2((fract(k)-.5)/5.093*1.1,R-1.095);float rr=length(rv);vec3 N=vec3(0,1,0);vec2 rad=p.xz/R;
   float bev=smoothstep(RI+.018,RI,R)-smoothstep(RO-.018,RO,R);N=normalize(N-vec3(rad.x,0,rad.y)*bev*.9);float gr=.35+.65*fbm(p.xz*9.);float ao=1.;
   if(rr<.026){vec2 z=rv/.026;vec3 tan_=vec3(-rad.y,0,rad.x);N=normalize(vec3(0,1,0)*sqrt(max(0.,1.-dot(z,z)))+tan_*z.x*.9+vec3(rad.x,0,rad.y)*z.y*.9);gr=.95;}else ao=smoothstep(.024,.040,rr);
   float seam=abs(fract(k/4.+.125)-.5);ao*=smoothstep(.003,.010,seam);N.xz+=(vec2(ns(p.xz*70.),ns(p.xz*70.+5.))-.5)*.16;
   float g=glow(rad*.86,4.5)*1.1+glow(rad*.6,6.)*.8;col=iron(p,normalize(N),d,g*.85*flick,vec3(-rad.x,.45,-rad.y),gr)*mix(.25,1.,ao);}}
 // inner wall, far side
 {float x=cyl(ro,d,RI,true);if(x>0.&&x<T+.01){vec3 p=ro+d*x;if(p.y<RH&&p.y>-.02){T=x;vec2 rad=p.xz/RI;vec3 N=vec3(-rad.x,0,-rad.y);float g=glow(rad*.93,3.)*1.5+glow(rad*.8,5.)*1.2;float gr=.4+.6*fbm(vec2(atan(p.z,p.x)*14.,p.y*20.));
   col=iron(p,N,d,g*1.1*flick,vec3(-rad.x,-.35,-rad.y),gr)*(.55+.45*smoothstep(RH,0.,p.y))+ca*g*.55*smoothstep(.05,0.,p.y);}}}
 // the surface: march down through the relief
 {float x0=(.30-ro.y)/d.y,x1=(-.001-ro.y)/d.y;vec3 a=ro+d*x0,b=ro+d*x1;float k=0.,hit=1.,ph=0.;
  for(int i=1;i<=44;i++){float q=float(i)/44.;vec3 p=mix(a,b,q);float h=length(p.xz)<1.02?textureLod(S,uv(p.xz),0.).r:0.;if(p.y<h){float lo=float(i-1)/44.,hi=q;for(int j=0;j<5;j++){float m=(lo+hi)*.5;vec3 y=mix(a,b,m);if(y.y<textureLod(S,uv(y.xz),0.).r)hi=m;else lo=m;}hit=hi;break;}}
  vec3 p=mix(a,b,hit);float x=mix(x0,x1,hit);if(length(p.xz)<RI&&x<T+.02&&x>0.){T=x;
   vec4 sf=textureLod(S,uv(p.xz),0.);vec4 dd=texture(D,uv(p.xz));vec2 m=p.xz+dd.zw;float e=.0022;
   vec2 gr=vec2(textureLod(S,uv(p.xz+vec2(e,0)),0.).r-textureLod(S,uv(p.xz-vec2(e,0)),0.).r,textureLod(S,uv(p.xz+vec2(0,e)),0.).r-textureLod(S,uv(p.xz-vec2(0,e)),0.).r)/(2.*e);
   vec3 N=normalize(vec3(-gr.x,1.15,-gr.y)+vec3(ns(m*95.)-.5,0,ns(m*95.+3.)-.5)*.75+vec3(ns(vec2(m.x-m.y,p.y*1.6)*62.)-.5,ns(vec2(m.x+m.y,p.y)*48.)-.5,ns(vec2(m.y,p.y*1.6)*66.)-.5)*.9*smoothstep(.5,2.,length(gr)));
   // light comes from wherever metal is bare: brightness from a mip, direction from that mip's slope
   float E=.085,g3=glow(p.xz,3.2),g5=glow(p.xz,5.2);vec2 L2=vec2(glow(p.xz+vec2(E,0),4.)-glow(p.xz-vec2(E,0),4.),glow(p.xz+vec2(0,E),4.)-glow(p.xz-vec2(0,E),4.));
   vec3 L=normalize(vec3(L2*5.5,.16));float lam=max(dot(N,L),0.),li=g3*1.3+g5*1.6;
   vec3 al=vec3(.105,.088,.082)*(.45+.95*fbm(m*17.));
   vec3 crust=al*lc*li*lam*4.6+lc*1.15*pow(max(dot(reflect(d,N),L),0.),9.)*li*.22;
   vec3 K=normalize(vec3(-.55,.75,.45));crust+=al*vec3(.42,.50,.66)*(max(dot(N,K),0.)*.62+.05);crust+=vec3(.5,.6,.8)*pow(max(dot(reflect(d,N),K),0.),24.)*.05;
   crust+=ca*.9*smoothstep(.030,.004,sf.r)*.35*sf.b;
   // metal: slow folded currents, paler where fresh, skinning over as it cools
   vec2 q=p.xz*2.6;vec2 wp=vec2(fbm(q+vec2(t*.05,0)),fbm(q+vec2(4.,-t*.06)));float n1=fbm(q*1.3+wp*2.6+t*.03),n2=fbm(q*3.+wp*4.-t*.05);
   float th=sf.b*.95+(n1-.5)*.95+(n2-.5)*.35;float vein=1.-abs(n1*2.-1.);th+=pow(vein,9.)*.28;
   float edge=smoothstep(.0,.55,textureLod(S,uv(p.xz),3.).g);th-=(1.-edge)*.30;
   float skin=smoothstep(.62,.32,sf.b)*smoothstep(.45,.62,fbm(p.xz*7.+wp*3.));vec3 metal=hot(th)*mix(1.,.38,skin);
   vec2 rp=vec2(ns(p.xz*9.+t*.35),ns(p.xz*9.+7.-t*.3))-.5;vec3 RN=normalize(vec3(rp.x*.10,1.,rp.y*.10)),rf=reflect(d,RN);metal+=cc*.8*smoothstep(.978,.998,dot(rf,normalize(vec3(-.32,.72,.62))))*.3*ns(p.xz*vec2(40.,9.));
   col=mix(crust,metal*flick,sf.g);}}
 skim(ro,d,B,n,w,lift,dip,col,T);if(two>.5)skim(ro,d,B2,n2,w2,0.,1.,col,T);
 col+=lc*.8*G*.055*exp(-length(vec2(s.x*.55,s.y-.25))*1.2);
 o=vec4(col,1);}`);
const BLUR=prog(`uniform sampler2D s;uniform vec2 d;uniform float cut;void main(){vec3 a=vec3(0);float W[5]=float[](.227,.194,.121,.054,.016);for(int i=-4;i<=4;i++){vec3 x=min(texture(s,v+d*float(i)*1.3).rgb,vec3(6));if(cut>0.)x*=smoothstep(cut,cut+1.,max(x.r,max(x.g,x.b)));a+=x*W[abs(i)];}o=vec4(a,1);}`);
const GRADE=prog(`uniform sampler2D s,b,b2;uniform float t;void main(){vec2 q=v;q+=vec2(ns(v*vec2(26.,18.)-vec2(0,t*1.4))-.5,0.)*.0016*smoothstep(.2,.7,v.y);vec3 c=texture(s,q).rgb+texture(b,q).rgb*.20+texture(b2,q).rgb*.34;vec2 e=v-.5;c*=1.-dot(e,e)*.9;c*=1.12;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.90));c+=(h1(gl_FragCoord.xy+fract(t)*61.)-.5)*.018;o=vec4(c,1);}`);
// embers, as points
const EM=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,'layout(location=0)in vec4 a;out float k;void main(){k=a.z;gl_Position=vec4(a.xy,0,1);gl_PointSize=a.w;}'],[gl.FRAGMENT_SHADER,'in float k;uniform vec3 lc;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4((lc+vec3(.1,.12,.08)*k)*k*3.*smoothstep(1.,.1,d),0);}']]){const h=gl.createShader(t);gl.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s);gl.compileShader(h);gl.attachShader(EM,h)}gl.linkProgram(EM);
const eb=gl.createBuffer(),ev=gl.createVertexArray(),nv=gl.createVertexArray();gl.bindVertexArray(ev);gl.bindBuffer(gl.ARRAY_BUFFER,eb);gl.bufferData(gl.ARRAY_BUFFER,400*16,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);

const tgt=(w,h,mip)=>{const t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,mip?Math.floor(Math.log2(Math.max(w,h)))+1:1,gl.RGBA16F,w,h);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return{t,f,w,h}};
let A=tgt(N,N),Bt=tgt(N,N),S=tgt(M,M,true),R={};const rf=gl.createFramebuffer();
const use=(P,to,set)=>{gl.bindVertexArray(nv);gl.useProgram(P.p);gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);gl.viewport(0,0,to?to.w:c.width,to?to.h:c.height);let i=0;for(const k in set){const x=set[k],l=P.u[k];if(l===undefined)continue;if(x&&x.t){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,x.t);gl.uniform1i(l,i++)}else if(Array.isArray(x))gl['uniform'+x.length+'f'](l,...x);else gl.uniform1f(l,x)}gl.drawArrays(gl.TRIANGLES,0,3)};
let asp=1,zoom=1;const fit=()=>{const q=Math.min(devicePixelRatio||1,1.5,1920/innerWidth);c.width=innerWidth*q;c.height=innerHeight*q;asp=c.width/c.height;zoom=Math.max(1,1.42/asp);for(const k in R){gl.deleteTexture(R[k].t);gl.deleteFramebuffer(R[k].f)}const w=c.width,h=c.height;R={m:tgt(w,h),a:tgt(w>>2,h>>2),b:tgt(w>>2,h>>2),c:tgt(w>>4,h>>4),d:tgt(w>>4,h>>4)}};addEventListener('resize',fit);fit();

// ---- sound: scrape follows the blade, metal roars softly under it, clods land in the chute
let ac,scr,scf,roar,out,mute=false;const wake=()=>{if(ac){ac.resume();return}ac=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});const cm=ac.createDynamicsCompressor();out=ac.createGain();out.gain.value=mute?0:.8;out.connect(cm);cm.connect(ac.destination);
 const nb=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),x=nb.getChannelData(0);let b=0;for(let i=0;i<x.length;i++){const w=Math.random()*2-1;b=b*.93+w*.07;x[i]=w*.35+b*1.6+(Math.random()<.0009?(Math.random()*2-1)*2.5:0)}
 const src=(f,q,ty)=>{const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nb;s.loop=true;s.loopStart=Math.random();fl.type=ty;fl.frequency.value=f;fl.Q.value=q;g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(out);s.start();return[g,fl]};
 [scr,scf]=src(900,.9,'bandpass');[roar]=src(120,.5,'lowpass');wake.nb=nb};
const thud=(k,pan)=>{if(!ac)return;const T=ac.currentTime,o=ac.createOscillator(),g=ac.createGain(),p=ac.createStereoPanner(),s=ac.createBufferSource(),f=ac.createBiquadFilter(),g2=ac.createGain();p.pan.value=pan;p.connect(out);o.frequency.setValueAtTime(130+Math.random()*50,T);o.frequency.exponentialRampToValueAtTime(48,T+.2);g.gain.setValueAtTime(.4*k,T);g.gain.exponentialRampToValueAtTime(.001,T+.3);o.connect(g);g.connect(p);o.start();o.stop(T+.32);s.buffer=wake.nb;f.type='bandpass';f.frequency.value=1500+Math.random()*900;g2.gain.setValueAtTime(.5*k,T);g2.gain.exponentialRampToValueAtTime(.001,T+.16);s.connect(f);f.connect(g2);g2.connect(p);s.start(T,Math.random()*2);s.stop(T+.2)};
const mb=document.getElementById('m');mb.onclick=()=>{wake();mute=!mute;out.gain.value=mute?0:.8;mb.textContent=mute?'Sound off':'Sound on'};

// ---- hand
const P={x:-.5,y:.35,tx:-.5,ty:.35,down:false,tap:false,n:[.8,-.6],v:0,lift:1,played:false};let T=0,grow=1.4,seed=3,tot=.1,crust=1,start=1,last=performance.now(),skim=0,emb=[],lastTh=0;
const plane=e=>{const s=[(e.clientX/innerWidth*2-1)*asp*zoom,(1-e.clientY/innerHeight*2)*zoom],ro=[0,1.93,-1.86],f=[0,-2.03,1.88],l=Math.hypot(...f);f[1]/=l;f[2]/=l;const u=[0,f[2],-f[1]],d=[s[0],f[1]*2.45+u[1]*s[1],f[2]*2.45+u[2]*s[1]],k=(.03-ro[1])/d[1];let x=d[0]*k,z=ro[2]+d[2]*k;const r=Math.hypot(x,z);if(r>1){x/=r;z/=r}return[x,z]};
const go=e=>{const q=plane(e);if(P.down&&P.path){P.path.push(q);if(P.path.length>60)P.path.shift()}P.tx=q[0];P.ty=q[1]};
c.addEventListener('pointerdown',e=>{wake();try{c.setPointerCapture(e.pointerId)}catch{}if(!P.played){P.played=true;hint.style.opacity=0}const q=plane(e);P.x=P.tx=q[0];P.y=P.ty=q[1];P.down=true;P.path=[]});
c.addEventListener('pointermove',go);for(const k of['pointerup','pointercancel'])addEventListener(k,()=>P.down=false);
const VATS=[
 {n:'Bronze',pay:100,ca:[1,.17,.015],cb:[1.1,.5,.07],cc:[1,.85,.5],lc:[1,.42,.12]},
 {n:'Copper',pay:160,ca:[.95,.07,.05],cb:[1.15,.27,.14],cc:[1,.66,.5],lc:[1,.30,.16]},
 {n:'Zinc',pay:240,ca:[.02,.22,.34],cb:[.10,.78,.62],cc:[.75,1,.85],lc:[.20,.80,.62]},
 {n:'Silver',pay:340,ca:[.24,.20,.34],cb:[.62,.70,.92],cc:[1,1,1],lc:[.58,.66,.88]},
 {n:'Gold',pay:500,ca:[1,.26,.01],cb:[1.2,.70,.09],cc:[1,.93,.55],lc:[1,.56,.14]}];
const UPS=[['wide','Wide blade','Half again as wide',40],['arm','Strong arm','The blade keeps up with you',70],['flux','Flux','Crust melts back from its edges',110],['blow','Blowholes','Gas bursts the crust open',180],['two','Second skimmer','Circles the rim by itself',280],['huge','Bridge blade','Twice as wide again',420]];
const own=new Set();let vat=0,cash=0,paid=0,done=false,pour=0,blowT=2,ang=0,secs=0;const VAT=()=>VATS[Math.min(vat,VATS.length-1)];
const cur={ca:[...VATS[0].ca],cb:[...VATS[0].cb],cc:[...VATS[0].cc],lc:[...VATS[0].lc]};
const W=()=>.205*(own.has('wide')?1.45:1)*(own.has('huge')?1.75:1),B2={x:.8,y:0,n:[0,1],w:.13};
const shop=document.getElementById('shop'),$c=document.getElementById('cash');
shop.innerHTML=UPS.map(u=>`<button id="u-${u[0]}"><b>${u[1]}</b><span>${u[2]}</span><i>${u[3]}</i></button>`).join('');
for(const u of UPS)document.getElementById('u-'+u[0]).onclick=()=>{if(own.has(u[0])||cash<u[3])return;wake();cash-=u[3];own.add(u[0]);bell([0,2,4]);ui()};
const ui=()=>{$c.textContent=Math.floor(cash);let shown=0;for(const u of UPS){const e=document.getElementById('u-'+u[0]),o=own.has(u[0]);e.hidden=o||shown>=3;if(!o)shown++;e.disabled=cash<u[3]}};
const bell=(ks,long=1)=>{if(!ac)return;ks.forEach((k,i)=>{const f=196*2**([0,2,4,7,9][k%5]/12+Math.floor(k/5));for(const[m,a,l]of[[1,1,2.4],[2,.5,1.7],[2.4,.35,1.3],[3,.25,1],[4.5,.12,.6]]){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.09;o.frequency.value=f*m;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.10*a,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+l*long);o.connect(g);g.connect(out);o.start(t);o.stop(t+l*long+.05)}})};
const boom=(x,y,z)=>{use(SIM,Bt,{s:A,B:[x,y,0,0],n:[0,1],w:0,dt:0,down:0,grow:0,seed,flux:0,K:[x,y,z]});[A,Bt]=[Bt,A];for(let i=0;i<34;i++){const a=Math.random()*6.28,q=.3+Math.random()*.9;emb.push({x,y:.06,z:y,vx:Math.cos(a)*q*.6,vy:.6+Math.random()*1.3,vz:Math.sin(a)*q*.6,t:0,l:.5+Math.random()})}thud(1,x*.7);if(ac){roar.gain.cancelScheduledValues(ac.currentTime);roar.gain.setValueAtTime(.9,ac.currentTime)}};
function step(dt){T+=dt;let down=P.down||(P.path&&P.path.length>0);
 if(!P.played){ // until someone touches it, it skims by itself in long strokes
  const k=T%3.4,i=Math.floor(T/3.4),a=i*2.4+.5,q=Math.min(1,k/2.3),e=q*q*(3-2*q);down=T>2.2&&k<2.35;const off=((i*.37)%1-.5)*1.0;const X=-.80+1.62*e,Y=off+Math.sin(e*3.1)*.22;P.tx=Math.cos(a)*X-Math.sin(a)*Y;P.ty=Math.sin(a)*X+Math.cos(a)*Y;if(k<.02||T<2.2){P.x=P.tx;P.y=P.ty}}
 let gx=P.tx,gy=P.ty;if(P.path&&P.path.length){[gx,gy]=P.path[0];if(Math.hypot(gx-P.x,gy-P.y)<.05)P.path.shift()}
 const dx=gx-P.x,dy=gy-P.y,D=Math.hypot(dx,dy),mv=Math.min(D,down?Math.min(D*(own.has('arm')?30:14)*dt,(own.has('arm')?7:3.4)*dt):D*30*dt);
 let ox=P.x,oy=P.y;if(D>1e-5){P.x+=dx/D*mv;P.y+=dy/D*mv;if(mv>.0012){const k=Math.min(1,mv*16),nx=P.n[0]+(dx/D-P.n[0])*k,ny=P.n[1]+(dy/D-P.n[1])*k,l=Math.hypot(nx,ny)||1;P.n=[nx/l,ny/l]}}
 P.v+=(mv/dt-P.v)*Math.min(1,dt*18);P.lift+=((down?0:1)-P.lift)*Math.min(1,dt*(down?26:9));
 const n=Math.max(1,Math.ceil(mv/.016));for(let i=1;i<=n;i++){const x=ox+(P.x-ox)*i/n,y=oy+(P.y-oy)*i/n,al=Math.max(0,((P.x-ox)*P.n[0]+(P.y-oy)*P.n[1])/n);use(SIM,Bt,{s:A,B:[x,y,al,0],n:P.n,w:W(),dt:dt/n,down:down&&P.lift<.6?1:0,grow,seed,flux:own.has('flux')?.75:0,K:[0,0,0]});[A,Bt]=[Bt,A]}
 extras(dt);
 if(grow>0)grow=Math.max(0,grow-dt*.8);
 if(down&&P.v>.25&&Math.random()<P.v*.5)for(let i=0;i<2;i++)emb.push({x:P.x+(Math.random()-.5)*.35,y:.05,z:P.y+(Math.random()-.5)*.3,vx:P.n[0]*P.v*.25+(Math.random()-.5)*.4,vy:.5+Math.random()*.9,vz:P.n[1]*P.v*.25+(Math.random()-.5)*.4,t:0,l:.6+Math.random()});
 if(Math.random()<dt*9*tot)emb.push({x:(Math.random()-.5)*1.5,y:.03,z:(Math.random()-.5)*1.5,vx:0,vy:.25+Math.random()*.3,vz:0,t:0,l:1.5+Math.random()*2});
 for(const e of emb){e.t+=dt;e.vy-=e.l<1.6?dt*1.1:0;e.vx+=(Math.random()-.5)*dt*2;e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt}emb=emb.filter(e=>e.t<e.l&&e.y>-.1).slice(-390);
 if(ac){const k=down?Math.min(1,P.v/1.6):0;scr.gain.setTargetAtTime(k*(.10+.55*Math.min(1,crust*1.5)),ac.currentTime,.03);scf.frequency.setTargetAtTime(420+P.v*760,ac.currentTime,.04);roar.gain.setTargetAtTime(.12+.35*tot,ac.currentTime,.2);
  if(down&&Math.hypot(P.x,P.y)>.80&&P.x*P.n[0]+P.y*P.n[1]>.4&&P.v>.3&&T-lastTh>.07+Math.random()*.08){lastTh=T;thud(.4+Math.random()*.6,P.x*.7)}}}
document.getElementById('v').onclick=()=>{if(done||grow>0)return;wake();vat=(vat+1)%VATS.length;document.getElementById('v').textContent=VAT().n;bell([vat,vat+2,vat+4])};
function extras(dt){secs+=P.played&&!done?dt:0;for(const k in cur)for(let i=0;i<3;i++)cur[k][i]+=(VAT()[k][i]-cur[k][i])*Math.min(1,dt*2.2);
 if(pour<=0&&own.has('two')){ang+=dt*1.0;const q=.80-.38*(.5+.5*Math.sin(ang*.21)),x=Math.cos(ang)*q,y=Math.sin(ang)*q,dx=x-B2.x,dy=y-B2.y,l=Math.hypot(dx,dy)||1;B2.n=[dx/l,dy/l];B2.x=x;B2.y=y;use(SIM,Bt,{s:A,B:[x,y,Math.min(l,.05),0],n:B2.n,w:B2.w,dt:0,down:1,grow:0,seed,flux:0,K:[0,0,0]});[A,Bt]=[Bt,A]}
 if(pour<=0&&own.has('blow')&&(blowT-=dt)<0){blowT=2.6;const a=Math.random()*6.28,q=Math.sqrt(Math.random())*.75;boom(Math.cos(a)*q,Math.sin(a)*q,.15+Math.random()*.08)}
 if(pour>0){pour-=dt;if(pour<=0&&!done){vat++;grow=2;start=T;seed+=7.7;paid=0;document.getElementById('v').textContent=VAT().n}}}
function progress(pc){if(pour>0||grow>0||!P.played)return;if(pc>paid){cash+=(pc-paid)/100*VAT().pay*2.5;paid=pc;ui()}
 if(pc>=82&&T-start>3){cash+=(100-paid)/100*VAT().pay*2.5;paid=100;ui();for(let i=0;i<3;i++)boom(0,0,1.3);if(vat===VATS.length-1){done=true;pour=1e9;bell([0,2,4,5,7,9,10,12],2.2);hint.textContent=`Poured in ${Math.floor(secs/60)}:${String(Math.floor(secs%60)).padStart(2,'0')}`;hint.style.opacity=1;shop.style.display='none'}else{pour=2.2;bell([vat,vat+2,vat+4,vat+5],1.5)}}}
let fr=0;const px=new Float32Array(32*32*4);
function draw(){use(SURF,S,{s:A,t:T,seed});gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,S.t);gl.generateMipmap(gl.TEXTURE_2D);
 if(fr++%12===0){gl.bindFramebuffer(gl.FRAMEBUFFER,rf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,S.t,5);gl.readPixels(0,0,32,32,gl.RGBA,gl.FLOAT,px);let b=0,g=0,k=0;for(let y=0;y<32;y++)for(let x=0;x<32;x++){const X=(x+.5)/32*2.2-1.1,Y=(y+.5)/32*2.2-1.1;if(X*X+Y*Y<.92){const i=(y*32+x)*4;b+=px[i+1];g+=px[i+3];k++}}tot+=(g/k-tot)*.4;crust=1-b/k;const pc=Math.max(0,Math.min(100,Math.round((b/k-.16)/.78*100)));document.getElementById('pc').textContent=pc+'%';progress(pc)}
 use(VIEW,R.m,{S,D:A,t:T,asp,tot,w:W(),lift:P.lift,dip:Math.min(1,P.v),B:[P.x,P.y],n:P.n,zoom:[zoom,0],two:own.has('two')&&pour<=0?1:0,B2:[B2.x,B2.y],n2:B2.n,w2:B2.w,...cur});
 if(emb.length){const f=[0,-2.03,1.88],l=Math.hypot(...f);f[1]/=l;f[2]/=l;const a=new Float32Array(emb.length*4);emb.forEach((e,i)=>{const q=[e.x,e.y-1.93,e.z+1.86],z=q[1]*f[1]+q[2]*f[2],u=q[1]*f[2]-q[2]*f[1];a.set([q[0]/z*2.45/asp/zoom,u/z*2.45/zoom,Math.max(0,1-e.t/e.l),(1.5+2.5*(1-e.t/e.l))*c.height/900*1.6],i*4)});gl.bindFramebuffer(gl.FRAMEBUFFER,R.m.f);gl.viewport(0,0,R.m.w,R.m.h);gl.useProgram(EM);gl.uniform3f(gl.getUniformLocation(EM,'lc'),...VAT().lc);gl.bindVertexArray(ev);gl.bindBuffer(gl.ARRAY_BUFFER,eb);gl.bufferSubData(gl.ARRAY_BUFFER,0,a);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.drawArrays(gl.POINTS,0,emb.length);gl.disable(gl.BLEND)}
 use(BLUR,R.a,{s:R.m,d:[1/R.a.w,0],cut:.75});use(BLUR,R.b,{s:R.a,d:[0,1/R.a.h],cut:0});use(BLUR,R.c,{s:R.b,d:[1/R.c.w,0],cut:0});use(BLUR,R.d,{s:R.c,d:[0,1/R.c.h],cut:0});
 use(GRADE,null,{s:R.m,b:R.b,b2:R.d,t:T})}
ui();window.toy={step,P,draw,get fps(){return fps}};let fps=60;
const loop=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;if(dt>0){fps+=(1/dt-fps)*.05;step(dt);draw()}requestAnimationFrame(loop)};requestAnimationFrame(loop);
}
