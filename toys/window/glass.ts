import { compile, use, type GL, type Program } from '../../src/draw/gl.ts';
import { LIBRARY } from '../../src/draw/shaders/library.ts';
import { SKIRTING } from '../../src/draw/shaders/room.ts';
import { WALL_Z } from '../../src/data/light.ts';
import { PLAY } from '../../src/data/room.ts';
import { middleOf, PANES, ROSE, tintOf } from './panes.ts';
import { CLICK, CLUNK, FIT, LEAVES } from './ways.ts';

const f = (n: number) => (n < 0 ? `(${n.toFixed(4)})` : n.toFixed(4)), N = PANES.length;
const VERTEX = `uniform vec4 box;out vec2 P;void main(){P=box.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*(box.zw-box.xy);gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

// `pane`: seconds since it was pressed or -1, which way it clicks home, how much light shows behind it while it is open, 1 to only fade in.
const PANE = `
in vec2 P;uniform vec4 pane[${N}],tint[${N}],spot[${N}];uniform float look;out vec4 o;
const float SA=.2588190,CA=.9659258;
float quat(vec2 p,float c,float r){p=abs(p);p=p.x>p.y?p:p.yx;return min(length(p-vec2(c,0.))-r,length(p)-c*1.12);}
// how far a place lies outside a pane. The same shapes as the openings in the game's room shader; y runs outward
float shape(float ring,vec2 q){float r=length(q);vec2 s=vec2(abs(q.x),q.y);
  if(ring<.5)return min(quat(q,.070,.052),max(r-.176,.013-quat(q,.070,.052)));
  if(ring>1.5)return length(q-vec2(0,.842))-.080;
  return min(max(max(s.x*CA-s.y*SA+.013,.206-r),s.y-.590),min(min(length(q-vec2(0,.655))-.070,length(q-vec2(0,.590))-.092),length(s-vec2(.075,.605))-.062));}
// the thin leads inside a pane, and which piece of it this is
float inner(float ring,vec2 q,out float bit){bit=0.;if(ring<.5){bit=step(0.,-quat(q,.070,.052))*2.;return 1.;}
  if(ring>1.5){float r=length(q-vec2(0,.842));bit=step(.042,r)*2.;vec2 c=abs(q-vec2(0,.842));return min(abs(r-.042),r>.042?min(c.x,c.y):1.);}
  float rib=abs(q.x),a=abs(q.y+.35*abs(q.x)-.40),b=abs(q.y-.30*abs(q.x)-.555);bit=step(0.,q.x)+2.*step(.40,q.y+.35*rib)+2.*step(.555,q.y-.30*rib);return min(min(a,b),q.y<.545?rib+max(0.,.27-q.y):1.);}
vec3 metal(vec2 n,vec3 al){vec3 at=vec3(P,${f(WALL_Z + 6)}),N=normalize(vec3(n,1.));return al*lightOn(at,N,.7)+shineOn(at,N,18.,.6)*.10;}
float ease(float t){t=clamp(t,0.,1.);return 1.-pow(1.-t,1.45);} // it is still moving when it meets the stop
void over(vec3 c,float a){o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
void main(){
  vec2 q=(P-vec2(${f(ROSE.x)},${f(ROSE.y)}))/${f(ROSE.r)};float px=1.2/(${f(ROSE.r)}*uPicture.z);o=vec4(0);
  for(int pass_=0;pass_<2;pass_++)for(int i=0;i<${N};i++){ // panes on the move pass over those that are home
    float age=pane[i].x,way=pane[i].y,ring=spot[i].z;vec2 dir=spot[i].xy,side=vec2(-dir.y,dir.x),mid=vec2(0,spot[i].w);bool going=age>=0.&&age<${f(CLICK)};
    if(going!=(pass_==1))continue;
    if(!going&&length(q-dir*mid.y)>(ring<.5?.2:ring<1.5?.32:.1))continue;
    if(age<0.){float g=pane[i].z;if(g<=0.)continue;float d=shape(ring,vec2(dot(q,side),dot(q,dir)));if(d<0.)o.rgb+=tint[i].rgb*g*(.30+.70*exp(d*26.))*smoothstep(0.,-.010,d);continue;}
    float moving=1.-pane[i].w,big=1.,show=1.;vec2 at=q-dir*mid.y;float t1=age/${f(CLUNK)},t2=(age-${f(CLUNK)})/${f(CLICK - CLUNK)};
    if(moving<.5)show=smoothstep(0.,${f(CLICK)},age);
    else if(way<.5||way>2.5){ // held up to the opening a little askew, wiggled into place, then pressed flush
      vec3 at_=way<.5?vec3(${FIT.jigsaw.map(f).join()}):vec3(${FIT.both.map(f).join()});
      float come=ease(age/at_.x),wig=clamp((age-at_.x)/(at_.y-at_.x),0.,1.),press=clamp((age-at_.z)/(${f(CLICK)}-at_.z),0.,1.),turn=.15*(age<at_.x?1.:exp(-2.6*wig)*cos(wig*9.6)*(1.-wig*wig));
      big=1.+.26*(1.-come)+.055*(1.-press*press);show=smoothstep(0.,.35,age/at_.x);at-=(side*.05+dir*.09)*(1.-come)+side*.010*(1.-wig);float c=cos(turn),s=sin(turn);at=mat2(c,-s,s,c)*at;
    }else if(way<1.5){ // it comes up to the opening askew, then turns like a key
      float k=ease(t1);big=1.+.55*(1.-k)+.05*(1.-step(1.,t2));show=smoothstep(0.,.5,t1);float turn=-1.15*(1.-smoothstep(0.,1.,t2)),c=cos(turn),s=sin(turn);at=mat2(c,-s,s,c)*at;
    }else show=smoothstep(0.,.10,age);
    at/=big;at+=dir*mid.y;vec2 l=vec2(dot(at,side),dot(at,dir));
    float d=shape(ring,l)*big;if(moving>.5&&age<${f(CLICK)}&&(way<1.5||way>2.5)){float shade=smoothstep(.05,0.,shape(ring,l+vec2(-.012,.012)))*.55*show;over(vec3(0),shade);}
    if(d>.05)continue;
    float e=.003;vec2 g=vec2(shape(ring,l+vec2(e,0))-shape(ring,l-vec2(e,0)),shape(ring,l+vec2(0,e))-shape(ring,l-vec2(0,e)))/(2.*e);vec2 n=side*g.x+dir*g.y;
    float bit,thin=inner(ring,l,bit),seat=1.,rim=.014;
    if(moving>.5&&way>1.5){ // leaves of lead swing in one after another, and draw back to the rim together
      vec2 m=l-mid;float a=fract(atan(m.x,m.y)/6.2831853+1.),k=floor(a*${f(LEAVES)}),in_=way>2.5?smoothstep(0.,.09,age-${f(FIT.both[1])}-k*.014):smoothstep(0.,.13,age-k*${f((CLUNK - 0.12) / LEAVES)});if(way>2.5)t2=(age-${f(FIT.both[1] + 0.17)})/${f(CLICK - FIT.both[1] - 0.17)};
      float reach=(way>2.5?.030:ring>1.5?.052:.074)*(1.-smoothstep(0.,1.,t2))+rim;rim=mix(way>2.5?.014:-.02,reach,in_);seat=way>2.5?1.:smoothstep(0.,1.,t2);
      float swirl=fract(a*${f(LEAVES)});rim*=mix(1.,way>2.5?.86+.28*swirl:.55+.9*swirl,(1.-clamp(t2,0.,1.))*in_);
    }
    float in_=smoothstep(px,-px,d);vec2 w=l*vec2(1.,.8)+float(i)*3.7;
    float ring_=age-${f(CLICK)},flash=ring_>0.?exp(-ring_*2.6):0.,power=mix(.14,.62,look)*mix(.30,1.,seat)*(ring_>0.?1.:.42)+1.5*flash;
    vec3 c=pow(tint[i].rgb,vec3(1.-.12*bit+.12))*(.55+.75*fbm(w*7.))*(.86+.10*bit)*power;c+=tint[i].rgb*.35*power*exp(d*30.);
    c+=shineOn(vec3(P,${f(WALL_Z)}),normalize(vec3((vec2(fbm(w*9.),fbm(w*9.+5.))-.5)*.5,1.)),40.,.6)*.05;
    c*=1.-.75*smoothstep(.55,.72,ns(w*46.))*smoothstep(.72,.55,ns(w*46.))*.4;
    float lead=smoothstep(-rim-px,-rim+px,d),vein=smoothstep(.0052+px,.0052-px,thin)*seat;
    vec3 m=metal(n*(lead>0.?clamp((d+rim*.5)/rim*2.4,-1.6,1.6):0.)+vec2(.2,-.3),vec3(.105,.10,.105)*(.7+.6*fbm(l*40.)));
    c=mix(c,m,max(lead,vein));over(c,in_*show);
  }
  if(o.a<=0.&&o.r+o.g+o.b<=0.)discard;}`;

// what the panes throw on the flagstones. It multiplies the floor, so the stones keep their joints
const FLOOR = `
in vec2 P;uniform vec4 pane[${N}],tint[${N}],spot[${N}];uniform float look;out vec4 o;
void main(){float z=(P.y-${f(SKIRTING)})/${f(PLAY.height - SKIRTING)};vec3 c=vec3(0);
  for(int i=0;i<${N};i++){float t=pane[i].x-${f(CLICK)};if(t<0.)continue;vec2 m=spot[i].xy*spot[i].w;float fall=1.-exp(-t*5.),deep=.09+.13*(1.-m.y);
    vec2 at=vec2(${f(ROSE.x)}+m.x*${f(ROSE.r * 1.75)}*(1.+.35*z),deep*mix(.25,1.,fall)),d=(vec2(P.x,z)-at)/vec2(spot[i].z>1.5?85.:125.,spot[i].z>1.5?.09:.12);
    c+=tint[i].rgb*exp(-dot(d,d)*1.3)*fall*(mix(2.5,11.,look)+26.*exp(-t*1.8));}
  o=vec4(c*smoothstep(0.,.05,z)*(.8+.4*fbm(P*.02)),0);}`;

/** The panes in the window, and their colour on the floor. */
export class Panes {
  private gl: GL;
  private pane: Program;
  private floor: Program;
  private tint = new Float32Array(PANES.flatMap(p => [...tintOf(p), 1]));
  private spot = new Float32Array(PANES.flatMap(p => { const [x, y] = middleOf(p), r = Math.hypot(x, y); return r ? [x / r, y / r, p.ring, r] : [0, -1, 0, 0]; }));

  constructor(gl: GL) {
    this.gl = gl;
    this.pane = compile(gl, LIBRARY, VERTEX, PANE);
    this.floor = compile(gl, LIBRARY, VERTEX, FLOOR);
  }

  /** `state` has four numbers a pane. `look` is 1 close up and 0 from the room, where the panes stay dim. */
  draw(state: Float32Array, look: number): void {
    const { gl } = this, all = { pane: state, tint: this.tint, spot: this.spot, look }, reach = ROSE.r * 1.95;
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.DST_COLOR, gl.ONE);
    use(gl, this.floor, { ...all, box: [0, SKIRTING, PLAY.width, PLAY.height] });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(gl, this.pane, { ...all, box: [ROSE.x - reach, ROSE.y - ROSE.r * 1.1, ROSE.x + reach, ROSE.y + ROSE.r * 1.1] });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
