// WebGL2. The room is painted once into two textures: what cold daylight shows and what the furnace shows. The rose window
// is its own texture, redrawn while its pieces are being set. Each frame puts those together, then every vessel is shaded per pixel as a
// spun profile with real wall thickness: it bends the picture behind it, absorbs by path length, and mirrors one window.
// Shards are cut from the same profiles and keep their curve. Settled shards go into the heap once, as colour + slope.
window.makeDraw = canvas => {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null; gl.getExtension('OES_texture_float_linear');
  const { PROFILES, NAMES, PANES } = window.Cullet, ROW = Object.fromEntries(NAMES.map((n, i) => [n, i])), ROWS = NAMES.length;
  const LIB = `
    float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    const vec3 COLD=vec3(.62,.76,1.),WARM=vec3(1.,.42,.12);
    vec3 hue(float h){return h<.5?vec3(.78,.035,.06):h<1.5?vec3(.93,.45,.04):h<2.5?vec3(.06,.58,.24):h<3.5?vec3(.06,.17,.80):h<4.5?vec3(.80,.87,.93):vec3(.84,.95,.97);} // then silver, then water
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
  const room = prog(FULL, `in vec2 v;uniform vec2 W;uniform vec3 R;uniform float soil;layout(location=0)out vec4 A;layout(location=1)out vec4 B;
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
      }else if(soil>.5){ // wet earth and stones, for under water
        float z=(p.y-fy)/(W.y-fy),dz=1./(.28+z);vec2 g=vec2((p.x-W.x*.5)/W.y*dz*3.1,dz*3.5);float a=fbm(g*5.),b=fbm(g*5.+vec2(.06,.10));
        vec2 s=g*9.,i=floor(s),f=fract(s)-.5-(vec2(h1(i),h1(i+4.))-.5)*.5;float st=smoothstep(.34,.22,length(f*vec2(1.,1.3)))*step(.72,h1(i+8.));
        vec3 base=mix(vec3(.13,.095,.06)*(.45+1.1*a+(a-b)*3.),vec3(.20,.19,.17)*(.5+.8*h1(i+2.))*(1.-f.y),st);cold=base*COLD*(.35+.4*z);warm=base*vec3(1.,.5,.2)*1.1*exp(-pow(abs(p.x/W.x-.5)*2.,2.));al=.05;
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

  // ---- the rose window: a centre, twelve petals and the ring over them, all openings cut in stone. Leaded glass is set into them pane by pane.
  // alpha: 0 outside, .5 stone, lead or open sky, 1 glass with daylight behind it
  const rose = prog(FULL, `in vec2 v;uniform float lit[${PANES}];uniform vec4 fly;uniform float t;out vec4 o;
    const float A=.5235988,SA=.2588190,CA=.9659258;
    float quat(vec2 p,float c,float r){p=abs(p);p=p.x>p.y?p:p.yx;return min(length(p-vec2(c,0.))-r,length(p)-c*1.12);}
    float OP,LD,H,ID,PN;vec2 PC; // to the opening's edge (inside < 0), to the nearest lead, hue, piece, pane, the pane's middle
    void take(float d,float lead,float hu,float id,float pn,vec2 c){if(d<OP){OP=d;LD=lead;H=mod(hu,4.);ID=id;PN=pn;PC=c;}}
    void map(vec2 p){
      float r=length(p),an=atan(p.x,-p.y),w=floor(an/A+.5),a=an-w*A;w=mod(w+12.,12.);vec2 q=vec2(sin(a),cos(a))*r,s=vec2(abs(q.x),q.y);float sd=q.x<0.?0.:1.,wa=w*A,mh=mod(w,4.);vec2 dir=vec2(sin(wa),-cos(wa));OP=9.;
      if(r<.19){float ce=quat(p,.070,.052);take(ce,abs(length(p)-.034),length(p)<.034?0.:1.,length(p)<.034?1.:2.+floor((an+.785)/1.5708),24.,vec2(0));take(max(r-.176,.013-ce),9.,3.,8.+floor(an/1.5708),24.,vec2(0));return;}
      // a petal: a lancet with a three-lobed head
      float pe=min(max(max(s.x*CA-s.y*SA+.013,.206-r),s.y-.590),min(min(length(q-vec2(0,.655))-.070,length(q-vec2(0,.590))-.092),length(s-vec2(.075,.605))-.062));
      {float ch=s.y-s.x*.75,k=r<.335?0.:ch<.470?1.:ch<.575?2.:3.,l=abs(r-.335);if(r>.335){l=min(l,min(abs(ch-.470),abs(ch-.575))*.8);if(ch<.575)l=min(l,s.x);}take(pe,l,k<.5?mh+2.:mh+(k>2.5?1.:0.),20.+k*2.+(k>.5&&k<2.5?sd:0.),w,dir*.46);}
      if(r>.59){
        float outer=12.+w;vec2 c=q-vec2(0,.842);float ro=length(c)-.080,lc=length(c);take(ro,abs(lc-.046),lc<.046?mh+3.:mh+1.,lc<.046?30.:31.,outer,dir*.84);
        vec2 b=s-vec2(SA,CA)*.815;b=vec2(b.x*CA-b.y*SA,b.x*SA+b.y*CA);float qu=quat(b,.035,.034),lb=length(b),own=sd>.5?w:mod(w+11.,12.);take(qu,abs(lb-.021),lb<.021?1.:mod(own,2.)<.5?0.:2.,lb<.021?32.:33.,12.+own,dir*.84);
        take(max(max(r-.952,.60-r),.018-min(min(ro,qu),pe)),min(s.x,abs(r-.922)),r>.922?mh+sd*2.:mh+2.+sd,34.+sd+(r>.922?2.:r<.75?4.:0.),outer,dir*.84);
      }
    }
    vec3 tint(float h){return h<.5?vec3(.80,.045,.050):h<1.5?vec3(.97,.56,.10):h<2.5?vec3(.05,.50,.22):vec3(.055,.20,.80);}
    // hand-made glass: wavy, streaked, seeded, thicker toward one side. on = how much daylight has come through
    vec3 pane(vec2 p,float on,float front){
      float seed=ID*3.7+PN*11.3,sa=sin(seed),ca=cos(seed);vec2 g=mat2(ca,sa,-sa,ca)*p;vec2 wv=vec2(fbm(g*8.+seed),fbm(g*8.+seed+19.))-.5;
      float reed=fbm(vec2(g.x*7.,g.y*46.)+wv*5.+seed),cloud=fbm(g*5.+wv*1.6+seed*2.),slope=.5+dot(p-PC,vec2(sa,ca))*2.6;
      vec3 c=tint(H);c=mix(c,c.gbr,.16*(h1(vec2(seed,5.))-.35));c=mix(c,vec3(1.,.93,.80),.22*step(.80,h1(vec2(seed,8.))));
      float thick=.78+.55*slope+.95*(cloud-.40)+.80*(reed-.45)+.40*(h1(vec2(seed,2.))-.5);vec3 T=pow(c,vec3(clamp(thick,.50,2.1)));
      float bub=0.;for(int k=0;k<2;k++){float f=k==0?34.:71.;vec2 b=g*f*vec2(1.,.62)+wv*2.,i=floor(b),e=fract(b)-.5-(vec2(h1(i),h1(i+4.))-.5)*.5;float R=.07+.15*h1(i+9.),d=length(e)/R;if(h1(i+2.)>.74&&d<1.2)bub+=(smoothstep(1.2,.95,d)*smoothstep(.62,.9,d)*-.45+smoothstep(.45,.0,length(e/R-vec2(.25,.3)))*.75);}
      float back=.62+.75*smoothstep(.25,.75,fbm(p*2.2+wv*.25+3.))+.35*exp(-dot(p+vec2(.1,.35),p+vec2(.1,.35))*1.8); // sky and cloud, bent by the glass
      float edge=min(LD,-OP),grime=mix(.30,1.,smoothstep(.004,.030,edge+(cloud-.5)*.012));
      float wire=pow(1.-abs(reed*2.-1.),14.);
      vec3 l=T*back*grime*(1.+bub)*1.80+T*wire*.20+tint(H)*.05;
      vec3 d=c*(.030+.050*cloud)+COLD*(.012+.05*pow(max(0.,cloud+wv.x*1.4-.30),2.)*4.)*grime; // before its light: only what the room gives it
      return mix(d,l*(1.+front*.9),on);}
    float line(float d,float w){return smoothstep(w+.0016,w-.0010,d);}
    void main(){
      vec2 p=vec2(v.x-.5,.5-v.y)*2.3;float r=length(p);if(r>1.12){o=vec4(0);return;}
      vec2 E=vec2(.0035,0);map(p+E.xy);float ox=OP,lx=LD;map(p+E.yx);float oy=OP,ly=LD;map(p);vec2 g=vec2(ox-OP,oy-OP)/E.x,lg=vec2(lx-LD,ly-LD)/E.x;
      int I=int(PN+.5);float L=lit[I],tr=0.;vec3 Lt=normalize(vec3(-.5,-.70,.55)),col;
      if(OP<-.0075){
        float edge=-OP;
        if(L>0.){
          float k=clamp(length(p-PC)*2.1+(fbm(p*9.)-.5)*.5,0.,1.),q=L*1.45,on=smoothstep(k,k+.30,q),front=exp(-pow((q-k-.2)*4.,2.))*step(L,.999)+max(0.,1.-abs(L-.8)*5.)*.25;
          col=pane(p,on,front);col*=mix(.55,1.,smoothstep(.0,.030,edge-.0075+dot(g,vec2(.5,.7))*-.010));tr=on;
          float le=line(LD,.0062);if(le>0.){float x=clamp(LD/.0062,0.,1.);vec3 N=normalize(vec3(lg*x*1.2+(vec2(ns(p*70.),ns(p*70.+7.))-.5)*.5,1.));float df=max(0.,dot(N,Lt));vec3 le_=vec3(.050,.050,.054)*(.35+1.1*df)+COLD*.16*pow(df,14.)*(.4+.6*ns(p*40.));col=mix(col,le_+tint(H)*on*.018,le);tr*=1.-le;}
        }else{ // nothing in it yet: the night outside
          float m=fbm(p*2.6+vec2(4.,1.)),up=clamp(.5-p.y*.5,0.,1.);col=mix(vec3(.036,.050,.092),vec3(.013,.021,.055),up)+vec3(.050,.062,.090)*smoothstep(.42,.75,m)*(.4+.9*exp(-dot(p-vec2(.45,-.5),p-vec2(.45,-.5))*2.));
          vec2 b=p*34.,i=floor(b),e=fract(b)-.5-(vec2(h1(i),h1(i+3.))-.5)*.7;col+=vec3(.75,.85,1.)*step(.86,h1(i+6.))*exp(-dot(e,e)*260.)*(.15+.7*h1(i+8.))*(1.-smoothstep(.45,.65,m));
          col*=mix(.35,1.,smoothstep(.0,.030,edge-.0075+dot(g,vec2(.5,.7))*-.012));
        }
      }else{ // stone: a round moulding, falling away into the depth of the opening
        float dep=smoothstep(.002,-.0075,OP),bev=1.-smoothstep(.0,.0135,OP),ring=smoothstep(.995,1.,r);
        vec2 gr=(vec2(fbm(p*42.),fbm(p*42.+9.))-.5);vec3 N=normalize(vec3(-g*bev*mix(1.25,2.6,dep)+gr*.8,1.));float block=1.;
        if(r>1.){float k=atan(p.x,-p.y)/6.2831853*28.,f=min(fract(k),1.-fract(k))*.225,e=min(f,min(r-1.,1.12-r));vec2 n=p/r;float bv=smoothstep(.035,0.,r-1.)-smoothstep(.028,0.,1.12-r);N=normalize(vec3(-n*bv*1.1+gr*.8,.9));block=mix(.22,1.,smoothstep(0.,.010,e-ns(p*60.)*.004))*(.72+.5*h1(vec2(floor(k),1.)));}
        else if(OP>.05)N=normalize(vec3(gr*.8,1.));
        vec3 st=vec3(.23,.21,.19)*(.45+.95*fbm(p*17.))*block;float df=max(0.,dot(N,Lt));
        col=st*COLD*(.10+.95*df)+st*vec3(1.,.48,.20)*(.05+.55*max(0.,N.y))*smoothstep(-.6,1.1,p.y);col*=mix(1.,.42,dep);
        if(r>.952&&r<1.)col*=.45+.55*smoothstep(1.,.965,r);
        float near=exp(-max(OP,0.)/.020);col+=tint(H)*smoothstep(.2,1.,L)*near*(.030+.16*dep+.05*bev)*(.5+fbm(p*30.));
      }
      // the pane on its way in: dark glass, its shadow under it
      if(fly.x>-.5){
        int F=int(fly.x+.5);map(p);vec2 c=fly.x<11.5?vec2(sin(fly.x*A),-cos(fly.x*A))*.46:fly.x<23.5?vec2(sin((fly.x-12.)*A),-cos((fly.x-12.)*A))*.84:vec2(0);float s=fly.w;
        vec2 u=(p-c-fly.yz)/s+c;map(u-vec2(.02,.03)*(s-1.)*9.);if(int(PN+.5)==F)col*=1.-.65*smoothstep(.0,-.03,OP);
        map(u);if(int(PN+.5)==F&&OP<-.003){vec3 gl0=pane(u,.10,0.);gl0=mix(gl0*1.7,vec3(.075,.075,.082)*(.6+.8*ns(u*60.)),max(line(LD,.0062),line(-OP,.0085)));gl0+=tint(H)*.03+COLD*.05*smoothstep(.02,.0,abs(dot(u-c,vec2(.8,.6))-.10+(s-1.)*1.2));col=gl0;tr=0.;}
      }
      o=vec4(col,.5+.5*tr);}`);

  // ---- room + window, put together once whenever a pane or the size changes: cold and stone, warm, and daylight through the glass.
  // The beams and the light on the floor go into a small texture of their own. A frame only weighs and adds the four.
  const WIN = `vec4 win(vec2 p,float l){vec2 q=(p-R.xy)/R.z/2.3+.5;return textureLod(N,vec2(q.x,1.-q.y),l);}float lets(float a){return smoothstep(.5,1.,a);}`;
  const bake = prog(FULL, `in vec2 v;uniform sampler2D A,B,N;uniform vec2 W;uniform vec3 R;layout(location=0)out vec4 a;layout(location=1)out vec4 b;layout(location=2)out vec4 c;${WIN}
    void main(){vec2 p=vec2(v.x,1.-v.y)*W;vec4 w=win(p,0.);float m=smoothstep(0.,.5,w.a),l=lets(w.a),sl=(p.x-W.x*.05)-p.y*.75;
      vec3 air=COLD*.030*smoothstep(-60.,40.,sl)*smoothstep(300.,170.,sl)*exp(-p.y/W.y*1.8)*(.55+.7*fbm(p*.006));
      a=vec4(mix(texture(A,v).rgb,w.rgb*(1.-l)*.80,m)+air,1);b=vec4(texture(B,v).rgb*(1.-m),1);c=vec4(w.rgb*l*m*1.12,1);}`);
  const beams = prog(FULL, `in vec2 v;uniform sampler2D A,N;uniform vec2 W;uniform vec3 R;out vec4 o;${WIN}
    void main(){vec2 p=vec2(v.x,1.-v.y)*W,sun=R.xy+vec2(-.42,-1.05)*R.z,dv=(sun-p)*.728/40.;vec3 ray=vec3(0);
      for(int i=0;i<40;i++){vec4 x=win(p+dv*(float(i)+.5),3.6);ray+=x.rgb*lets(x.a)*(1.-float(i)/43.);}
      ray*=(.55+.7*fbm(p*.006))/40.*step(0.,p.y-R.y+R.z*.9);vec3 c=ray*.95*(.25+.75*smoothstep(R.z*.9,R.z*1.15,length(p-R.xy)));
      float fy=W.y*.80;if(p.y>fy){float z=(p.y-fy)/(W.y-fy);vec2 q=vec2((p.x-R.x-(.22+.34*z)*R.z)/(1.28+.55*z),(z-.5)*2.15*R.z);vec4 x=win(R.xy+q,3.2),x2=win(R.xy+q,4.6);c+=mix(x.rgb*lets(x.a),x2.rgb*lets(x2.a),.4)*smoothstep(1.02,.86,length(q)/R.z)*texture(A,v).a*1.2;}
      o=vec4(c,1);}`);
  const comp = prog(FULL, `in vec2 v;uniform sampler2D A,B,C,E;uniform float t,heat,glow,dawn,shop;out vec4 o;
    void main(){float fl=.90+.06*sin(t*11.)+.05*sin(t*6.7+1.),day=1.+.20*sin(v.x*4.-t*.11)*sin(v.y*3.+t*.067+1.),far=(1.-shop)*(1.-dawn);
      vec3 l=texture(C,v).rgb;l=mix(l,vec3(dot(l,vec3(.33)))*vec3(.62,.74,1.),far*.34);
      o=vec4(texture(A,v).rgb*(.88+.22*shop+.35*dawn)+texture(B,v).rgb*(.95+heat*1.6)*fl*(1.-.55*shop-.25*dawn)+(l+texture(E,v).rgb*(1.+.8*dawn+.7*shop))*glow*day,1);}`);
  // the room behind the glass, a little out of focus
  const soft = prog(FULL, `in vec2 v;uniform sampler2D S;uniform float k;uniform vec2 px;out vec4 o;void main(){if(k<.02){o=vec4(texture(S,v).rgb,0);return;}vec3 c=vec3(0);for(int i=0;i<13;i++){float a=float(i)*2.3999,r=sqrt(float(i)/13.)*5.*k;c+=textureLod(S,v+vec2(cos(a),sin(a))*r*px,1.2*k).rgb;}o=vec4(c/13.,0);}`); // alpha stays 0 where only the room is: the water needs to know what stands before it

  // ---- the water: one plane from the wall's foot to the eye. It mirrors the room about the wall's foot and the glass about its own
  // waterline, and shows what is under it bent and dimmed. ring = x, radius, height, foam
  const pond = prog(FULL, `in vec2 v;uniform sampler2D S,B,Y;uniform vec2 W;uniform float wl,lean,t,lvl;uniform int rings;uniform vec4 ring[12];out vec4 o;
    vec2 uv(vec2 p){return vec2(p.x,W.y-p.y)/W;}
    vec2 gr(vec2 p){float a=ns(p);return vec2(ns(p+vec2(.3,0))-a,ns(p+vec2(0,.3))-a)*3.3;}
    void main(){
      vec2 p=vec2(v.x,1.-v.y)*W;float fy=W.y*.80;vec4 me=texture(S,v);if(p.y<fy){discard;}
      float hc=texture(Y,vec2(v.x,.5)).r,he=texture(Y,vec2(v.x+12./W.x,.5)).r,w=wl-hc-lean*.10*(p.x-W.x*.5),z=(p.y-fy)/(W.y-fy),dz=1./(.28+z),under=p.y-w;
      vec2 g=vec2((p.x-W.x*.5)/W.y*dz*3.1,dz*2.6),n=gr(g*vec2(2.6,5.)+vec2(t*.10,t*.22))*.34+gr(g*vec2(7.,13.)-vec2(t*.21,-t*.3))*.16;n*=.5+.5*z;float foam=0.;
      n.x+=(hc-he)*.05*exp(-abs(under)/46.);
      for(int i=0;i<rings;i++){vec2 d=vec2(p.x-ring[i].x,under*(under<0.?4.6:2.9));float l=length(d),wd=20.+ring[i].y*.09,k=(l-ring[i].y)/wd;if(k>2.6)continue;
        n+=d/max(l,8.)*cos(k*3.6)*exp(-k*k*.55)*ring[i].z*1.5+(k<0.?d/max(l,8.)*sin(l*.16-t*16.)*ring[i].z*.22:vec2(0));
        if(ring[i].w>.01){float f=ns(vec2(d.x*.030,d.y*.030)+ring[i].x)*.6+ns(vec2(d.x*.085,d.y*.085)+t*.5)*.5;foam+=ring[i].w*(smoothstep(.62-.25*ring[i].w,.95,f+.22*exp(-k*k*2.))*smoothstep(.6,-.3,k));}}
      vec2 off=n*vec2(46.,80.)*(.35+z);
      vec2 a=vec2(p.x+off.x,min(fy-2.,2.*fy-p.y*1.0-abs(off.y)*1.6));vec3 R=textureLod(B,uv(a),2.).rgb*.55+textureLod(B,uv(a+vec2(0,-34.)),3.4).rgb*.45;
      if(under>0.){vec4 c=texture(S,uv(vec2(p.x+off.x*.5,w-under*1.05+off.y*.35)));R=mix(R,c.rgb,c.a*.8);}
      float F=mix(.80,.30,sqrt(z))+.35*clamp(-n.y,-.4,1.),dep=max(0.,under)/(W.y-wl);
      vec2 rf=p+n*vec2(20.,16.);vec3 T=under<0.?textureLod(B,uv(rf),1.).rgb:texture(S,uv(vec2(rf.x,max(w+1.,rf.y)))).rgb;
      vec3 c=T*exp(-vec3(1.5,.70,.78)*(.55+dep*1.15))+R*F*vec3(.78,.93,1.)*1.15+vec3(.004,.010,.012);
      vec3 N=normalize(vec3(n*1.5,1.));c+=COLD*(pow(max(0.,dot(N,normalize(vec3(-.42,-.50,.76)))),46.)*.85)+vec3(1.,.5,.18)*pow(max(0.,dot(N,normalize(vec3(.10,.62,.76)))),40.)*.42;
      c+=foam*(COLD*.42+vec3(1.,.55,.25)*.16);
      c*=.55+.45*smoothstep(0.,14.,p.y-fy);
      if(under<0.)c=mix(c,me.rgb,me.a);
      float line=exp(-under*under/3.5)*smoothstep(.2,.8,texture(S,uv(vec2(p.x,w-3.))).a);c+=line*(COLD*.24+vec3(1.,.6,.3)*.12);
      o=vec4(mix(me.rgb,c,lvl),1);}`);
  // what a plunge throws up: a flared cup of water with a torn rim, or the thin column that jumps up after it. Clear, so it bends what is behind
  const cup = prog(`uniform vec4 box;uniform vec2 W;out vec2 P;void main(){vec2 q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:0.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:0.);P=mix(box.xy,box.zw,q);gl_Position=vec4(P.x/W.x*2.-1.,1.-P.y/W.y*2.,0,1);}`,
    `in vec2 P;uniform sampler2D S;uniform vec2 W;uniform vec4 C,K;out vec4 o; // C = x, waterline, radius, height; K = age, seed, column, lean
    vec4 water(vec3 N,float th,float a){vec2 u=(P+N.xy*(12.+th*20.))/W;vec3 c=texture(S,vec2(u.x,1.-u.y)).rgb*mix(vec3(1.),vec3(.62,.84,.88),clamp(th,0.,1.));
      vec2 e=N.xy/max(N.z,.25)-vec2(-.55,-.35);c+=vec3(.9,1.,1.08)*exp(-dot(e*vec2(2.6,1.3),e*vec2(2.6,1.3))*2.)*(.62-.36*K.z);c+=COLD*pow(1.-clamp(N.z,0.,1.),2.)*.24+vec3(1.,.5,.2)*max(0.,N.y+.1)*.16;return vec4(c*a,a);}
    void main(){
      vec2 q=vec2(P.x-C.x,C.y-P.y);float ag=K.x,sd=K.y;q.x+=K.w*q.y*.5;
      if(K.z>.5){float h=q.y/C.w;if(h>1.||q.y<-6.)discard;float w=C.z*(.42+1.7*exp(-q.y/(C.z*1.5))+.16*sin(q.y*.10-ag*22.+sd)*(1.-ag))*(h>.80?sqrt(max(0.,1.-pow((h-.80)/.20,2.)))*1.25+.02:1.);q.x+=sin(q.y*.022+sd)*4.*h;float x=q.x/w;if(abs(x)>=1.)discard;
        o=water(normalize(vec3(x,-.15+.3*sin(q.y*.10-ag*22.+sd),sqrt(1.-x*x)+.05)),1.,smoothstep(1.,.8,abs(x))*smoothstep(1.,.85,ag));return;}
      vec4 sum=vec4(0);
      for(int s=0;s<2;s++){ // far side, then near
        float k=s==0?-.27:.27,h=max(0.,q.y),r=C.z,d=0.;for(int i=0;i<3;i++){r=C.z*(1.+.50*h*h/(C.w*C.w));d=r*r-q.x*q.x;h=q.y+k*sqrt(max(0.,d));}
        if(d<=0.||h<0.)continue;float sx=clamp(q.x/r,-1.,1.),an=s==0?3.1416-asin(sx):asin(sx);
        float tooth=.5+.5*sin(an*9.+sin(an*4.+sd*3.)*1.4+sd*7.),rim=C.w*(.42+.20*ns(vec2(an*2.3+sd*5.,sd))+.46*pow(tooth,2.2));if(h>rim)continue;
        float hole=ns(vec2(an*6.+sd,h*.045-ag*3.))*.65+ns(vec2(an*17.,h*.11+sd))*.35,open=smoothstep(ag*1.15-.30,ag*1.15-.18,hole+.25*(1.-h/C.w));
        float bead=exp(-pow((rim-h)/6.,2.)),st=cos(an*26.+sin(h*.03+sd)*2.)*.22+ (ns(vec2(an*11.,h*.03+sd))-.5)*.8;vec3 N=normalize(vec3(sx+st*.7,-.25-bead*.8,sqrt(1.-sx*sx)*.9+.15));
        float a=open*smoothstep(0.,3.,rim-h)*(.80+.2*bead)*smoothstep(1.,.72,ag);vec4 c=water(N,.35+bead*.6+st*.3,a);c.rgb+=(COLD*.30+vec3(1.,.55,.25)*.12)*(bead+.22)*a;sum=c+sum*(1.-c.a);}
      if(sum.a<.004)discard;o=sum;}`);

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
        if(pr.w>.5&&pr.w<1.5){float qx=ax-62.,qy=abs(l.y)-47.,q=max(qx,qy),gv=(q+14.)/3.2;vec2 gd=qx>qy?vec2(sign(l.x),0.):vec2(0.,sign(l.y));n=vec3(gd*(smoothstep(-9.,-1.,q)*1.3-gv*exp(-gv*gv)*1.1)+vec2(l.x/62.,l.y/47.)*.40,1.);nz=.85;cutl=exp(-gv*gv)*.22;}
        else if(pr.w>.5){float n8=min(pr.w,3.4),a=th*n8/1.5708*1.5+.5*step(1.,mod(l.y+200.,38.)/19.)*step(4.5,pr.w),fa=fract(a+.5)-.5;float aq=(a-fa)/n8*1.5708/1.5;float yb=pr.w>4.5?fract((l.y+200.)/19.)-.5:0.;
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
      if(m>14.5){ // a mirror in a gilt frame, seen a little from the side. L in px, K.y = struck, K.z = its turn
        vec2 h=vec2(59.,17.);float d=bx(L,h);if(d>1.)discard;float a=clamp(.5-d,0.,1.),ca=cos(K.z),sa=sin(K.z);vec2 q=abs(L)-vec2(52.,10.5);float in_=max(q.x,q.y);vec2 g=q.x>q.y?vec2(sign(L.x),0.):vec2(0.,sign(L.y));
        vec3 N=normalize(vec3(g*sin((in_-3.)*.9)*.9+(vec2(ns(L*.3),ns(L*.3+7.))-.5)*.4,1.));N.xy=mat2(ca,sa,-sa,ca)*N.xy;vec3 c=metal(N,vec3(.72,.46,.13)*(.7+.5*fbm(L*.2)),.9)*1.5;
        vec2 w=mat2(ca,sa,-sa,ca)*L;float s=(L.x+L.y*1.6)*.045;vec3 si=mix(vec3(.30,.38,.52),vec3(.72,.82,.95),smoothstep(-20.,14.,-w.y))*(.55+.25*sin(s*2.+1.))+vec3(1.)*exp(-pow((s+1.1)*3.2,2.))*.7+vec3(1.,.6,.3)*smoothstep(0.,40.,w.y)*.25;
        si*=.75+.25*smoothstep(0.,-4.,in_);c=mix(si,c,smoothstep(-.6,.6,in_));c+=vec3(1.,.62,.25)*K.y*(.35+1.4*step(in_,0.));o=vec4(c*a,a);return;}
      if(m>13.5){ // a steel spike, point at L.y=-1, turned by K.y; K.z = struck
        float w=(L.y+1.)*.5,x=L.x/max(w,.001);if(abs(x)>1.||w<.01)discard;float a=clamp((1.-abs(x))*w/max(fwidth(L.x),.001),0.,1.);vec3 N=normalize(vec3(x*.9,-.12,.75+.3*(1.-abs(x))));float ca=cos(K.y),sa=sin(K.y);N.xy=mat2(ca,sa,-sa,ca)*N.xy;
        vec3 al=vec3(.40,.40,.42)*(.55+.7*fbm(L*vec2(3.,7.)+P*.02));o=vec4((metal(N,al,.9)*1.35+vec3(1.,.7,.4)*K.z*.25)*a,a);return;}
      { // a glint: a hot point with thin rays
        float d=length(L);vec2 q=abs(L);float ray=smoothstep(.05,.0,q.x*(.35+q.y*2.))*(1.-q.y)+smoothstep(.05,.0,q.y*(.35+q.x*2.))*(1.-q.x);float g=pow(max(0.,1.-d),4.)*1.8+max(0.,ray)*.7*smoothstep(1.,.1,d);o=vec4(C.rgb*C.a*g,0);}
    }`, PA);
  const blur = prog(FULL, `in vec2 v;uniform sampler2D s;uniform vec2 d;uniform float cut;out vec4 o;
    void main(){vec3 c=vec3(0);float w[5]=float[](.227,.194,.121,.054,.016);
      for(int i=-4;i<=4;i++){vec3 x=min(texture(s,v+d*float(i)*1.35).rgb,vec3(5));if(cut>0.)x*=smoothstep(cut,cut+.8,max(x.r,max(x.g,x.b)));c+=x*w[abs(i)];}o=vec4(c,1);}`);
  const grade = prog(FULL, `in vec2 v;uniform sampler2D s,b1,b2;uniform float t,shade,zoom,tilt;uniform vec2 shake,W;uniform vec4 wave[4];out vec4 o;
    void main(){vec2 q=(v-.5)*W;float ct=cos(tilt),st=sin(tilt);q=vec2(q.x*ct-q.y*st,q.x*st+q.y*ct)/W*zoom+.5+shake;vec2 p=vec2(q.x,1.-q.y)*W;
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
  let stale = true, W = 1, H = 1, w = 1, h = 1, T = {}, R3 = [0, 0, 1];
  const into = T => { gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.f : null); gl.viewport(0, 0, T ? T.w : w, T ? T.h : h); };
  const use = (P, set) => { gl.useProgram(P.p); let i = 0; for (const k in set) { const x = set[k], l = P.u[k]; if (l === undefined) continue; if (x instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(l, i++); } else if (typeof x === 'number') gl.uniform1f(l, x); else if (x.vec) gl['uniform' + x.vec + 'fv'](l, x.v); else gl['uniform' + x.length + 'fv'](l, x); } };
  const full = (P, to, set) => { into(to); use(P, set); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  // profile table: outer radius, cavity radius, slope, facets
  const PT = gl.createTexture(); {
    const N = 880, d = new Float32Array(N * ROWS * 4);
    NAMES.forEach((k, j) => { const P = PROFILES[k]; for (let i = 0; i < N; i++) { const y = (i + .5) / N * 220 - 110, r = P.at(y), c = Math.max(0, Math.min(1, (P.foot - P.base - y) / 9)), ri = Math.max(0, r - P.wall) * Math.sqrt(1 - (1 - c) ** 2), o = (j * N + i) * 4; d[o] = r; d[o + 1] = ri; d[o + 2] = r ? (P.at(Math.min(P.foot, y + .4)) - P.at(Math.max(P.top, y - .4))) / .8 : 0; d[o + 3] = P.facet || 0; } });
    gl.bindTexture(gl.TEXTURE_2D, PT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, ROWS, 0, gl.RGBA, gl.FLOAT, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  const YT = gl.createTexture(), WT = gl.createTexture(); let earth = 0;
  const row = (T, d) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, d.length, 1, 0, gl.RED, gl.FLOAT, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); };
  const win = target(1536, 1536, true);

  const gv = (x, y, qx, qy, mx, my, rot, phi, th, s, hue, row, mode, seed, e, hurt) => { if (G.n >= G.max) return; const b = G.buf; let i = G.n++ * FL; b[i++] = x; b[i++] = y; b[i++] = qx; b[i++] = qy; b[i++] = mx; b[i++] = my; b[i++] = rot; b[i++] = phi; b[i++] = th; b[i++] = s; b[i++] = hue; b[i++] = row; b[i++] = mode; b[i++] = seed; b[i++] = e; b[i] = hurt; };
  const pv = (x, y, lx, ly, c, a, m, k1, k2) => { if (Q.n >= Q.max) return; const b = Q.buf; let i = Q.n++ * PF; b[i++] = x; b[i++] = y; b[i++] = lx; b[i++] = ly; b[i++] = c[0]; b[i++] = c[1]; b[i++] = c[2]; b[i++] = a; b[i++] = m; b[i++] = k1; b[i] = k2; };
  const D = {
    size(cw, ch, dpr, ww, wh) {
      W = ww; H = wh; w = canvas.width = Math.round(cw * dpr); h = canvas.height = Math.round(ch * dpr);
      for (const k in T) { T[k].ts.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(T[k].f); }
      T = { room: target(w, h, false, 2), mix: target(w, h, false, 3), beam: target(w >> 2, h >> 2), bg: target(w, h, true), main: target(w, h), copy: target(w, h), heap: target(w, h, false, 3), a: target(w >> 2, h >> 2), b: target(w >> 2, h >> 2), c: target(w >> 4, h >> 4), d: target(w >> 4, h >> 4) };
      R3 = [W / 2, H * .435, Math.min(H * .335, W * .42)];
      full(room, T.room, { W: [W, H], R: R3, soil: earth }); stale = true; return R3;
    },
    soil(on) { if (earth === +on) return; earth = +on; full(room, T.room, { W: [W, H], R: R3, soil: earth }); stale = true; },
    // lays the water over what is drawn so far. hs: height of the surface along the room
    pond(hs, wl, lean, t, lvl, rings) {
      const y0 = Math.max(0, Math.min(h, Math.round(h * (2 - 2 * wl / H) + 90 / H * h))); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.main.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.copy.f); gl.blitFramebuffer(0, 0, w, y0, 0, 0, w, y0, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      row(WT, hs); const v = new Float32Array(48); rings.forEach((r, i) => v.set(r, i * 4)); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, Math.ceil(h * .2) + 1); into(T.main); use(pond, { S: T.copy.t, B: T.bg.t, Y: WT, W: [W, H], wl, lean, t: t % 1000, lvl, ring: { vec: 4, v } }); gl.uniform1i(pond.u.rings, rings.length); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
    },
    // after glass(st, true): it looks through to the same picture
    cups(list) { if (!list.length) return; into(T.main); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(none); for (const c of list) { const r = c.k[2] ? c.c[2] * 3 : c.c[2] * 1.6; use(cup, { S: T.copy.t, W: [W, H], C: c.c, K: c.k, box: [c.c[0] - r - c.c[3] * .2, c.c[1] - c.c[3] - 4, c.c[0] + r + c.c[3] * .2, c.c[1] + (c.k[2] ? 6 : c.c[2] * .45)] }); gl.drawArrays(gl.TRIANGLES, 0, 6); } gl.disable(gl.BLEND); },
    window(lit, fly, t, boxes) { // only where panes are moving
      const set = { lit: { vec: 1, v: lit }, fly, t }; if (!boxes) full(rose, win, set); else { into(win); gl.enable(gl.SCISSOR_TEST); let x0 = 9, y0 = 9, x1 = -9, y1 = -9; for (const [x, y, r] of boxes) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); } const px = v => Math.round((Math.max(-1.15, Math.min(1.15, v)) / 2.3 + .5) * win.w); gl.scissor(px(x0), win.h - px(y1), Math.max(1, px(x1) - px(x0)), Math.max(1, px(y1) - px(y0))); full(rose, win, set); gl.disable(gl.SCISSOR_TEST); } mips(win); stale = true; },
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
    flame(x, y, s, id, rot = 0) { D.quad(x + Math.sin(rot) * s, y - Math.cos(rot) * s, s * .5, s, [1, 1, 1], 1, 5, id, 0, rot); },
    mirror(x, y, a, hit) { D.quad(x, y, 61, 19, [1, 1, 1], 1, 15, hit, a, a, 61, 19); },
    crumb(x, y, r, c, a, rot) { D.quad(x, y, r, r, c, a, 6, 0, 0, rot); },
    ball(x, y, r) { D.quad(x, y, r, r, [1, 1, 1], 1, 2, r); },
    spike(x, y, w, l, rot = 0, hit = 0) { D.quad(x, y, w, l, [1, 1, 1], 1, 14, rot, hit, rot); },
    disc(m, x, y, r, k1 = 0, a = 1, c = [1, 1, 1]) { D.quad(x, y, r, r, c, a, m, k1); },
    anvil(x, y, s, hit) { D.quad(x, y, 74 * s, 32 * s, [1, 1, 1], 1, 9, hit, 0, 0, 74, 32); },
    ribbon(x0, y0, x1, y1, r0, r1, l0, l1, k0, k1, t, a) { const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { const q = j ? r1 : r0; pv((j ? x1 : x0) + nx * q * i, (j ? y1 : y0) + ny * q * i, i, j ? l1 : l0, [1, 1, 1], a, 10, (k0 + k1) / 2, t); } },
    head(x, y, hw, hh, rot, k = 1) { D.quad(x, y, (hw + 2) * k, (hh + 2) * k, [rot, 0, 0], 1, 1, hw, hh, rot, hw + 2, hh + 2); },
    bar(x0, y0, x1, y1, r, c, kind = 0) { const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, an = Math.atan2(ny, nx), k = 1 + 1 / r; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) pv(x0 + (x1 - x0) * j + nx * r * i * k, y0 + (y1 - y0) * j + ny * r * i * k, i * k, j * L, c, 1, 0, an, kind); },
    layHeap() { into(T.heap); use(lay, { W: [W, H], F: PT }); draw(G); },
    begin(s, lights) {
      if (stale) { const I = { A: T.room.ts[0], B: T.room.ts[1], N: win.t, W: [W, H], R: R3 }; full(bake, T.mix, I); full(beams, T.beam, I); stale = false; }
      full(comp, T.bg, { A: T.mix.ts[0], B: T.mix.ts[1], C: T.mix.ts[2], E: T.beam.t, t: s.t % 1000, heat: s.heat, glow: s.glow, dawn: s.dawn, shop: s.shop });
      if (lights) { lights(); into(T.bg); use(prop, { W: [W, H], t: s.flick }); draw(Q); } mips(T.bg);
      full(soft, T.main, { S: T.bg.t, k: s.soft, px: [1 / w * w / W, 1 / h * h / H] });
    },
    props(t) { into(T.main); use(prop, { W: [W, H], t }); draw(Q); },
    // vessels look through to the room; loose shards look through to everything drawn so far
    glass(s, all, copy = false) {
      if (!G.n && !copy) return; if (all) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.main.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.copy.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      into(T.main); use(glass, { W: [W, H], F: PT, S: all ? T.copy.t : T.bg.t, t: s.t % 1000, heat: s.heat, lod: all ? 0 : 1.1 }); draw(G);
    },
    heap(hy, melt, t, heat) {
      row(YT, hy);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); full(heapP, T.main, { A: T.heap.ts[0], B: T.heap.ts[1], E: T.heap.ts[2], Y: YT, S: T.bg.t, W: [W, H], melt, t: t % 1000, heat }); gl.disable(gl.BLEND);
    },
    end(s) {
      full(blur, T.a, { s: T.main.t, d: [1 / T.a.w, 0], cut: .8 }); full(blur, T.b, { s: T.a.t, d: [0, 1 / T.a.h], cut: 0 }); full(blur, T.c, { s: T.b.t, d: [1 / T.c.w, 0], cut: 0 }); full(blur, T.d, { s: T.c.t, d: [0, 1 / T.c.h], cut: 0 });
      full(grade, null, { s: T.main.t, b1: T.b.t, b2: T.d.t, t: s.t % 10, shade: s.shade, zoom: s.zoom, tilt: s.tilt, shake: [s.sx / W, s.sy / H], W: [W, H], wave: { vec: 4, v: s.wave } });
    },
    // GPU time of whole frames, read back a few frames later
    timer() { const x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!x) return null; const wait = []; let q = null; return { start() { if (wait.length < 6) gl.beginQuery(x.TIME_ELAPSED_EXT, q = gl.createQuery()); }, stop(out) { if (q) { gl.endQuery(x.TIME_ELAPSED_EXT); wait.push(q); q = null; } const bad = gl.getParameter(x.GPU_DISJOINT_EXT); while (wait.length && gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)) { const r = wait.shift(); if (!bad) out(gl.getQueryParameter(r, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(r); } } }; },
    finish() { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); },
  };
  return D;
};
