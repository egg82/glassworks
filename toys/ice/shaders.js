window.IceShaders = (() => {
  const head = `#version 300 es
precision highp float;precision highp int;
uniform vec4 uView;   // centre x,y, half extents in world units
uniform vec2 uWorld;  // W,H
uniform float uT,uGrow,uAurora;
`;
  const noise = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
`;
  const aurora = `
// green light lying on moving water: hanging ribbons, broken sideways by ripples
vec3 auroraAt(vec2 p){
  float rip=(vn(vec2(p.x*.06,p.y*.62-uT*.4))-.5)*8.+(vn(vec2(p.x*.16+4.,p.y*1.7+uT*.6))-.5)*3.2;
  vec3 c=vec3(0);
  for(int i=0;i<4;i++){
    float k=float(i),x0=uWorld.x*(.76-.21*k)+sin(uT*.05+k*2.)*5.;
    float path=x0+13.*sin(p.y*.062+k*1.9+uT*.07)+5.*sin(p.y*.15+k+uT*.1);
    float d=p.x+rip-path,w=1.1+1.9*vn(vec2(k*9.,p.y*.07+uT*.06));
    float side=d>0.?exp(-d/(w*2.4)):exp(-d*d/(w*w*.5));
    float len=smoothstep(.22,.7,vn(vec2(k*5.+2.,p.y*.045-uT*.03)));
    float bars=.3+.95*vn(vec2(p.x*.09,p.y*1.3-uT*.6));
    c+=side*len*bars*mix(vec3(.05,.95,.42),vec3(.06,.62,.62),clamp(d*.09+.2*k,0.,1.))*(i==0?1.:.75);
  }
  return c*uAurora;
}`;
  const full = head + `out vec2 vP,vUv;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=q;vP=uView.xy+(q*2.-1.)*uView.zw*vec2(1,-1);gl_Position=vec4(q*2.-1.,0,1);}`;
  const proj = `vec4 proj(vec2 p){return vec4((p-uView.xy)/uView.zw*vec2(1,-1),0,1);}`;

  const water = head + noise + aurora + `in vec2 vP,vUv;out vec4 o;uniform sampler2D uLight;
void main(){vec2 p=vP;
  float n=fbm(vec2(p.x*.05,p.y*.22)-vec2(uT*.06,uT*.02)),m=vn(vec2(p.x*.35-uT*.5,p.y*1.6));
  vec3 c=mix(vec3(.0025,.006,.011),vec3(.008,.024,.036),n*n*1.6);
  c+=vec3(.01,.028,.036)*smoothstep(.55,1.,m)*n*.5;
  c+=auroraAt(p)*.85;
  vec3 L=texture(uLight,vUv+vec2((m-.5)*.012,0)).rgb;
  c+=L*(.05+.22*smoothstep(.5,.9,m));
  o=vec4(c,1);}`;

  // tops of the sheet and of floes
  const iceV = head + proj + `layout(location=0) in vec2 aP;layout(location=1) in float aRim;
uniform vec4 uPose;uniform vec4 uRot;uniform vec2 uShift; // pose: x,y,ox,oy
out vec2 vP,vQ;out float vRim;
void main(){vec2 d=aP-uPose.zw;d=vec2(d.x*uRot.x-d.y*uRot.y,d.x*uRot.y+d.y*uRot.x)*uRot.z;vec2 p=uPose.xy+d+uShift;vP=p;vQ=aP;vRim=aRim;gl_Position=proj(p);}`;
  const iceF = head + noise + aurora + `in vec2 vP,vQ;in float vRim;out vec4 o;
uniform sampler2D uBake,uTint,uLight,uBoat;uniform vec4 uBoatAt;uniform vec3 uFloe; // floe 0/1, age, fade
uniform vec4 uLamp;
void main(){vec2 q=vQ,uv=(vP-uView.xy)/uView.zw*vec2(.5,-.5)+.5;
  vec4 bake=texture(uBake,q/uWorld);
  vec3 L=texture(uLight,uv).rgb;
  float cloud=fbm(q*.055+3.),grit=vn(q*3.7)*.6+vn(q*9.)*.4,brush=fbm(vec2(dot(q,vec2(.83,-.55))*.11,dot(q,vec2(.55,.83))*.36)+9.);
  float facet=fbm(q*.16+20.);
  float rim=smoothstep(0.,1.,vRim),frost=clamp(rim*.5+uFloe.x*.42,0.,1.);
  // deep glass
  vec3 c=mix(vec3(.005,.016,.036),vec3(.016,.054,.096),smoothstep(.25,.75,cloud));
  c+=vec3(.010,.028,.040)*smoothstep(.42,.8,brush)*cloud*1.6;
  float a=mix(.93,.86,rim);
  // things held in the ice
  if(uFloe.x<.5&&uBoatAt.w>0.){vec2 b=q-uBoatAt.xy;float s=sin(uBoatAt.z),k=cos(uBoatAt.z);b=vec2(b.x*k+b.y*s,-b.x*s+b.y*k)/vec2(17.,8.5)*.5+.5;
    if(all(greaterThan(b,vec2(0)))&&all(lessThan(b,vec2(1)))){vec4 t=texture(uBoat,b);c=mix(c*(1.-.6*t.a),t.rgb*t.rgb*vec3(.86,.92,.95)*1.0+c*.22,step(.5,t.a)*.95);}}
  // pale, worked surface near open edges and on floes
  vec3 pale=mix(vec3(.085,.165,.225),vec3(.30,.42,.50),smoothstep(.32,.72,facet*.55+brush*.5));
  c=mix(c,pale,frost*(.55+.5*grit));
  c+=vec3(.30,.40,.46)*smoothstep(.66,.9,grit*.7+cloud*.45)*(.05+.30*frost);
  float lit=.55+dot(L,vec3(.6));
  c+=pow(bake.rgb,vec3(1.45))*vec3(.55,.82,.98)*(.60+.5*frost)*min(lit,2.2);
  // strain colours
  vec4 t=texture(uTint,q/uWorld);
  float lampD=length(vP-uLamp.xy),lamp=exp(-lampD*lampD/420.)*uLamp.z;
  float patchy=.35+1.5*smoothstep(.45,.8,vn(q*.045+31.)),relax=uFloe.x>.5?exp(-uFloe.y*2.2)*.8:1.;
  c+=t.rgb*(.55+.45*brush)*(patchy*.085+.27*lamp)*relax*(1.+.25*grit);
  c+=vec3(.02,.045,.065)*lamp*(.35+cloud);
  c+=L*(vec3(.09,.10,.11)+pale*.75+bake.rgb*.35);
  c+=auroraAt(vP+vec2(0,3))*(.02+.30*frost)*(.5+facet);
  if(uFloe.x<.5&&uGrow<1.){float g=fbm(q*.12+50.)*.55+.45*distance(q/uWorld,vec2(.55,.5))*-1.4+.55;float e=uGrow*1.5-.25-(1.-g)*.8;c+=vec3(.35,.5,.58)*exp(-abs(e)*16.);a*=smoothstep(0.,.05,e);c*=smoothstep(0.,.05,e);}
  a*=uFloe.z;o=vec4(c*uFloe.z,a);}`;
  const flatF = head + `in vec2 vP,vQ;in float vRim;out vec4 o;uniform vec4 uFlat;void main(){o=uFlat;}`;

  // side walls, hanging straight down the screen
  const wallV = head + proj + `layout(location=0) in vec2 aP;layout(location=1) in vec3 aW; // depth 0..1, facet shade, seed
uniform vec4 uPose,uRot;uniform vec2 uShift;uniform float uThick;out vec3 vW;out vec2 vP;
void main(){vec2 d=aP-uPose.zw;d=vec2(d.x*uRot.x-d.y*uRot.y,d.x*uRot.y+d.y*uRot.x)*uRot.z;vec2 p=uPose.xy+d+uShift+vec2(0,aW.x*uThick);vP=p;vW=aW;gl_Position=proj(p);}`;
  const wallF = head + noise + `in vec3 vW;in vec2 vP;out vec4 o;uniform sampler2D uLight;uniform float uFade;
void main(){float d=vW.x;vec2 uv=(vP-uView.xy)/uView.zw*vec2(.5,-.5)+.5;
  float st=vn(vec2(vP.x*1.6+vW.z*9.,vP.y*.35));
  vec3 c=mix(vec3(.24,.48,.57),vec3(.06,.17,.23),smoothstep(.0,.85,d+st*.25));
  c*=.42+.75*vW.y;c+=vec3(.35,.5,.55)*exp(-d*9.)*.25;
  c=mix(c,vec3(.01,.03,.045),smoothstep(.82,1.,d)*.7);
  c+=texture(uLight,uv).rgb*vec3(.35,.45,.5)*(1.-d*.6);
  o=vec4(c*uFade,uFade);}`;

  // cracks: capsules, brightest at birth
  const crackV = head + proj + `layout(location=0) in vec4 aS;layout(location=1) in vec4 aM; // width, born, taper-to width, kind
uniform float uNow,uHalo;uniform vec2 uShift;out vec2 vL;flat out float vLen;flat out vec4 vM;out float vAge;
void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vec2 a=aS.xy,b=aS.zw,d=b-a;float l=max(length(d),1e-4);d/=l;vec2 n=vec2(-d.y,d.x);
  float r=uHalo>0.?uHalo*(.35+aM.x):aM.x*.75+.4;
  vec2 p=mix(a-d*r,b+d*r,c.x)+n*r*(c.y*2.-1.);vL=vec2(mix(-r,l+r,c.x),r*(c.y*2.-1.));vLen=l;vM=aM;vAge=uNow-aM.y;gl_Position=vAge<0.?vec4(2,2,2,1):proj(p+uShift);}`;
  const crackF = head + `in vec2 vL;flat in float vLen;flat in vec4 vM;in float vAge;out vec4 o;uniform float uHalo;
void main(){float u=clamp(vL.x/vLen,0.,1.),w=mix(vM.x,vM.z,u);float d=length(vec2(vL.x-u*vLen,vL.y));
  float heat=exp(-vAge*1.25),flash=exp(-vAge*9.);
  if(uHalo>0.){float r=uHalo*(.35+vM.x);float g=pow(max(0.,1.-d/r),2.2);o=vec4(vec3(.34,.72,1.)*g*heat*(.25+w)*.42,0);return;}
  float hw=w*(.48*heat+.13)+.035,aa=max(fwidth(d),.02);
  float core=smoothstep(hw+aa,hw-aa,d),soft=exp(-max(d-hw,0.)*3.2);
  vec3 hot=vec3(1.5,1.9,2.1)*(.35+heat*1.0+flash),cool=vec3(.30,.47,.56)*(.35+.65*min(1.,w*1.8));
  cool*=vM.w>.5?.45:1.;vec3 c=mix(cool,hot,clamp(heat*1.4,0.,1.))*core+vec3(.10,.42,.62)*soft*heat*.9;
  o=vec4(c,0);}`;
  // the crack's plane, seen going down into the ice
  const planeV = head + proj + `layout(location=0) in vec4 aS;layout(location=1) in vec4 aM;uniform float uNow;uniform vec2 uShift;out vec2 vK;out float vA;out vec2 vP;
void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vec2 p=mix(aS.xy,aS.zw,c.x);float g=clamp((uNow-aM.y)*5.,0.,1.);vec2 d=aS.zw-aS.xy;float f=.7;
  p+=vec2(.45*f,1.)*(1.2+3.4*mix(aM.x,aM.z,c.x))*c.y*g;vK=c;vA=aM.w>.5?0.:min(1.,.35+aM.x)*(uNow<aM.y?0.:1.);vP=p;gl_Position=proj(p+uShift);}`;
  const planeF = head + noise + `in vec2 vK,vP;in float vA;out vec4 o;void main(){float a=(1.-vK.y);a*=a*vA*(.24+.3*vn(vP*vec2(2.2,.7)));o=vec4(vec3(.36,.56,.66)*a,a*.6);}`;

  const lineV = head + proj + `layout(location=0) in vec4 aS;layout(location=1) in vec4 aM;uniform vec4 uPose,uRot;uniform vec2 uShift;out vec2 vL;flat out float vLen;flat out float vB;
vec2 mv(vec2 a){vec2 d=a-uPose.zw;return uPose.xy+vec2(d.x*uRot.x-d.y*uRot.y,d.x*uRot.y+d.y*uRot.x)*uRot.z+uShift;}
void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vec2 a=mv(aS.xy),b=mv(aS.zw),d=b-a;float l=max(length(d),1e-4);d/=l;vec2 n=vec2(-d.y,d.x);float r=.5;
  vec2 p=mix(a-d*r,b+d*r,c.x)+n*r*(c.y*2.-1.);vL=vec2(mix(-r,l+r,c.x),r*(c.y*2.-1.));vLen=l;vB=aM.x;gl_Position=proj(p);}`;
  const lineF = head + `in vec2 vL;flat in float vLen;flat in float vB;out vec4 o;uniform float uFade;
void main(){float u=clamp(vL.x,0.,vLen);float d=length(vec2(vL.x-u,vL.y)),aa=max(fwidth(d),.02);float k=smoothstep(.10+aa,.10-aa,d)+exp(-d*7.)*.28;o=vec4(vec3(.50,.72,.80)*k*vB*uFade,0);}`;

  // points: 0 shard, 1 glow, 2 ring, 3 sleeping light, 4 streak on water
  const dotV = head + proj + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;layout(location=2) in vec2 aK;uniform float uPx;out vec4 vC;out vec2 vK;out vec2 vQ;
void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;vC=aC;vK=aK;vQ=c;float s=sin(aP.w),k=cos(aP.w);vec2 d=aK.x>3.5?c*vec2(aP.z*.42,aP.z*2.4):vec2(c.x*k-c.y*s,c.x*s+c.y*k)*aP.z;gl_Position=proj(aP.xy+d);}`;
  const dotF = head + noise + `in vec4 vC;in vec2 vK,vQ;out vec4 o;
void main(){float d=length(vQ);float k=vK.x;
  if(k<.5){float s=max(abs(vQ.x)*1.15+vQ.y*.55,-vQ.y*1.2+abs(vQ.x)*.3);float a=smoothstep(.8,.7,s);vec3 c=vC.rgb*(.65+.6*step(0.,vQ.x+vQ.y*.4));o=vec4(c*a*vC.a,a*vC.a);return;}
  if(k<1.5){float g=max(0.,1.-d);o=vec4(vC.rgb*vC.a*(g*g*g*.55+pow(g,14.)*2.2),0);return;}
  if(k<2.5){float r=exp(-pow((d-.86)*vK.y,2.))*smoothstep(1.,.93,d);o=vec4(vC.rgb*vC.a*r,0);return;}
  if(k<3.5){float g=max(0.,1.-d);float ring=0.;o=vec4(vC.rgb*vC.a*(g*g*.22+g*g*g*g*.55+ring+smoothstep(.12,.02,d)*1.8),0);return;}
  float w=.6+.6*sin(vQ.y*26.+uT*3.+vK.y);float g=exp(-vQ.x*vQ.x*7.)*pow(max(0.,1.-abs(vQ.y)),1.6);o=vec4(vC.rgb*vC.a*g*max(.1,w),0);}`;

  const boatV = head + proj + `uniform vec4 uBoatAt;out vec2 vB;void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vB=c;vec2 d=(c-.5)*vec2(17.,8.5);float s=sin(uBoatAt.z),k=cos(uBoatAt.z);gl_Position=proj(uBoatAt.xy+vec2(d.x*k-d.y*s,d.x*s+d.y*k));}`;
  const boatF = head + `in vec2 vB;out vec4 o;uniform sampler2D uBoat;uniform sampler2D uLight;uniform vec2 uRes;void main(){vec4 t=texture(uBoat,vB);vec3 L=texture(uLight,gl_FragCoord.xy/uRes).rgb;o=vec4(t.rgb*t.a*(vec3(.75,.85,.95)+L*1.5),t.a);}`;

  const down = head + `in vec2 vUv;in vec2 vP;out vec4 o;uniform sampler2D uTex;uniform vec2 uStep;uniform float uCut;
void main(){vec3 c=texture(uTex,vUv+uStep*vec2(-.5,-.5)).rgb+texture(uTex,vUv+uStep*vec2(.5,-.5)).rgb+texture(uTex,vUv+uStep*vec2(-.5,.5)).rgb+texture(uTex,vUv+uStep*vec2(.5,.5)).rgb;c*=.25;
  if(uCut>0.){float m=max(c.r,max(c.g,c.b));c*=max(0.,m-uCut)/max(m,1e-4);c=min(c,vec3(6));}o=vec4(c,1);}`;
  const up = head + `in vec2 vUv;in vec2 vP;out vec4 o;uniform sampler2D uTex;uniform vec2 uStep;
void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture(uTex,vUv+uStep*vec2(x,y)).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.,1);}`;
  const post = head + noise + `in vec2 vUv;in vec2 vP;out vec4 o;uniform sampler2D uTex,uBloom;
void main(){vec3 c=texture(uTex,vUv).rgb+texture(uBloom,vUv).rgb*.55;vec2 q=vUv-.5;c*=1.-dot(q,q)*.62;
  c*=1.25;c=c*(1.+c*.18)/(1.+c*.62);c=pow(max(c,0.),vec3(1./2.05));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.12);
  c+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)*.014;o=vec4(c,1);}`;
  return { full, water, iceV, iceF, flatF, wallV, wallF, crackV, crackF, planeV, planeF, lineV, lineF, dotV, dotF, boatV, boatF, down, up, post };
})();
