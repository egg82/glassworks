// WebGL2. The room is painted once into two textures: what cold daylight shows and what the furnace shows. The rose window
// is its own texture, redrawn while its pieces are being set. Each frame puts those together, then every vessel is shaded per pixel as a
// spun profile with real wall thickness: it bends the picture behind it, absorbs by path length, and mirrors one window.
// Shards are cut from the same profiles and keep their curve. Settled shards go into the heap once, as colour + slope.
window.makeDraw = canvas => {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null; gl.getExtension('OES_texture_float_linear');
  const { PROFILES, NAMES } = window.Cullet, ROW = Object.fromEntries(NAMES.map((n, i) => [n, i])), ROWS = NAMES.length;
  const LIB = `
    float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    const vec3 COLD=vec3(.62,.76,1.),WARM=vec3(1.,.42,.12);
    vec3 hue(float h){return h<.5?vec3(.78,.035,.06):h<1.5?vec3(.93,.45,.04):h<2.5?vec3(.06,.58,.24):vec3(.06,.17,.80);}
  `;
  const prog = (vs, fs, attrs = []) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;\n' + LIB + s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h) + s.slice(0, 200)); gl.attachShader(p, h);
    }
    attrs.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const FULL = 'out vec2 v;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=q;gl_Position=vec4(q*2.-1.,0,1);}';

  // ---- the room, y down in world px
  const room = prog(FULL, `in vec2 v;uniform vec2 W;uniform vec3 R;layout(location=0)out vec4 A;layout(location=1)out vec4 B;
    float wallH(vec2 p,out vec2 id,out float mort){vec2 b=vec2(p.x/52.,p.y/19.);b.x+=mod(floor(b.y),2.)*.5;id=floor(b);vec2 f=abs(fract(b)-.5)*vec2(52.,19.);
      vec2 e=vec2(26.,9.5)-f;float j=ns(p*.11)*2.2+ns(p*.33)*1.2;mort=smoothstep(1.2,3.4,min(e.x,e.y)-j*.55);
      return mort*(2.4+1.6*h1(id))+fbm(p*.10+id*7.)*2.6*(.4+mort*.6);}
    void main(){
      vec2 p=vec2(v.x,1.-v.y)*W;float fy=W.y*.80;vec3 cold,warm;float al;
      if(p.y<fy){
        vec2 id;float m,mx;vec2 z;float h=wallH(p,id,m),hx=wallH(p+vec2(1,0),z,mx),hy=wallH(p+vec2(0,1),z,mx);
        vec3 N=normalize(vec3(h-hx,h-hy,1.7));float g=fbm(p*.012+4.),dirt=smoothstep(.25,.75,fbm(p*vec2(.02,.006)+9.));
        vec3 base=mix(vec3(.15,.125,.11),mix(vec3(.23,.115,.08),vec3(.15,.10,.09),h1(id+3.)),m)*(.45+.9*h1(id))*(.45+.8*g)*mix(1.,.45,dirt);
        // stone pilasters and a pale arch round the window
        float px=min(abs(p.x-W.x*.115),abs(p.x-W.x*.885)),pw=W.x*.032;
        if(px<pw){float by=p.y/64.;float jy=min(fract(by),1.-fract(by))*64.;float e=min(pw-px,jy);float k=smoothstep(.5,3.5,e-ns(p*.2)*1.5);base=vec3(.20,.18,.165)*(.5+.6*fbm(p*.05+floor(by)*5.))*mix(.3,1.,k)*(.7+.5*h1(vec2(floor(by),2.)));float sx=(p.x<W.x*.5?p.x-W.x*.115:p.x-W.x*.885)/pw;N=normalize(vec3(sx*.55+(ns(p*.25)-.5)*.5,(ns(p*.25+7.)-.5)*.5,1.));}
        else base*=mix(1.,.55,smoothstep(26.,0.,px-pw));
        vec2 q=p-R.xy;float d=length(q);
        base*=mix(.35,1.,smoothstep(R.z*1.10,R.z*1.34,d));
        // a skylight high on the left, its light sliding down the wall
        float sl=(p.x-W.x*.05)-(p.y)*.75;float shaft=smoothstep(-90.,60.,sl)*smoothstep(420.,200.,sl)*exp(-p.y/W.y*1.1);
        vec3 L=normalize(vec3(-.55,-.7,.55));float nl=max(dot(N,L),0.);
        cold=base*COLD*(nl*(.75+3.2*shaft)+.12);
        vec3 L2=normalize(vec3((W.x*.5-p.x)/W.x*1.2,.9,.42));float near=exp(-(fy-p.y)/(W.y*.21));
        warm=base*vec3(1.,.55,.26)*(max(dot(N,L2),0.)*near*4.6+near*.30);
        float ao=1.-.6*exp(-(fy-p.y)/16.);cold*=ao;warm*=ao;al=0.;
        // iron beam under the roof
        float bt=W.y*.045;
        if(p.y<bt+16.){float y=p.y,fl=smoothstep(bt-7.,bt-6.,y)*step(y,bt+6.);vec3 ir=vec3(.085,.078,.078)*(.5+.9*fbm(p*vec2(.03,.12)));float s=.35+.25*fl;
          vec2 rv=vec2(mod(p.x,74.)-37.,y-bt*.45);float rr=length(rv);if(rr<6.){s=.5+.6*dot(normalize(vec3(rv,3.)),L);}else if(rr<9.)s*=.5;
          if(y<=bt+6.){cold=ir*COLD*(s+.25*smoothstep(bt-6.,bt-4.,y)*smoothstep(bt-1.,bt-4.,y))*1.3;warm=ir*vec3(1.,.5,.22)*(fl*.5+.12)*1.4*smoothstep(bt-12.,bt+6.,y);}else{cold*=.35+.65*smoothstep(bt+6.,bt+16.,y);}}
      }else{
        // flagstones, in perspective
        float z=(p.y-fy)/(W.y-fy),dz=1./(.28+z);vec2 g=vec2((p.x-W.x*.5)/W.y*dz*3.1,dz*2.2);g.x+=mod(floor(g.y*1.6),2.)*.4;g.y*=1.6;vec2 id=floor(g),f=abs(fract(g)-.5);
        float jn=smoothstep(.5,.485,f.x+ns(g*9.)*.012)*smoothstep(.5,.47,f.y+ns(g*9.+3.)*.02);
        vec3 base=vec3(.17,.15,.14)*(.55+.6*h1(id))*(.55+.8*fbm(g*4.))*mix(.22,1.,jn);al=dot(base,vec3(.4))*5.;
        float sh=ns(g*22.)*.3;cold=base*COLD*(.30+sh+.5*exp(-pow((p.x/W.x-.5)*3.,2.))*z);
        warm=base*vec3(1.,.5,.2)*(.8+sh)*exp(-pow(abs(p.x/W.x-.5)*2.4,2.))*.6;
        // two grates with fire under them
        for(int i=0;i<2;i++){float c=i==0?-1.:1.;vec2 k=vec2((p.x-W.x*.5)/W.y*dz-c*.70,(z-.40)/.26);k.x/=.34;float in_=step(abs(k.x),1.)*step(abs(k.y),1.);
          float bar=abs(fract(k.x*6.)-.5)*2.,fr=max(abs(k.x),abs(k.y));
          if(in_>.5){float hot=smoothstep(.42,.28,bar)*step(fr,.90);vec3 ir=vec3(.05,.045,.045)*(1.+1.5*smoothstep(.75,.55,bar)*smoothstep(.45,.55,bar));cold=ir*(1.-hot);warm=ir*3.*vec3(1.,.5,.2)+hot*vec3(1.9,.42,.045)*(.10+1.5*pow(fbm(k*vec2(3.,1.4)+float(i)*4.),2.)*2.);al*=.15;}
          else{warm+=base*vec3(1.,.4,.1)*2.0*exp(-(fr-1.)*4.);}}
      }
      A=vec4(cold,al);B=vec4(warm,1);}`);

  // ---- the rose window: a centre and eight wedges, each wedge many pieces of glass
  const rose = prog(FULL, `in vec2 v;uniform float lit[9],can[9],hot;uniform float t;out vec4 o;
    float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.));}
    float ves(vec2 p,float w,float l){p=abs(p);float r=(w*w+l*l)/(2.*w);float d=r-w;return (p.y-l)*d>p.x*l?length(p-vec2(0,l)):length(p-vec2(-d,0.))-r;}
    float D,ID,H;vec2 CC;float RR;
    void put(float d,float id,float h,vec2 c,float r){if(d<0.&&ID<0.){ID=id;H=h;CC=c;RR=r;}D=min(D,abs(d));}
    void main(){
      vec2 p=vec2(v.x-.5,.5-v.y)*2.3;float r=length(p),A=6.2831853/8.,an=atan(p.x,-p.y);float w=floor(an/A+.5);float a=an-w*A;w=mod(w+8.,8.);vec2 q=vec2(sin(a),cos(a))*r;
      if(r>1.12){o=vec4(0);return;}
      if(r>.985){ // a ring of cut stone
        float k=an/6.2831853*28.,e=min(min(fract(k),1.-fract(k))*.225,min(r-.985,1.12-r));vec3 st=vec3(.16,.145,.135)*(.55+.7*fbm(p*14.))*(.75+.5*h1(vec2(floor(k),1.)));
        float b=smoothstep(0.,.012,e-ns(p*60.)*.004);vec2 n=p/r;float bev=smoothstep(.03,0.,r-.985)-smoothstep(.03,0.,1.12-r);float s=.35+.65*max(0.,dot(normalize(vec3(-n*bev,.7)+vec3(ns(p*50.)-.5,ns(p*50.+3.)-.5,0)*.6),normalize(vec3(-.5,-.7,.5))));
        float all=0.;for(int i=0;i<9;i++)all+=lit[i]/9.;
        o=vec4(st*COLD*s*mix(.25,1.,b)*.55+st*all*.25*smoothstep(.06,0.,r-.985),1);return;}
      D=9.;ID=-1.;H=0.;CC=vec2(0);RR=1.;float wi=w+1.,odd=mod(w,2.);
      float side=q.x<0.?0.:1.;
      if(r<.20){ // centre: a four-leaf in a ring
        wi=0.;vec2 c=abs(p);c=c.x>c.y?c:c.yx;float leaf=min(length(c-vec2(.068,0.))-.055,length(p)-.05);put(leaf,1.,1.,vec2(0),.12);put(r-.185,2.,3.,vec2(0),.2);D=min(D,abs(r-.20));
        if(ID>1.5)H=mod(floor((an+.785)/1.5708),2.)<.5?3.:0.;
      }else{
        // inner ring of rays
        if(r<.325){float h=mod(w*2.+side,4.);put(max(r-.325,.2-r),3.+side,h,vec2(side*.1-.05,.26),.07);D=min(D,abs(q.x));}
        // the petal, cut into kite and chevrons
        float pet=ves(q-vec2(0,.555),.118,.235);float mh=mod(w,4.);
        if(pet<0.){float ch=q.y-abs(q.x)*.75;float n=ch<.43?0.:ch<.58?1.:2.;float cut=min(abs(ch-.43),abs(ch-.58));put(pet,10.+n*2.+side,n==1.?mh:mod(mh+(n<1.?1.:0.),4.),vec2(0,.36+n*.17),.14);D=min(D,cut*.8);if(n==1.)D=min(D,abs(q.x));}
        D=min(D,abs(pet));
        // roundel over it, a small round between petals
        float ro=length(q-vec2(0,.865))-.088;if(ro<0.){vec2 c=abs(q-vec2(0,.865));c=c.x>c.y?c:c.yx;float lf=min(length(c-vec2(.036,0))-.030,length(c)-.026);put(lf,21.,mod(mh+2.,4.),vec2(0,.865),.07);}put(ro,20.,mod(mh+1.,4.),vec2(0,.865),.1);D=min(D,abs(ro));
        vec2 s=vec2(abs(q.x),q.y);vec2 bc=vec2(sin(A*.5),cos(A*.5))*.70;float bd=length(s-bc)-.075;put(bd,30.+side,mod(mh+3.,4.),bc*vec2(side*2.-1.,1.),.09);D=min(D,abs(bd));
        // border blocks, then what is left over
        if(r>.945){float k=floor((a/A+.5)*6.);put(-1.+r,40.+k,mod(k+w,4.),vec2(0),1.);D=min(D,min(abs(r-.945),abs(fract((a/A+.5)*6.+.5)-.5)*A/6.));}
        float edge=dot(q,vec2(cos(A*.5),-sin(A*.5))*(side*2.-1.))*1.;edge=abs(abs(a)-A*.5)*r;D=min(D,max(edge-.004,0.)*.8);
        if(ID<0.){float up=step(.70,r);ID=50.+side+up*2.;H=up>.5?mod(mh+2.+side,4.):mod(mh+1.+side*2.,4.);D=min(D,abs(r-.70));if(up>.5&&ro>0.)D=min(D,abs(r-.865));if(up>.5&&r>.865){ID+=4.;H=mod(H+1.,4.);}}
        D=min(D,min(abs(r-.20),abs(r-.325)));D=min(D,abs(r-.985));
      }
      int I=int(wi+.5);float on=0.;{float k=.04+.86*h1(vec2(ID*1.7+2.,wi*3.1+1.));on=smoothstep(k,k+.10,lit[I]);}
      float seed=ID*3.7+wi*11.3;vec2 gp=p*mat2(cos(seed),sin(seed),-sin(seed),cos(seed));
      // antique glass: streaks, seeds, thicker toward one side, grime along the lead
      float stre=fbm(gp*vec2(7.,26.)+seed),cloud=fbm(gp*9.+seed*2.);float bub=0.;{vec2 b=gp*42.,i=floor(b);vec2 c=fract(b)-.5-(vec2(h1(i),h1(i+4.))-.5)*.6;float rr=.05+.10*h1(i+9.);if(h1(i+2.)>.72)bub=smoothstep(rr,rr*.6,length(c))*.7-smoothstep(rr*.6,rr*.2,length(c))*.6;}
      vec3 c=H<.5?vec3(.74,.055,.05):H<1.5?vec3(.95,.55,.13):H<2.5?vec3(.045,.46,.20):vec3(.06,.19,.70);c*=.75+.45*h1(vec2(seed,2.));c=pow(c,vec3(.45+1.05*(stre*.6+cloud*.6)));c=mix(c,vec3(dot(c,vec3(.4))),.10);
      float grime=smoothstep(.0,.050,D-.006);
      float sky=.85+.55*exp(-dot(p-vec2(-.12,-.42),p-vec2(-.12,-.42))*2.2);
      vec3 g=c*sky*(.12+1.35*cloud)*(1.+bub)*mix(.22,1.,grime)*mix(.62,1.25,smoothstep(.01,.085,D))*1.75;g+=c*pow(max(0.,stre-.5)*2.,2.)*1.2;
      vec3 dusk=mix(vec3(.055,.070,.095),vec3(.20,.25,.33),smoothstep(.7,-.9,p.y))*(.25+1.1*cloud*cloud+.35*stre)*mix(.45,1.,grime);dusk*=mix(vec3(1),c,.18);
      vec3 col=mix(dusk,g,on);
      float beck=can[I]*(1.-on);col+=vec3(1.,.72,.34)*beck*(.012+.9*exp(-max(D-.008,0.)*48.)*.6);col+=c*beck*.05;
      col+=vec3(1.,.95,.85)*max(0.,1.-abs(on-.55)*2.4)*.0;
      float wd=(r>.19&&r<.21)||abs(r-.985)<.03?.012:.0085;float edge2=max(0.,1.-1.);
      float lead=smoothstep(wd+.0025,wd-.0015,D);float ba=0.;{float k=abs(abs(a)-A*.5)*r;if(r>.20&&k<.013)ba=smoothstep(.013,.0105,k);}lead=max(lead,ba);
      float rd=clamp(D/wd,0.,1.);vec3 le=vec3(.020,.019,.021)*(.6+.8*ns(p*90.))+COLD*.035*pow(1.-rd,2.)+vec3(1.,.72,.34)*beck*.20;
      col=mix(col,le+col*.03,lead);
      o=vec4(col,1);}`);

  // ---- room + window + light in the air
  const comp = prog(FULL, `in vec2 v;uniform sampler2D A,B,N;uniform vec2 W;uniform vec3 R;uniform float t,heat,glow,dawn,shop,soft;out vec4 o;
    vec4 win(vec2 p,float l){vec2 q=(p-R.xy)/R.z/2.3+.5;return textureLod(N,vec2(q.x,1.-q.y),l);}
    void main(){vec2 p=vec2(v.x,1.-v.y)*W;float fl=.86+.14*ns(vec2(t*2.7,3.))+.05*sin(t*11.);
      vec4 ca=texture(A,v);vec3 wa=texture(B,v).rgb;vec4 w=win(p,0.);
      vec3 c=ca.rgb*(.85+.35*dawn)+wa*(.95+heat*1.6)*fl*(1.-.55*shop-.25*dawn);
      c=mix(c,w.rgb*glow,w.a);
      // light falls from the window toward the floor, and thickens in the dust
      vec2 sun=R.xy+vec2(-.42,-1.05)*R.z;vec3 ray=vec3(0);float j=h1(gl_FragCoord.xy+fract(t));vec2 dv=(sun-p)*.052;
      for(int i=0;i<14;i++){vec2 s=p+dv*(float(i)+j);vec4 x=win(s,3.6);ray+=x.rgb*x.a*(1.-float(i)/15.);}
      float dust=.55+.7*fbm(p*.006+vec2(t*.03,-t*.02));ray*=dust/14.*step(0.,p.y-R.y+R.z*.9);
      float inside=smoothstep(R.z*.9,R.z*1.15,length(p-R.xy));c+=ray*glow*(.10+.75*dawn+.10*shop)*(.25+.75*inside);
      // its colours land on the flagstones
      float fy=W.y*.80;if(p.y>fy){float z=(p.y-fy)/(W.y-fy);vec2 q=vec2((p.x-R.x-(.22+.34*z)*R.z)/(1.28+.55*z),(z-.5)*2.15*R.z);vec4 x=win(R.xy+q,3.2);x.rgb=mix(x.rgb,win(R.xy+q,4.6).rgb,.4);c+=x.rgb*smoothstep(1.02,.86,length(q)/R.z)*ca.a*(.20+.95*dawn+.25*shop)*glow;}
      // skylight shaft
      float sl=(p.x-W.x*.05)-p.y*.75;c+=COLD*.030*smoothstep(-60.,40.,sl)*smoothstep(300.,170.,sl)*exp(-p.y/W.y*1.8)*dust*(1.-shop*.5);
      o=vec4(c,1);}`);
  // the room behind the glass, a little out of focus
  const soft = prog(FULL, `in vec2 v;uniform sampler2D S;uniform float k;uniform vec2 px;out vec4 o;void main(){if(k<.02){o=texture(S,v);return;}vec3 c=vec3(0);for(int i=0;i<13;i++){float a=float(i)*2.3999,r=sqrt(float(i)/13.)*5.*k;c+=textureLod(S,v+vec2(cos(a),sin(a))*r*px,1.2*k).rgb;}o=vec4(c/13.,1);}`);

  // ---- glass
  const FL = 16, GA = ['c', 'q', 'm', 'rt', 'k', 'x'], GS = [2, 2, 2, 4, 4, 2];
  const GV = `in vec2 c,q,m;in vec4 rt,k;in vec2 x;uniform vec2 W;out vec2 l,P;flat out vec4 K;out float e;flat out float sc,hurt;flat out vec3 M0,M1,M2;
    void main(){float cr=cos(rt.x),sr=sin(rt.x),cp=cos(rt.y),sp=sin(rt.y),ct=cos(rt.z),st=sin(rt.z);sc=rt.w;
      vec2 ax=vec2(cp,sp),pp=vec2(-sp,cp);float al=dot(q,ax),pe=dot(q,pp);vec3 z=vec3(ax*al+pp*pe*ct,pe*st);z.xy*=sc*(1.+z.z*sc/420.);
      P=c+vec2(z.x*cr-z.y*sr,z.x*sr+z.y*cr);l=m+q;K=k;e=x.x*sc;hurt=x.y;
      // the same turn, for normals
      vec3 A0=vec3(ax,0),A1=vec3(pp,0);
      vec3 ex=A0*ax.x+vec3(pp*ct,st)*pp.x,ey=A0*ax.y+vec3(pp*ct,st)*pp.y,ez=vec3(-pp*st,ct);
      mat3 Z=mat3(cr,sr,0,-sr,cr,0,0,0,1);M0=Z*ex;M1=Z*ey;M2=Z*ez;
      gl_Position=vec4(P.x/W.x*2.-1.,1.-P.y/W.y*2.,0,1);}`;
  const GF = `in vec2 l,P;flat in vec4 K;in float e;flat in float sc,hurt;flat in vec3 M0,M1,M2;uniform sampler2D F;
    vec4 prof(float y){return texture(F,vec2((y+110.)/220.,(K.y+.5)/${ROWS}.));}
    vec3 sig(){vec3 c=hue(K.x);c=mix(c,c.gbr,.07*(h1(vec2(K.w,3.))-.3));return -log(clamp(c,.02,.97));}
    // what a mirror here would see: one tall window up on the left, the furnace below, dim room between
    vec3 env(vec2 a,float y){vec2 w=a-vec2(-.40,-.12);w.y+=y;w.x+=w.y*.10;vec2 s=smoothstep(vec2(.15,.27),vec2(.125,.24),abs(w));float mu=smoothstep(.006,.016,abs(w.x))*smoothstep(.006,.018,abs(fract(w.y/.16+.5)-.5)*.16);
      vec3 c=vec3(.95,1.,1.08)*s.x*s.y*(.25+.75*mu)*15.;
      vec2 f=a-vec2(.10,.95);c+=WARM*3.4*exp(-dot(f*vec2(.8,2.2),f*vec2(.8,2.2))*2.);
      c+=COLD*.9*exp(-pow((a.x-.78)/.10,2.))*smoothstep(.55,.2,abs(a.y+y));return c+COLD*.10*max(0.,.6-a.y);}
  `;
  const glass = prog(GV, GF + `uniform sampler2D S;uniform vec2 W;uniform float t,heat,lod;out vec4 o;
    vec3 back(vec2 d,float ch){vec2 u=vec2(P.x,W.y-P.y)/W,k=vec2(d.x,-d.y)/W;return vec3(textureLod(S,u+k*(1.-ch),lod).r,textureLod(S,u+k,lod).g,textureLod(S,u+k*(1.+ch),lod).b);}
    void main(){
      vec4 pr=prof(l.y);float r=pr.x,ax=abs(l.x),dr=clamp(pr.z,-3.5,3.5);if(r<=.3||ax>=r)discard;float bd=(r-ax)*sc/sqrt(1.+pr.z*pr.z); // distance to the outline
      vec3 s=sig(),tint=exp(-s*.55);mat3 M=mat3(M0,M1,M2);float below=smoothstep(.15,1.05,P.y/W.y),fl=.86+.14*ns(vec2(t*2.7,3.));vec3 fire=vec3(1.,.50,.18)*(.25+1.5*below*below)*(1.+heat)*fl;
      if(K.z<.5){ // a vessel, or a cracked cell of one
        float u=l.x/r,nz=sqrt(1.-u*u),th=asin(u);vec3 n=vec3(u,-dr,nz);float cutl=0.;
        if(pr.w>.5){float n8=min(pr.w,3.4),a=th*n8/1.5708*1.5+.5*step(1.,mod(l.y+200.,38.)/19.)*step(4.5,pr.w),fa=fract(a+.5)-.5;float aq=(a-fa)/n8*1.5708/1.5;float yb=pr.w>4.5?fract((l.y+200.)/19.)-.5:0.;
          n=vec3(sin(mix(th,aq,.8)),-dr+yb*1.5,cos(mix(th,aq,.8)));cutl=(pr.w>4.5?max(smoothstep(.38,.5,abs(fa)),smoothstep(.38,.5,abs(yb))):smoothstep(.40,.5,abs(fa)))*.55;}
        float se=K.w;vec2 wb=vec2(ns(vec2(l.x*.05,l.y*.045)+se),ns(vec2(l.x*.05,l.y*.045)+se+31.))-.5;wb+=(vec2(ns(l*.16+se),ns(l*.16+se+9.))-.5)*.10;
        n=normalize(normalize(n)+vec3(wb*.17,0.));vec3 N=normalize(M*n);
        float ch=2.*r*nz,ri=pr.y,cav=ri>ax?2.*sqrt(ri*ri-ax*ax):0.,g=(ch-cav)*sc,sol=1.-cav/ch;
        // seeds: small bubbles caught in the wall
        float bub=0.;{vec2 b=l/9.+se,i=floor(b);if(h1(i)>.80){vec2 c=fract(b)-.5-(vec2(h1(i+1.),h1(i+2.))-.5)*.5;c.y*=.7;float R=.05+.10*h1(i+5.),d=length(c)/R;if(d<1.){bub=(d>.62?-.35:.0)+step(length(c/R-vec2(-.3,-.35)),.32)*1.1;}}}
        vec3 T=exp(-s*(g/31.+.06));
        vec2 off=mix(N.xy*(7.+26.*u*u),-N.xy*r*sc*1.7,sol*sol);
        vec2 ge=vec2(dFdx(e),-dFdy(e));ge/=max(length(ge),1e-4);float cw=.5+1.5*ns(P*.045+K.w);float ec=e<50.?smoothstep(cw+.6,cw*.3,e)*(.12+.88*pow(.5+.5*dot(ge,vec2(.6,.8)),2.)):0.;if(e<50.)off+=vec2(sin(K.w*40.+hurt*3.),cos(K.w*23.))*9.;
        vec3 c=back(off,.05+.10*sol)*T*2.0;
        // light carried inside the glass: daylight pools low on the far side, fire climbs from the foot
        vec3 deep=exp(-s*(.5+g/60.));float pool=pow(max(dot(N.xy,normalize(vec2(.62,.50))),0.),2.2);
        c+=deep*COLD*pool*.42*(.35+.65*sol)+deep*fire*(pow(max(N.y,0.),1.6)*.55+.05+.20*sol*max(N.y,0.));
        c+=deep*COLD*.035;
        // the far wall mirrors too, through the colour
        vec2 a2=vec2(-N.x,-N.y)/max(nz,.12);if(cav>0.)c+=env(a2*vec2(1.25,1.),(l.y*sc-6.)*.010)*T*tint*.030;
        vec2 a=N.xy/max(N.z,.10);float fr=.045+.75*pow(1.-clamp(N.z,0.,1.),4.);
        c+=env(a,l.y*sc*.0095)*fr*(1.-.4*cutl);
        c+=tint*cutl*(.10+.5*below)*.8+cutl*COLD*.05;
        float rim=smoothstep(3.,.3,bd);c+=mix(tint,vec3(1),.35)*COLD*rim*(.16+.22*smoothstep(.2,-.6,u))+tint*fire*rim*.20*step(0.,N.y+.3);
        c*=1.+bub;c+=(ec*(.45+.6*ns(P*.16))*(mix(tint,vec3(1.),.55))*(.55+.4*COLD)+hurt*tint*.25);
        float al=clamp(bd*1.1,0.,1.);if(e<50.)al*=clamp(e*1.6+.35,0.,1.);
        o=vec4(c*al,al);
      }else{ // one shard of its wall, tumbling
        float u=l.x/r,nz=sqrt(1.-u*u);vec3 n=normalize(vec3(u*.75,-dr*.35,nz+.15));vec2 wb=vec2(ns(l*.13+K.w),ns(l*.13+K.w+9.))-.5;n=normalize(n+vec3(wb*.35,0));vec3 N=M*n;if(N.z<0.)N=-N;
        vec2 ge=vec2(dFdx(e),-dFdy(e));ge/=max(length(ge),1e-4);float bv=smoothstep(4.6,1.,e);
        float rip=sin(e*2.1+wb.x*14.)*smoothstep(9.,3.,e)*.22;vec3 B=normalize(N-vec3(ge,0.)*(bv*1.5+rip));
        float g=(6.5/(.28+N.z)+bv*9.)*min(sc,1.4);vec3 T=exp(-s*(g/13.+.10));
        vec3 c=back(B.xy*38.,.09)*T*1.6;vec3 deep=exp(-s*(.45+g/70.));
        c+=deep*COLD*(.05+.42*pow(max(dot(B.xy,vec2(.6,.5)),0.),1.5))+deep*fire*(.05+.65*pow(max(B.y,0.),1.5));
        vec2 a=B.xy/max(B.z,.10);float fr=.05+.7*pow(1.-clamp(B.z,0.,1.),3.);c+=env(a,(l.y-K.w)*.004)*fr*.62*mix(tint,vec3(1),.5);
        vec3 Hh=normalize(vec3(-.34,-.30,.89));float glt=pow(max(dot(N,Hh),0.),90.);c+=mix(tint,vec3(1),.75)*glt*2.6;
        c+=mix(tint,vec3(1),.40)*(1.-smoothstep(.4,2.2,e))*(.14+.70*max(0.,dot(ge,normalize(vec2(.6,.8)))));
        float bl=max(0.,K.z-1.);float al=mix(clamp(e*1.2,0.,1.)*clamp((r-ax)*sc,0.,1.),smoothstep(0.,16.,e)*smoothstep(0.,14.,(r-ax)*sc)*.72,step(.01,bl));o=vec4(c*al,al);
      }}`, GA);
  // into the heap: colour and slope, lit later
  const lay = prog(GV, GF + `layout(location=0)out vec4 o;layout(location=1)out vec4 n;layout(location=2)out vec4 m;
    void main(){if(K.z<1.5){vec4 pr=prof(l.y);if(abs(l.x)>=pr.x)discard;}
      mat3 M=mat3(M0,M1,M2);vec2 wb=vec2(ns(l*.13+K.w),ns(l*.13+K.w+9.))-.5;vec3 N=normalize(M*normalize(vec3(wb*.5,1.)));if(N.z<0.)N=-N;
      vec2 ge=vec2(dFdx(e),-dFdy(e));ge/=max(length(ge),1e-4);float bv=smoothstep(3.8,.8,e);N=normalize(N-vec3(ge,0.)*(bv*1.3+sin(e*2.1+wb.x*12.)*smoothstep(8.,3.,e)*.18));
      float a=clamp(e*1.4,0.,1.)*mix(.70,.95,h1(vec2(K.w,5.)));vec3 c=hue(K.x);c=mix(c,c.gbr,.10*h1(vec2(K.w,1.)));c=mix(c,vec3(.75,.85,.85),step(.93,h1(vec2(K.w,7.)))*.8);
      o=vec4(c*a,a);n=vec4(N.xy*a,h1(vec2(K.w,11.))*a,a);
      m=vec4(smoothstep(1.9,.5,e)*(.25+.75*max(0.,dot(ge,normalize(vec2(-.5,-.8)))))*a,ns(l*.075+K.w*3.)*a,smoothstep(1.9,.5,e)*max(0.,ge.y)*a,a);}`, GA);
  const heapP = prog(FULL, `in vec2 v;uniform sampler2D A,B,E,Y,S;uniform vec2 W;uniform float melt,t,heat;out vec4 o;
    void main(){vec2 q=v;q.x+=sin(v.y*46.+t*7.)*.0025*melt;q.y+=melt*melt*.40;vec4 a=texture(A,q);if(q.y>1.||a.a<.02){o=vec4(0);return;}
      vec4 b=texture(B,q)/a.a,ed=texture(E,q)/a.a;vec3 al=a.rgb/a.a;vec2 p=vec2(q.x,1.-q.y)*W;float top=texture(Y,vec2(q.x,.5)).r,up=W.y-p.y,dep=max(0.,top-up);
      float nz=sqrt(max(.02,1.-dot(b.xy,b.xy)));vec3 N=vec3(b.xy,nz);float fl=.84+.16*ns(vec2(t*2.7+p.x*.004,3.));
      float gx=exp(-pow((p.x/W.x-.5)*2.1,2.));float ember=(.22+2.3*exp(-up/50.))*(.35+.9*gx)*fl*(1.+heat*1.5);
      float facet=pow(clamp(.38+.72*dot(N,normalize(vec3(.12,.90,.12))),0.,1.),1.7);
      vec3 sg=-log(clamp(al,.015,.97)),dk=vec3(.35+1.5*ed.y),thin=exp(-sg*(.50+.5*b.z)*dk),thick=exp(-sg*(1.4+1.2*b.z)*dk);
      vec3 bg=textureLod(S,vec2(p.x,W.y-p.y)/W+vec2(N.x,-N.y)*40./W,2.5).rgb;
      vec3 c=bg*thick*.5*exp(-dep/22.);
      c+=mix(thick,thin,facet)*vec3(1.,.60,.27)*ember*(.03+1.5*facet*facet);
      // hot light finding a way straight up between the pieces
      c+=thin*vec3(1.,.42,.10)*pow(b.z,5.)*3.6*exp(-up/40.)*(.3+.7*gx)*fl;
      float day=max(0.,dot(N,normalize(vec3(-.5,-.72,.48))));c+=mix(thick,thin,.6)*COLD*(day*day*.60+.03)*exp(-dep/42.);
      c+=mix(thin,vec3(1),.35)*(COLD*ed.x*(.05+.36*exp(-dep/30.))+vec3(1.,.55,.2)*ed.z*ember*.9);c*=.55+.9*ed.y;
      vec2 r=N.xy/nz-vec2(-.42,-.40);float sp=smoothstep(.26,.10,abs(r.x))*smoothstep(.34,.18,abs(r.y));c+=vec3(.95,1.,1.05)*sp*(.10+.75*exp(-dep/26.))*(.5+.5*b.z);
      float tw=pow(max(0.,sin(b.z*90.+t*(.6+b.z*1.3))),40.);c+=mix(thin,vec3(1),.7)*tw*step(.72,b.z)*2.2*exp(-dep/60.)*smoothstep(.25,.8,length(N.xy));
      c*=.30+.70*mix(exp(-dep/80.),1.,exp(-up/70.));
      float m=smoothstep(0.,.55,melt+(.22-v.y)*.8*step(.001,melt));vec3 hot=mix(vec3(1.,.20,.03),vec3(1.,.72,.30),clamp(facet*1.3,0.,1.))*(.45+facet*1.5)*mix(vec3(1),thin,.35);
      o=vec4(mix(c,hot*1.25,m)*a.a,a.a);}`);

  // ---- iron, rope, wood, brass, flame, and soft light
  const PF = 11, PA = ['p', 'l', 'c', 'k'], PS = [2, 2, 4, 3];
  const prop = prog(`in vec2 p,l;in vec4 c;in vec3 k;uniform vec2 W;out vec2 L,P;out vec4 C;flat out vec3 K;void main(){L=l;C=c;K=k;P=p;gl_Position=vec4(p.x/W.x*2.-1.,1.-p.y/W.y*2.,0,1);}`,
    `in vec2 L,P;in vec4 C;flat in vec3 K;uniform vec2 W;uniform float t;out vec4 o;
    float bx(vec2 p,vec2 h){vec2 d=abs(p)-h;float ch=max(d.x,d.y);return max(ch,(d.x+d.y+9.)*.7071);}
    vec3 metal(vec3 N,vec3 al,float g){float f=.4+1.1*smoothstep(.2,1.,P.y/W.y);vec3 c=al*COLD*(.10+1.25*max(0.,dot(N,normalize(vec3(-.5,-.65,.5)))));c+=al*vec3(1.,.5,.2)*max(0.,N.y*.9+.15)*f*1.3;
      vec2 a=N.xy/max(N.z,.15);c+=vec3(.9,.97,1.)*g*exp(-dot(a-vec2(-.42,-.45),a-vec2(-.42,-.45))*9.)*.9+vec3(1.,.5,.2)*g*f*exp(-pow((a.y-1.)/.4,2.))*.35;return c;}
    void main(){float m=K.x;
      if(m<.5){ // a round bar: C = colour, K.y = angle, K.z = 0 plain, 1 rope, 2 wood
        float x=L.x,w=fwidth(x);if(abs(x)>1.)discard;float a=clamp((1.-abs(x))/max(w,.001),0.,1.);vec2 d=vec2(cos(K.y),sin(K.y));vec3 al=C.rgb;vec3 N;
        if(K.z>.5&&K.z<1.5){float s=fract(L.y*.13+x*.42);al*=.45+.9*sin(s*3.1416);N=normalize(vec3(d*(x*.8+(s-.5)*.5),1.-x*x*.6));o=vec4(metal(N,al,0.)*1.3*a,a);return;}
        N=vec3(d*x,sqrt(max(0.,1.-x*x)));float g=.7;if(K.z>1.5){al*=.55+.8*fbm(vec2(x*3.,L.y*.05));g=.12;}o=vec4(metal(N,al,g)*a,a);return;}
      if(m<1.5){ // sledge head: K.yz = half size, C.x = angle
        vec2 h=K.yz;float d=bx(L,h);if(d>1.)discard;float e=.6;vec2 g=vec2(bx(L+vec2(e,0),h)-bx(L-vec2(e,0),h),bx(L+vec2(0,e),h)-bx(L-vec2(0,e),h))/(2.*e);
        float bv=smoothstep(-8.,-1.,d);vec3 N=normalize(vec3(g*bv*1.1+(vec2(ns(L*.22),ns(L*.22+7.))-.5)*.38+vec2(0.,L.y/h.y*.32),1.));
        float ca=cos(C.x),sa=sin(C.x);N.xy=mat2(ca,sa,-sa,ca)*N.xy;float w=fbm(L*.13+3.);float face=smoothstep(h.x-9.,h.x-3.,abs(L.x));
        vec3 al=mix(vec3(.17,.165,.17),vec3(.42,.41,.41),max(face,smoothstep(-3.5,-1.,d)*.8))*(.45+.95*w);float col=smoothstep(2.,0.,abs(abs(L.x)-h.x*.60)-1.);al*=1.-.55*col;
        float a=clamp(.5-d,0.,1.);o=vec4(metal(N,al,.55+face*.6)*1.25*a,a);return;}
      if(m<2.5){ // iron ball
        float d=length(L);if(d>1.)discard;vec3 N=vec3(L,sqrt(1.-d*d));N=normalize(N+vec3(ns(L*9.)-.5,ns(L*9.+5.)-.5,0)*.22+vec3(ns(L*26.)-.5,ns(L*26.+5.)-.5,0)*.12);float a=clamp((1.-d)*K.y,0.,1.);float ba=smoothstep(.05,.035,abs(L.y));N.y+=ba*.4*sign(L.y);o=vec4(metal(N,vec3(.17,.16,.16)*(.5+fbm(L*5.)),.8)*a,a);return;}
      if(m<3.5){float g=max(0.,1.-length(L));o=vec4(C.rgb*C.a*g*g,0);return;}
      if(m<4.5){float d=length(L);float a=smoothstep(K.y,0.,abs(d-1.+K.y));o=vec4(C.rgb*C.a*a*a,0);return;}
      if(m<5.5){ // candle flame, foot at L.y=1
        vec2 q=L;q.x+=sin(t*7.+K.y*9.)*.10*(1.-q.y)+(ns(vec2(t*5.,K.y*9.))-.5)*.25*(1.-q.y);float y=(1.-q.y)*.5;float w=.52*sqrt(max(0.,y))*(1.-y)*1.9;float d=abs(q.x)/max(w,.01);float g=smoothstep(1.,.2,d)*step(y,1.);o=vec4(mix(vec3(1.,.42,.08),vec3(1.,.86,.55),g*(1.-y*.4))*g*2.6,g*.3);return;}
      if(m<6.5){ // a crumb of glass catching light
        float d=abs(L.x)*.9+abs(L.y);float a=smoothstep(1.,.5,d);o=vec4(C.rgb*C.a*a,a*.5*min(1.,C.a));return;}
      if(m<7.5){ // a socket in its iron plate: K.y = lit
        float d=length(L);if(d>1.)discard;float w=fwidth(d);float a=smoothstep(1.,1.-w*1.5,d);float hole=smoothstep(.50,.44,d);vec2 n=L/max(d,.01);float bev=smoothstep(.80,1.,d)-smoothstep(.60,.50,d);
        vec3 N=normalize(vec3(n*bev*.9+(vec2(ns(L*8.),ns(L*8.+4.))-.5)*.3,1.));vec3 c=metal(N,vec3(.16,.14,.13)*(.6+.7*fbm(L*4.+P*.01)),.5);c=mix(c,vec3(.006),hole);
        float rg=smoothstep(.10,.0,abs(d-.52));c+=metal(N,vec3(.62,.40,.13),.6)*rg*.7+vec3(1.,.62,.25)*K.y*(rg*1.3+hole*.18);o=vec4(c*a,a);return;}
      if(m<8.5){ // a turned wooden peg seen end on, an iron band round it
        float d=length(L);if(d>1.)discard;float w=fwidth(d);float a=smoothstep(1.,1.-w*1.5,d);vec2 n=L/max(d,.01);float band=smoothstep(.70,.74,d);float ed=mix(smoothstep(.40,.72,d)*.55,(smoothstep(.86,1.,d)-smoothstep(.80,.72,d))*1.1,band);
        vec3 N=normalize(vec3(n*ed+(vec2(ns(L*7.),ns(L*7.+4.))-.5)*.25,1.));float ring_=.5+.5*sin((d*15.+fbm(L*2.5+P*.003)*5.));vec3 al=mix(vec3(.40,.21,.09)*(.55+.55*ring_),vec3(.24,.23,.23)*(.6+.6*fbm(L*6.)),band);
        o=vec4((metal(N,al,mix(.12,.8,band))*1.35+vec3(1.,.7,.4)*K.y*.25)*a,a);return;}
      if(m<9.5){ // an anvil, K.y = struck
        vec2 q=L;float t1=bx(q-vec2(-2.,-15.),vec2(52.,9.));vec2 h=q-vec2(50.,-15.);float hw=9.*(1.-clamp(h.x/21.,0.,1.));float horn=max(max(-h.x,abs(h.y+9.-hw)-hw),h.x-21.);float ws=abs(q.y-8.);float wa=max(abs(q.x)-(20.+.055*(q.y-4.)*(q.y-4.)*step(4.,q.y)+.10*(q.y-4.)*(q.y-4.)*step(q.y,4.)*.6),abs(q.y-7.)-15.);float ba=bx(q-vec2(0.,23.),vec2(41.,6.));
        float d=min(min(t1,horn),min(wa,ba));float w=fwidth(d);if(d>1.)discard;float a=clamp(.5-d/max(w,.001),0.,1.);float bev=smoothstep(-6.,0.,d);vec2 g=vec2(dFdx(d),-dFdy(d));g/=max(length(g),1e-4);
        vec3 N=normalize(vec3(g*bev*1.2+(vec2(ns(q*.2),ns(q*.2+7.))-.5)*.4,1.));float top=smoothstep(-19.5,-23.5,q.y);vec3 al=mix(vec3(.15,.145,.15),vec3(.55,.54,.53),max(top,bev*.25))*(.5+.8*fbm(q*.09+2.));
        o=vec4((metal(N,al,.5+top*1.2)*1.35+top*COLD*.16+vec3(1.,.66,.32)*K.y*(.10+top*.8))*a,a);return;}
      if(m<10.5){ // a live ribbon of flame: L.y along it, K.y = how old, K.z = flicker
        float x=L.x+(ns(vec2(L.y*.035-K.z*5.,3.))-.5)*1.1*K.y+(ns(vec2(L.y*.09-K.z*9.,8.))-.5)*.5;float w=(1.-K.y*.75)*.62;float n=ns(vec2(L.y*.05-K.z*7.,L.x*2.+5.));float b=smoothstep(w,w*.15,abs(x))*(.55+.75*n)*smoothstep(1.,.35,K.y+.35*(1.-n));
        vec3 c=mix(vec3(1.,.20,.02),vec3(1.,.55,.13),smoothstep(.15,.6,b));c=mix(c,vec3(1.,.90,.62),smoothstep(.65,1.1,b*(1.15-K.y)));o=vec4(c*b*2.6*C.a,b*.35*C.a);return;}
      if(m<11.5){float d=length(L);float g=smoothstep(1.,.2,d);o=vec4(0.,0.,0.,C.a*g);return;} // a soft shadow
      if(m<12.5){ // a pulley wheel, K.y = turn
        float d=length(L);if(d>1.)discard;float w=fwidth(d);float a=smoothstep(1.,1.-w*1.5,d);vec2 n=L/max(d,.01);float an=atan(L.y,L.x)+K.y;float sp=smoothstep(.16,.10,abs(sin(an*2.))*d)*step(d,.74);float hub=smoothstep(.30,.26,d),rim=smoothstep(.62,.68,d);float so=max(max(sp,hub),rim);
        vec3 N=normalize(vec3(n*(smoothstep(.86,1.,d)-smoothstep(.76,.66,d)*rim+smoothstep(.15,.3,d)*hub),.8));o=vec4(metal(N,vec3(.36,.24,.10)*(.6+.6*fbm(L*5.)),.7)*so*a,so*a);return;}
      { // a glint: a hot point with thin rays
        float d=length(L);vec2 q=abs(L);float ray=smoothstep(.05,.0,q.x*(.35+q.y*2.))*(1.-q.y)+smoothstep(.05,.0,q.y*(.35+q.x*2.))*(1.-q.x);float g=pow(max(0.,1.-d),4.)*1.8+max(0.,ray)*.7*smoothstep(1.,.1,d);o=vec4(C.rgb*C.a*g,0);}
    }`, PA);
  const blur = prog(FULL, `in vec2 v;uniform sampler2D s;uniform vec2 d;uniform float cut;out vec4 o;
    void main(){vec3 c=vec3(0);float w[5]=float[](.227,.194,.121,.054,.016);
      for(int i=-4;i<=4;i++){vec3 x=min(texture(s,v+d*float(i)*1.35).rgb,vec3(5));if(cut>0.)x*=smoothstep(cut,cut+.8,max(x.r,max(x.g,x.b)));c+=x*w[abs(i)];}o=vec4(c,1);}`);
  const grade = prog(FULL, `in vec2 v;uniform sampler2D s,b1,b2;uniform float t,shade,zoom;uniform vec2 shake,W;uniform vec4 wave[4];out vec4 o;
    void main(){vec2 q=(v-.5)*zoom+.5+shake,p=vec2(v.x,1.-v.y)*W;
      for(int i=0;i<4;i++){vec2 d=p-wave[i].xy;float l=length(d);if(wave[i].w>.0&&l>1.){float k=(l-wave[i].z)/26.;vec2 f=d/l*exp(-k*k)*wave[i].w;q-=vec2(f.x,-f.y)/W;}}
      vec3 c=texture(s,q).rgb+texture(b1,q).rgb*.26+texture(b2,q).rgb*.30;
      vec2 e=v-.5;c*=1.-dot(e,e)*.95;c*=1.-shade;c*=1.25;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.84));
      c+=(h1(gl_FragCoord.xy+fract(t)*61.)-.5)*.016;o=vec4(c,1);}`);

  // ---- buffers
  const batch = (fl, sizes, max) => { const buf = new Float32Array(max * fl), va = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); let o = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, fl * 4, o); o += s * 4; }); return { buf, va, vb, n: 0, max, fl }; };
  const G = batch(FL, GS, 260000), Q = batch(PF, PS, 60000), none = gl.createVertexArray();
  const draw = (B, P, blend = true) => {
    if (!B.n) return; gl.bindVertexArray(B.va); gl.bindBuffer(gl.ARRAY_BUFFER, B.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.buf.subarray(0, B.n * B.fl)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, B.n); gl.disable(gl.BLEND); B.n = 0;
  };
  const tx = (w, h, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const target = (w, h, mip, n = 1) => {
    const f = gl.createFramebuffer(), ts = []; w = Math.max(1, w | 0); h = Math.max(1, h | 0); for (let i = 0; i < n; i++) ts.push(tx(w, h, mip));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t: ts[0], ts, f, w, h };
  };
  const mips = T => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.generateMipmap(gl.TEXTURE_2D); };
  let W = 1, H = 1, w = 1, h = 1, T = {}, R3 = [0, 0, 1];
  const into = T => { gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.f : null); gl.viewport(0, 0, T ? T.w : w, T ? T.h : h); };
  const use = (P, set) => { gl.useProgram(P.p); let i = 0; for (const k in set) { const x = set[k], l = P.u[k]; if (l === undefined) continue; if (x instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(l, i++); } else if (typeof x === 'number') gl.uniform1f(l, x); else if (x.vec) gl['uniform' + x.vec + 'fv'](l, x.v); else gl['uniform' + x.length + 'fv'](l, x); } };
  const full = (P, to, set) => { into(to); use(P, set); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  // profile table: outer radius, cavity radius, slope, facets
  const PT = gl.createTexture(); {
    const N = 880, d = new Float32Array(N * ROWS * 4);
    NAMES.forEach((k, j) => { const P = PROFILES[k]; for (let i = 0; i < N; i++) { const y = (i + .5) / N * 220 - 110, r = P.at(y), c = Math.max(0, Math.min(1, (P.foot - P.base - y) / 9)), ri = Math.max(0, r - P.wall) * Math.sqrt(1 - (1 - c) ** 2), o = (j * N + i) * 4; d[o] = r; d[o + 1] = ri; d[o + 2] = r ? (P.at(Math.min(P.foot, y + .4)) - P.at(Math.max(P.top, y - .4))) / .8 : 0; d[o + 3] = P.facet || 0; } });
    gl.bindTexture(gl.TEXTURE_2D, PT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, ROWS, 0, gl.RGBA, gl.FLOAT, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  const YT = gl.createTexture();
  const win = target(1536, 1536, true);

  const gv = (x, y, qx, qy, mx, my, rot, phi, th, s, hue, row, mode, seed, e, hurt) => { if (G.n >= G.max) return; const b = G.buf; let i = G.n++ * FL; b[i++] = x; b[i++] = y; b[i++] = qx; b[i++] = qy; b[i++] = mx; b[i++] = my; b[i++] = rot; b[i++] = phi; b[i++] = th; b[i++] = s; b[i++] = hue; b[i++] = row; b[i++] = mode; b[i++] = seed; b[i++] = e; b[i] = hurt; };
  const pv = (x, y, lx, ly, c, a, m, k1, k2) => { if (Q.n >= Q.max) return; const b = Q.buf; let i = Q.n++ * PF; b[i++] = x; b[i++] = y; b[i++] = lx; b[i++] = ly; b[i++] = c[0]; b[i++] = c[1]; b[i++] = c[2]; b[i++] = a; b[i++] = m; b[i++] = k1; b[i] = k2; };
  const D = {
    size(cw, ch, dpr, ww, wh) {
      W = ww; H = wh; w = canvas.width = Math.round(cw * dpr); h = canvas.height = Math.round(ch * dpr);
      for (const k in T) { T[k].ts.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(T[k].f); }
      T = { room: target(w, h, false, 2), bg: target(w, h, true), main: target(w, h), copy: target(w, h), heap: target(w, h, false, 3), a: target(w >> 2, h >> 2), b: target(w >> 2, h >> 2), c: target(w >> 4, h >> 4), d: target(w >> 4, h >> 4) };
      R3 = [W / 2, H * .435, Math.min(H * .335, W * .42)];
      full(room, T.room, { W: [W, H], R: R3 }); return R3;
    },
    window(lit, can, t) { full(rose, win, { lit: { vec: 1, v: lit }, can: { vec: 1, v: can }, t }); mips(win); },
    clearHeap() { into(T.heap); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
    // a whole vessel
    body(k, x, y, rot, s, hue, seed, hurt) { const P = PROFILES[k], r = P.max + 1, q = [[-r, P.top - 1], [r, P.top - 1], [r, P.foot + 1], [-r, P.foot + 1]]; for (const i of [0, 1, 2, 0, 2, 3]) gv(x, y, q[i][0], q[i][1], 0, 0, rot, 0, 0, s, hue, ROW[k], 0, seed, 99, hurt); },
    // a cell or a shard: polygon v round m. mode 0 still in the vessel, 1 loose, 2 heap filler
    chip(v, m, k, x, y, rot, phi, th, s, hue, mode, seed, hurt = 0) {
      const n = v.length, r = ROW[k];
      for (let i = 0; i < n; i++) { const p = v[i], q = v[(i + 1) % n], h = Math.abs(p[0] * q[1] - q[0] * p[1]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1); gv(x, y, 0, 0, m[0], m[1], rot, phi, th, s, hue, r, mode, seed, h, hurt); gv(x, y, p[0], p[1], m[0], m[1], rot, phi, th, s, hue, r, mode, seed, 0, hurt); gv(x, y, q[0], q[1], m[0], m[1], rot, phi, th, s, hue, r, mode, seed, 0, hurt); }
    },
    quad(x, y, rx, ry, c, a, m, k1 = 0, k2 = 0, rot = 0, lx = 1, ly = 1) { const co = Math.cos(rot), si = Math.sin(rot); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) pv(x + i * rx * co - j * ry * si, y + i * rx * si + j * ry * co, i * lx, j * ly, c, a, m, k1, k2); },
    glow(x, y, r, c, a) { D.quad(x, y, r, r, c, a, 3); },
    ring(x, y, r, t, c, a) { D.quad(x, y, r, r, c, a, 4, t / r); },
    flame(x, y, s, id) { D.quad(x, y - s, s * .5, s, [1, 1, 1], 1, 5, id); },
    crumb(x, y, r, c, a, rot) { D.quad(x, y, r, r, c, a, 6, 0, 0, rot); },
    ball(x, y, r) { D.quad(x, y, r, r, [1, 1, 1], 1, 2, r); },
    disc(m, x, y, r, k1 = 0, a = 1, c = [1, 1, 1]) { D.quad(x, y, r, r, c, a, m, k1); },
    anvil(x, y, s, hit) { D.quad(x, y, 74 * s, 32 * s, [1, 1, 1], 1, 9, hit, 0, 0, 74, 32); },
    ribbon(x0, y0, x1, y1, r0, r1, l0, l1, k0, k1, t, a) { const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { const q = j ? r1 : r0; pv((j ? x1 : x0) + nx * q * i, (j ? y1 : y0) + ny * q * i, i, j ? l1 : l0, [1, 1, 1], a, 10, (k0 + k1) / 2, t); } },
    head(x, y, hw, hh, rot) { D.quad(x, y, hw + 2, hh + 2, [rot, 0, 0], 1, 1, hw, hh, rot, hw + 2, hh + 2); },
    bar(x0, y0, x1, y1, r, c, kind = 0) { const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, an = Math.atan2(ny, nx), k = 1 + 1 / r; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) pv(x0 + (x1 - x0) * j + nx * r * i * k, y0 + (y1 - y0) * j + ny * r * i * k, i * k, j * L, c, 1, 0, an, kind); },
    layHeap() { into(T.heap); use(lay, { W: [W, H], F: PT }); draw(G); },
    begin(s, lights) {
      full(comp, T.bg, { A: T.room.ts[0], B: T.room.ts[1], N: win.t, W: [W, H], R: R3, t: s.t % 1000, heat: s.heat, glow: s.glow, dawn: s.dawn, shop: s.shop });
      if (lights) { lights(); into(T.bg); use(prop, { W: [W, H], t: s.flick }); draw(Q); } mips(T.bg);
      full(soft, T.main, { S: T.bg.t, k: s.soft, px: [1 / w * w / W, 1 / h * h / H] });
    },
    props(t) { into(T.main); use(prop, { W: [W, H], t }); draw(Q); },
    // vessels look through to the room; loose shards look through to everything drawn so far
    glass(s, all) {
      if (!G.n) return; if (all) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.main.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.copy.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      into(T.main); use(glass, { W: [W, H], F: PT, S: all ? T.copy.t : T.bg.t, t: s.t % 1000, heat: s.heat, lod: all ? 0 : 1.1 }); draw(G);
    },
    heap(hy, melt, t, heat) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, YT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, hy.length, 1, 0, gl.RED, gl.FLOAT, hy); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); full(heapP, T.main, { A: T.heap.ts[0], B: T.heap.ts[1], E: T.heap.ts[2], Y: YT, S: T.bg.t, W: [W, H], melt, t: t % 1000, heat }); gl.disable(gl.BLEND);
    },
    end(s) {
      full(blur, T.a, { s: T.main.t, d: [1 / T.a.w, 0], cut: .8 }); full(blur, T.b, { s: T.a.t, d: [0, 1 / T.a.h], cut: 0 }); full(blur, T.c, { s: T.b.t, d: [1 / T.c.w, 0], cut: 0 }); full(blur, T.d, { s: T.c.t, d: [0, 1 / T.c.h], cut: 0 });
      full(grade, null, { s: T.main.t, b1: T.b.t, b2: T.d.t, t: s.t % 10, shade: s.shade, zoom: s.zoom, shake: [s.sx / W, s.sy / H], W: [W, H], wave: { vec: 4, v: s.wave } });
    },
    finish() { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); },
  };
  return D;
};
