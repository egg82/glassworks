import { GLASS, KIND_NAMES, type KindName } from '../../src/data/glass.ts';
import { Batch, compile, type GL, type Program } from '../../src/draw/gl.ts';
import { GLASS_NAMES, SHARD_FRAGMENT, SHARD_SIZES } from '../../src/draw/shaders/glass.ts';
import { LIBRARY } from '../../src/draw/shaders/library.ts';
import { faded, fan, type Shard } from '../../src/draw/shards.ts';
import type { Stage } from '../../src/draw/stage.ts';
import { seedOf } from '../../src/draw/vessels.ts';
import { areaOf } from '../../src/rules/breaking/sheet.ts';
import { PROFILES } from '../../src/rules/moving/profile.ts';
import type { Point } from '../../src/rules/world.ts';

/**
 * Flying glass with depth, in place of the game's flat pieces: every corner lies on the round wall the piece came from, and a
 * broken edge as thick as that wall runs round it. The outline, the flight and the light are the game's.
 *
 * One more attribute: which way is out across this edge, then 0 for the face or 1 and 2 for the outer and inner side of the broken
 * edge, then how deep it still is, which goes to 0 as the piece lies down in the flat pile.
 * And another: how far out the piece's middle is, how far from that a corner may lie, and how thick the edge is.
 */
const SIZES = [...SHARD_SIZES, 4, 3], NAMES = [...GLASS_NAMES, 'r', 'z'], WIDTH = SIZES.reduce((a, b) => a + b);
/** The game's batch takes one vertex at a time. Whole pieces go straight into its rows here, which is several times quicker. */
type Rows = Pick<Batch, 'flush'> & { rows: Float32Array; used: number };

/** How thick a broken edge is, in the vessel's units, but never more than this share of the piece's narrow width. */
const EDGE = { thin: 1.7, middle: 2.4, thick: 7 } as const, OF_WIDTH = 0.25, LEAST = 0.9;
/** How far out of flat a corner may lie, as a share of the piece's size. Near the vessel's sides the wall runs straight back, and a piece would fold. */
const BOWS = 0.3;

const VERTEX = `
in vec2 c,q,m;in vec4 t,k;in vec2 x;in vec4 r;in vec3 z;uniform sampler2D F;
out vec2 l,P;flat out vec4 K;out vec2 X;flat out vec2 turn;flat out float sc,rim;flat out vec3 M0,M1,M2;out vec3 V;out float across;
// The wall at a place on the vessel: how far out it is, and which way it faces. A pressed brick is flat.
vec4 wall(vec2 at,vec4 p){if(p.w>.5&&p.w<1.5)return vec4(0,0,1,0);float u=clamp(at.x/max(p.x,1.),-1.,1.),z=sqrt(1.-u*u);return vec4(normalize(vec3(u,-clamp(p.z,-3.5,3.5),z+.02)),z*p.x);}
void main(){
  float cr=cos(t.x),sr=sin(t.x),cp=cos(t.z),sp=sin(t.z),ct=cos(t.w),st=sin(t.w);sc=t.y;turn=vec2(cr,sr);l=m+q;K=k;X=vec2(x.x*sc,x.y);
  vec4 p=texture(F,vec2((l.y+110.)/220.,(k.y+.5)/${KIND_NAMES.length}.)),w=wall(l,p);
  // seen from behind, the face is the inner side of the wall
  float inner=r.z>.5?r.z-1.:smoothstep(.12,-.12,ct);
  vec3 o=vec3(q,z.y*tanh((w.w-z.x)/z.y)*r.w)-w.xyz*z.z*inner*r.w;
  vec2 ax=vec2(cp,sp),pp=vec2(-sp,cp);vec3 A0=vec3(ax,0),A1=vec3(pp,0),ex=A0*ax.x+vec3(pp*ct,st)*pp.x,ey=A0*ax.y+vec3(pp*ct,st)*pp.y,ez=vec3(-pp*st,ct);
  mat3 Z=mat3(cr,sr,0,-sr,cr,0,0,0,1);M0=Z*ex;M1=Z*ey;M2=Z*ez;mat3 M=mat3(M0,M1,M2);
  // out across the edge, and along the wall
  vec3 out_=vec3(r.xy,0);V=M*normalize(out_-w.xyz*dot(out_,w.xyz));rim=min(r.z,1.);across=r.z-1.;
  vec3 v=M*o;v.xy*=sc*(1.+v.z*sc/420.*k.z);P=c+v.xy;gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

const FRAGMENT = `${SHARD_FRAGMENT.replace('void main()', 'void face()')}
flat in float rim;in vec3 V;in float across;
void main(){
  if(rim<.5){face();return;}
  // Only what faces us shows. The far side of the edge is behind the face.
  vec3 N=normalize(V);if(N.z<=0.||K.z<=0.)discard;
  vec2 b=l*.22+K.w;N=normalize(N+vec3(ns(b)-.5,ns(b+17.)-.5,0.)*.7);
  vec3 s=soaks(),tint=exp(-s*.55),at=vec3(P,20.);
  // Light has come a long way through the glass to get here, so it is deeper in colour than the face, and bright only where it mirrors a light.
  vec3 c=behind(N.xy*24.,.09,1.2)*exp(-s*2.4)*.9+carried(s,75.,.55,.5,at,N)*.5;
  c+=(mirror(at,N,0.)*(.04+.5*pow(1.-clamp(N.z,0.,1.),4.))+shineOn(at,N,26.,1.)*.34)*mix(tint,vec3(1),.45);
  float w=max(fwidth(across),1e-4),al=clamp(min(across,1.-across)/w+.5,0.,1.)*K.z;al*=X.y>0.?1.-.5*X.y:1.+X.y;o=vec4(c*al,al);}`;

/** How far out a kind's wall is at a place on it. */
function depthAt(kind: KindName, x: number, y: number): number {
  const r = kind.startsWith('brick') ? 0 : PROFILES[kind].radius(y);
  return Math.sqrt(Math.max(0, r * r - x * x));
}

/** Outlines run a little past the vessel, and the glass shader cuts that off. A broken edge has to start where the glass really ends. */
function within({ outline, middle: [mx, my], glass }: Shard): Point[] {
  const p = PROFILES[glass.kind];
  return outline.map(([x, y]) => {
    const u = mx + x, from = Math.max(p.top + 0.5, Math.min(p.foot - 0.5, my + y)), inward = from > (p.top + p.foot) / 2 ? -1 : 1;
    let best: Point = [x, y], least = Infinity;
    // the nearest place on the vessel, looking a little way up or down from a rounded foot or lip
    for (let k = 0; k <= 12 && least > 0; k++) {
      const h = from + k * inward, r = Math.max(0, p.radius(h) - 0.5), at = Math.max(-r, Math.min(r, u)), off = Math.hypot(at - u, h - my - y);
      if (off < least) { least = off; best = [at - mx, h - my]; }
    }
    return best;
  });
}

/** How wide a piece is where it is narrowest. */
function narrow(outline: Point[]): number {
  return Math.min(...Array.from({ length: 12 }, (_, i) => {
    const c = Math.cos((i * Math.PI) / 12), s = Math.sin((i * Math.PI) / 12), along = outline.map(([x, y]) => x * c + y * s);
    return Math.max(...along) - Math.min(...along);
  }));
}

/** Its vertices with all that stays the same in flight, the face's first, and how many numbers the face takes. */
interface Made { rows: Float32Array; face: number }

/** What the pieces look like: as in the game, curved, or curved with a broken edge. The one between is only for measuring. */
export type Depth = 'flat' | 'curved' | 'deep';

export class Deep {
  depth: Depth = 'deep';
  private batch: Rows;
  private program: Program;
  private made = new WeakMap<Shard, Made>();

  /** Takes over the stage's drawing of shards, while `depth` isn't flat. */
  constructor(gl: GL, { vessels }: Stage) {
    this.batch = new Batch(gl, SIZES, 120000) as unknown as Rows;
    this.program = compile(gl, LIBRARY, VERTEX, FRAGMENT, NAMES);
    const shard = vessels.shard.bind(vessels), flush = vessels.flush.bind(vessels);
    vessels.shard = s => (this.depth === 'flat' ? shard(s) : this.add(s));
    vessels.flush = behind => { flush(behind); this.batch.flush(this.program, { F: vessels.profiles, S: behind }); };
  }

  private make(s: Shard): Made {
    const { middle: [mx, my], glass } = s, outline = within(s), n = outline.length, next = (i: number) => outline[(i + 1) % n]!, out: number[] = [];
    let twice = 0, deep = 0;
    outline.forEach((p, i) => { const q = next(i); twice += p[0] * q[1] - q[0] * p[1]; deep += depthAt(glass.kind, mx + p[0], my + p[1]); });
    const turn = Math.sign(twice) || 1, middle = (deep / n + depthAt(glass.kind, mx, my)) / 2, row = KIND_NAMES.indexOf(glass.kind), seed = seedOf(glass);
    const bows = Math.max(1, Math.sqrt(areaOf(outline)) * BOWS), thick = Math.max(LEAST, Math.min(EDGE[GLASS[glass.kind].class], narrow(outline) * OF_WIDTH));
    const put = ([x, y]: Point, inside: number, wx: number, wy: number, side: number) => out.push(0, 0, x, y, mx, my, 0, 0, 0, 0, glass.hue, row, 0, seed, inside, 0, wx, wy, side, 0, middle, bows, thick);
    for (const [p, inside] of fan(outline)) put(p, inside, 0, 0, 0);
    const face = out.length;
    outline.forEach((p, i) => {
      const q = next(i), long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, wx = turn * (q[1] - p[1]) / long, wy = turn * (p[0] - q[0]) / long;
      for (const [at, side] of [[p, 1], [q, 1], [q, 2], [p, 1], [q, 2], [p, 2]] as const) put(at, 0, wx, wy, side);
    });
    return { rows: new Float32Array(out), face };
  }

  private add(s: Shard): void {
    let made = this.made.get(s);
    if (!made) this.made.set(s, made = this.make(s));
    const loose = Math.min(1, s.flown / 0.12), deep = Math.max(0, 1 - s.resting / 0.2), size = GLASS[s.glass.kind].scale * s.near;
    const blurred = Math.max(0, Math.min(1, (s.near - 1.1) * 3)) - faded(s), { batch } = this, from = batch.used;
    const now = this.depth === 'deep' && loose && deep ? made.rows : made.rows.subarray(0, made.face);
    if (from + now.length > batch.rows.length) return;
    batch.rows.set(now, from);
    batch.used += now.length;
    for (let i = from; i < batch.used; i += WIDTH) {
      const r = batch.rows;
      r[i] = s.x; r[i + 1] = s.y;
      r[i + 6] = s.turn; r[i + 7] = size; r[i + 8] = s.axis; r[i + 9] = s.tilt;
      r[i + 12] = loose; r[i + 15] = blurred; r[i + 19] = deep;
    }
  }
}
