import { BED, PILE } from '../../data/pile.ts';
import { FLOOR } from '../../data/room.ts';
import { KIND_NAMES } from '../../data/glass.ts';
import { SHARD_VERTEX, TINT } from './glass.ts';

const f = (n: number) => n.toFixed(1);

/** A shard, as it lies in the air, painted onto the bed instead of the picture. */
export const LAY_VERTEX = `const vec4 uBed=vec4(${(2 / BED.width).toFixed(9)},${(2 / BED.height).toFixed(9)},${((-2 * BED.left) / BED.width - 1).toFixed(6)},${((-2 * BED.top) / BED.height - 1).toFixed(6)});
${SHARD_VERTEX.replace('uMap.xy+uMap.zw', 'uBed.xy+uBed.zw')}`;

/** What is kept of it: the colour light has after going through it, then which way it faces and how much its edges catch. */
export const LAY_FRAGMENT = `
in vec2 l,P;flat in vec4 K;in vec2 X;flat in vec3 M0,M1,M2;uniform sampler2D F;layout(location=0)out vec4 A;layout(location=1)out vec4 B;
${TINT}
void main(){
  float e=X.x;
  if(X.y>.5){A=vec4(0,0,0,smoothstep(0.,7.,e)*.6);B=vec4(0);return;} // the shade it throws on what lies under it
  vec4 pr=texture(F,vec2((l.y+110.)/220.,(K.y+.5)/${KIND_NAMES.length}.));if(abs(l.x)>=pr.x)discard;
  vec2 ge=vec2(dFdx(e),dFdy(e));ge/=max(length(ge),1e-4);
  vec3 N=normalize(M2);if(N.z<0.)N=-N; // quite flat: B is too coarse for a wavy face, whose glint would break up into lines
  N=normalize(N-vec3(ge,0.)*smoothstep(3.4,.6,e)*.9);
  float a=clamp(e*1.4,0.,1.)*mix(.78,.97,h1(vec2(K.w,5.)));
  vec3 s=-log(clamp(tintOf(K.x),.02,.97));A=vec4(exp(-s*(.12+.8*h1(vec2(K.w,2.))+.5*ns(l*.05+K.w*3.)))*a,a);B=vec4((N.xy*.5+.5)*a,smoothstep(2.1,.5,e)*a,a);}`;

/** The strip of the picture the pile lies in: from uTop down, and across uSpan. */
export const PILE_VERTEX = `
uniform float uTop,uLift;uniform vec2 uSpan;out vec2 P;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);P=vec2(mix(uSpan.x,uSpan.y,q.x),mix(uTop-uLift,${f(BED.top + BED.height)},q.y));gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/** How wide a strip of the pile is in the air behind the front of a ring along the floor. */
const RING_HOP = 130;

/** The pile under this moment's lights. uFront: 1 for only the strip that glass stands behind. uRing: from where a ring runs, how far it has got, and how high it lifts the pile. */
export const PILE_FRAGMENT = `
in vec2 P;uniform sampler2D A,B,D;uniform float uLift,uFront,uFade;uniform vec3 uRing;out vec4 o;
void main(){
  float hops=uRing.z*max(0.,1.-abs(abs(P.x-uRing.x)-uRing.y+${f(RING_HOP / 2)})/${f(RING_HOP / 2)});
  vec2 p=vec2(P.x,P.y+(uLift+hops)*min(1.,(${f(BED.top + BED.height)}-P.y)/60.)),q=vec2((p.x+${f(-BED.left)})/${f(BED.width)},(p.y-${f(BED.top)})/${f(BED.height)});vec4 a=texture(A,q),b=texture(B,q);if(a.a<.01){o=vec4(0);return;}
  vec3 al=a.rgb/a.a;b.xyz/=max(b.a,.01);vec2 n=b.xy*2.-1.;vec3 N=normalize(vec3(n,sqrt(max(.02,1.-dot(n,n)))));
  // whole shards stand in front or behind: which way each one faces moves the line for all of it
  float cover=uFront>.5?smoothstep(-1.5,1.5,p.y-${f(FLOOR - PILE.ankles)}-(n.x+n.y)*9.)*smoothstep(.3,.8,b.a):1.;if(cover<=0.){o=vec4(0);return;}
  float under=max(0.,texture(D,vec2(((p.x+${f(-BED.left)})/${f(PILE.column)}+.5)/float(textureSize(D,0).x),.5)).r-(${f(FLOOR)}-p.y));vec3 at=vec3(P,30.),thick=al*al,clear=mix(al,vec3(1),.35);
  vec3 near=lightOn(at,N,.9);
  // light comes up through a shard that leans away from us, and one that lies flat shows only the dark under it
  float lean=1.-N.z;vec3 c=mix(thick,al,.5)*near*.55+al*lightAround(at)*(.16+1.5*lean)+clear*b.z*near*.5;
  c*=.45+.55*exp(-under/60.);
  // always dimmer than whole glass standing in it, and most of all where the light is strong. Only a glint is brighter, on the few shards that face a light
  c*=.62/(1.+2.4*max(c.r,max(c.g,c.b)));c+=clear*clamp(shineOn(at,N,160.,.9)*.14-.12,0.,.45);o=vec4(c*b.a,a.a)*cover*uFade;}`;

/** How far to each side of its end the heap's glass mixes with the pile ahead, for a shard that faces quite sideways. */
export const RAGGED_END = 27;

/**
 * The bed after a pull. uSwath: from where on the floor is bare, the heap's foot, how far the glass that moves with it reaches, and by how
 * much that has moved. Up to uEnd the pile is cut to its new depth.
 */
export const PLOUGH_FRAGMENT = `
uniform sampler2D A,B,D;uniform vec4 uSwath;uniform float uEnd;layout(location=0)out vec4 a;layout(location=1)out vec4 b;
void main(){
  float x=gl_FragCoord.x-${f(-BED.left)},y=gl_FragCoord.y+${f(BED.top)};ivec2 at=ivec2(gl_FragCoord.xy);
  // where the heap ends, whole shards of the pile ahead stay or are covered, so that no straight edge shows
  vec4 lies=texelFetch(B,at,0);float ends=uSwath.z+(lies.a>0.?dot(lies.xy/lies.a*2.-1.,vec2(1))*${f(RAGGED_END)}:0.);if(x>=uSwath.y&&x<ends)at.x-=int(uSwath.w);
  a=texelFetch(A,at,0);b=texelFetch(B,at,0);if(a.a<=0.||x>uEnd)return;
  // whole shards stay or go, by the way each one faces
  vec2 n=b.a>0.?b.xy/b.a*2.-1.:vec2(0);float rag=(n.x+n.y)*9.,deep=texture(D,vec2(((x+${f(-BED.left)})/${f(PILE.column)}+.5)/float(textureSize(D,0).x),.5)).r;
  bool bare=x>uSwath.x+rag*2.&&x<uSwath.y+rag,above=x>uSwath.x+rag*2.&&y<${f(FLOOR - 12)}-deep+rag;
  if(bare||above){a=vec4(0);b=vec4(0);}}`;
