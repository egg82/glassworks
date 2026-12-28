import { compile, use, type GL, type Program } from '../../src/draw/gl.ts';
import { LIBRARY } from '../../src/draw/shaders/library.ts';
import { SKIRTING } from '../../src/draw/shaders/room.ts';
import { WALL_Z } from '../../src/data/light.ts';
import { PLAY } from '../../src/data/room.ts';
import { middleOf, PANES, ROSE, tintOf } from './panes.ts';
import { ENDS } from './ways.ts';

const f = (n: number) => (n < 0 ? `(${n.toFixed(4)})` : n.toFixed(4)), N = PANES.length;
const VERTEX = `uniform vec4 box;out vec2 P;void main(){P=box.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*(box.zw-box.xy);gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/** What a pane is made of, for whatever draws one or a piece of one. */
export const GLASS = `
in vec2 P;uniform vec4 tint[${N}],spot[${N}];uniform float look;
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
// the glass at a place in a pane that lies flat, and how far that place is from a thin lead
vec3 glassAt(int i,vec2 l,float d,float power,out float thin){
  float bit;thin=inner(spot[i].z,l,bit);vec2 w=l*vec2(1.,.8)+float(i)*3.7;
  vec3 c=pow(tint[i].rgb,vec3(1.-.12*bit+.12))*(.55+.75*fbm(w*7.))*(.86+.10*bit)*power;c+=tint[i].rgb*.35*power*exp(d*30.);
  c+=shineOn(vec3(P,${f(WALL_Z)}),normalize(vec3((vec2(fbm(w*9.),fbm(w*9.+5.))-.5)*.5,1.)),40.,.6)*.05;
  return c*(1.-.75*smoothstep(.55,.72,ns(w*46.))*smoothstep(.72,.55,ns(w*46.))*.4);}
// how much of a place is lead, and the lead there. lean: how far it tips to the light
float leadAt(float d,float thin,float px){return max(smoothstep(-.014-px,-.014+px,d),smoothstep(.0052+px,.0052-px,thin));}
vec3 leadOf(float ring,vec2 l,float d,vec2 dir,vec2 lean,float px){
  float e=.003;vec2 g=vec2(shape(ring,l+vec2(e,0))-shape(ring,l-vec2(e,0)),shape(ring,l+vec2(0,e))-shape(ring,l-vec2(0,e)))/(2.*e),n=vec2(-dir.y,dir.x)*g.x+dir*g.y;
  return metal(n*(d>-.014-px?clamp((d+.007)/.014*2.4,-1.6,1.6):0.)+vec2(.2,-.3)+lean,vec3(.105,.10,.105)*(.7+.6*fbm(l*40.)));}
`;

// `pane`: seconds since it went home (-9 while it is open), how much of it shows, or of the light behind it while it is open,
// and how proud its inner and outer ends stand. `pose`: its turn, how far aside and outward it is, and what it turns about.
const PANE = `${GLASS}
uniform vec4 pane[${N}],pose[${N}];uniform float lively;out vec4 o;
void over(vec3 c,float a){o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
void main(){
  vec2 q=(P-vec2(${f(ROSE.x)},${f(ROSE.y)}))/${f(ROSE.r)};float px=1.2/(${f(ROSE.r)}*uPicture.z);o=vec4(0);
  for(int pass_=0;pass_<2;pass_++)for(int i=0;i<${N};i++){ // panes on the move pass over those that are home
    float since=pane[i].x,show=pane[i].y,ring=spot[i].z;vec2 dir=spot[i].xy,side=vec2(-dir.y,dir.x),mid=vec2(0,spot[i].w);bool open=since<-8.,going=since<0.&&!open;
    if(pass_==1&&!going)continue;
    if(pass_==0&&length(q-dir*mid.y)>(ring<.5?.2:ring<1.5?.32:.1))continue;
    if(pass_==0&&since<0.){ // until a pane is home, light comes in round it
      float d=shape(ring,vec2(dot(q,side),dot(q,dir)));if(d<0.)o.rgb+=(open?tint[i].rgb*show:mix(tint[i].rgb*.4,vec3(.16,.135,.095),show*show*lively))*(.30+.70*exp(d*26.))*smoothstep(0.,-.010,d);continue;}
    vec4 held=pose[i];float c_=cos(held.x),s_=sin(held.x);vec2 at=mat2(c_,-s_,s_,c_)*(q-side*held.y-dir*(held.z+held.w))+dir*held.w,l=vec2(dot(at,side),dot(at,dir));
    // an end that stands proud is nearer the eye, so it is bigger and its shadow falls farther off
    float lift=mix(pane[i].z,pane[i].w,clamp((l.y-${f(ENDS[0])})/${f(ENDS[1] - ENDS[0])},0.,1.)),big=1.+lift;l=mid+(l-mid)/big;
    float d=shape(ring,l)*big,proud=max(0.,lift);vec2 fall=vec2(.10,.20)*proud;
    if(going)over(vec3(0),smoothstep(.012+.30*proud,-.004,shape(ring,l-vec2(dot(fall,side),dot(fall,dir))))*.6*show*min(1.,proud*25.));
    if(d>.05)continue;
    float flash=going?0.:exp(-since*2.6)*smoothstep(-.03,.08,since),power=mix(.14,.62,look)*(going?.6:1.)+1.5*flash;
    float thin;vec3 c=glassAt(i,l,d,power,thin),m=leadOf(ring,l,d,dir,dir*(pane[i].z-pane[i].w)*4.,px)*(1.+14.*proud);
    c=mix(c,m,leadAt(d,thin,px))*(1.-.8*smoothstep(-.06,0.,d)*min(1.,max(0.,-lift)*25.));over(c,smoothstep(px,-px,d)*show);
  }
  if(lively>.5)for(int i=0;i<${N};i++){ // dust jumps out of the joint all round a pane that has just gone home, and sinks
    float t=pane[i].x,ring=spot[i].z;if(t<0.||t>.7)continue;vec2 dir=spot[i].xy,at=q-dir*spot[i].w-vec2(0,.12*t*t);if(length(at)>.42)continue;
    float far=.075*(1.-exp(-t*9.)),d=shape(ring,vec2(dot(at,vec2(-dir.y,dir.x)),dot(at,dir)+spot[i].w))-far,puff=exp(-d*d*2200.-t*6.);
    over(vec3(.50,.42,.32)*mix(.3,1.,look),puff*smoothstep(.35,.65,ns(at*14.+float(i)))*(.12+.6*smoothstep(.76,.95,ns(at*(1.-far*3.)*120.+float(i)*7.))));
  }
  if(o.a<=0.&&o.r+o.g+o.b<=0.)discard;}`;

// what the panes throw on the flagstones. It multiplies the floor, so the stones keep their joints
const FLOOR = `
in vec2 P;uniform vec4 pane[${N}],tint[${N}],spot[${N}];uniform float look;out vec4 o;
void main(){float z=(P.y-${f(SKIRTING)})/${f(PLAY.height - SKIRTING)};vec3 c=vec3(0);
  for(int i=0;i<${N};i++){float t=pane[i].x;if(t<0.)continue;vec2 m=spot[i].xy*spot[i].w;float fall=1.-exp(-t*5.),deep=.09+.13*(1.-m.y);
    vec2 at=vec2(${f(ROSE.x)}+m.x*${f(ROSE.r * 1.75)}*(1.+.35*z),deep*mix(.25,1.,fall)),d=(vec2(P.x,z)-at)/vec2(spot[i].z>1.5?85.:125.,spot[i].z>1.5?.09:.12);
    c+=tint[i].rgb*exp(-dot(d,d)*1.3)*fall*(mix(2.5,11.,look)+26.*exp(-t*1.8));}
  o=vec4(c*smoothstep(0.,.05,z)*(.8+.4*fbm(P*.02)),0);}`;

/** Each pane's colour, and which way outward it lies, its ring and how far out it is. */
export const TINT = new Float32Array(PANES.flatMap(p => [...tintOf(p), 1]));
export const SPOT = new Float32Array(PANES.flatMap(p => { const [x, y] = middleOf(p), r = Math.hypot(x, y); return r ? [x / r, y / r, p.ring, r] : [0, -1, 0, 0]; }));

/** The panes in the window, and their colour on the floor. */
export class Panes {
  private gl: GL;
  private pane: Program;
  private floor: Program;

  constructor(gl: GL) {
    this.gl = gl;
    this.pane = compile(gl, LIBRARY, VERTEX, PANE);
    this.floor = compile(gl, LIBRARY, VERTEX, FLOOR);
  }

  /** `state` and `pose` have four numbers a pane. `look` is 1 close up and 0 from the room, where the panes stay dim. `lively` is 0 with reduced motion. */
  draw(state: Float32Array, pose: Float32Array, look: number, lively: number): void {
    const { gl } = this, all = { pane: state, pose, tint: TINT, spot: SPOT, look, lively }, reach = ROSE.r * 1.95;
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
