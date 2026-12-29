import { ROSE } from '../../data/room.ts';
import { Batch, compile, type GL, type Program } from '../gl.ts';
import { LIBRARY } from '../shaders/library.ts';
import { GLASS, SPOT, TINT } from '../shaders/window.ts';
import type { Piece } from './cut.ts';
import { FRAME, heldAt, type Filling, type Flight, type Held } from './flights.ts';

const HOT = 'vec3 hot(float h){return vec3(2.6,.75,.10)*h*h+vec3(1.2,1.,.55)*pow(h,7.);}';
const VERTEX = `in vec2 at,home;in vec4 how;in vec3 more;out vec2 P,l;out float edge;flat out vec4 K;flat out vec2 M;
void main(){P=at;l=home;edge=how.x;K=vec4(how.yzw,more.x);M=more.yz;gl_Position=vec4(at*uMap.xy+uMap.zw,0,1);}`;
// K: how hot the piece is, how nearly it is set, which pane it is of, and how much of it shows. M: the light it throws back as it
// tumbles, and seconds since its pane went home, or less than nothing before that. -2 is for one that lies in a pane with parts still
// to come, and then the first is how bright it is, and `how much shows` is 1 for glass and less for a place that waits for its piece
const PIECE = `${GLASS}${HOT}
in vec2 l;in float edge;flat in vec4 K;flat in vec2 M;uniform float lively;out vec4 o;
void main(){
  int i=int(K.z+.5);float ring=spot[i].z,px=1.2/(${ROSE.r.toFixed(4)}*uPicture.z),d=shape(ring,l),in_=smoothstep(px,-px,d)*(M.y<-1.5?1.:K.w);vec2 dir=spot[i].xy,at=vec2(-dir.y,dir.x)*l.x+dir*l.y;in_*=mix(1.,past(ring,at,dir,px),K.y);if(in_<=0.)discard; // what is set lies behind the ribs
  vec3 pale=mix(tint[i].rgb,vec3(1.,.86,.62),.45);float glass=smoothstep(-.012,-.016,d),line=smoothstep(.0018+px,.0018-px,edge)*glass,halo=exp(-edge*110.)*glass; // no line crosses the lead round the pane
  if(M.y>=0.){ // home: the lines close, and light runs across from the furnace's side
    float run=dot(at-dir*spot[i].w,vec2(-.8,-.6))+.34-M.y*2.6;
    o=vec4((pale*(line*1.3+halo*.25)*smoothstep(.13,0.,M.y)+(tint[i].rgb+.15)*1.6*exp(-run*run*300.)*lively)*in_,0);return;}
  float came=smoothstep(.0032+px,.0032-px,edge); // lead is laid along every cut
  if(M.y<-1.5&&K.w<.99){o=vec4(tint[i].rgb*.5+.12,1)*line*in_*K.w*mix(.35,1.,look)*M.x;return;}
  if(M.y<-1.5){float t;vec3 g=glassAt(i,l,d,mix(.14,.62,look)*M.x,t)*shadeAt(ring,at,dir);g=mix(g,leadOf(ring,l,d,spot[i].xy,vec2(0),px),max(leadAt(d,1.,px),came));o=vec4(g,1)*in_;return;}
  float thin;vec3 c=glassAt(i,l,d,mix(.14,.62,look)*.6*mix(2.,1.,K.y),thin)*mix(1.,shadeAt(ring,at,dir),K.y);
  c=mix(c,leadOf(ring,l,d,spot[i].xy,vec2(0),px),leadAt(d,thin,px)*K.y);
  float warm=smoothstep(.12,.5,K.x); // its own colour comes only once the red has gone, or a blue pane's pieces turn pink
  c=c*(1.-.92*warm)+hot(K.x)*(.55+.45*exp(-edge*60.))+M.x*mix(tint[i].rgb+.25,vec3(1.,.45,.12),warm)+mix(pale,vec3(1.,.38,.08),warm)*(line*.8+halo*.12);
  o=vec4(c,1)*in_*mix(smoothstep(0.,fwidth(edge)*1.5,edge)*.92,1.,K.y);}`;

const TRAIL_VERTEX = `in vec2 at;in vec4 how;out vec4 K;void main(){K=how;gl_Position=vec4(at*uMap.xy+uMap.zw,0,1);}`;
const TRAIL = `${HOT}in vec4 K;uniform vec4 tint[${TINT.length / 4}];out vec4 o;
void main(){float a=1.-K.x*K.x;o=vec4((hot(K.z)+tint[int(K.w+.5)].rgb*.25)*a*a*K.y*.55,0);}`;

/** A trail is this many steps, each this many frames long. */
const STEPS = 7, STEP = 0.9;
/** Seconds after the snap until nothing is left of the pieces. */
export const GONE = 0.4;
/** How plainly the cuts show where pieces are still to come. */
const WAITS = 0.3;

/** The pieces of the panes that are filling, drawn over the window. */
export class Pieces {
  private piece: Program;
  private trail: Program;
  private glass: Batch;
  private trails: Batch;

  constructor(gl: GL) {
    this.piece = compile(gl, LIBRARY, VERTEX, PIECE, ['at', 'home', 'how', 'more']);
    this.trail = compile(gl, LIBRARY, TRAIL_VERTEX, TRAIL, ['at', 'how']);
    this.glass = new Batch(gl, [2, 2, 4, 3], 40000);
    this.trails = new Batch(gl, [2, 4], 14000);
  }

  /** Adds a pane, `age` seconds after its press and `since` seconds after its snap. `knock` is how far a snap beside it has pushed it, in play units. */
  add(pane: number, { flights, calm }: Filling, age: number, since: number, knock: readonly [number, number]): void {
    for (const flight of flights) {
      const held = heldAt(flight, age, calm);
      if (held.show <= 0) continue;
      if (!calm && since < 0) this.addTrail(pane, flight, age);
      this.addPiece(pane, flight, held, since, knock);
    }
  }

  /** Adds a pane that is filled in part and lies still: the pieces of the parts it has, and where the others will go. */
  lay(pane: number, pieces: readonly Piece[], filled: number, light: number, [kx, ky]: readonly [number, number]): void {
    for (const { part, tips } of pieces) for (const [x, y, side, out, edge] of tips) this.glass.add(x + kx, y + ky, side, out, edge, 0, 1, pane, part < filled ? 1 : WAITS, light, -2);
  }

  private addPiece(pane: number, { piece, axis }: Flight, h: Held, since: number, [kx, ky]: readonly [number, number]): void {
    const c = Math.cos(h.turn) * h.size, s = Math.sin(h.turn) * h.size, u = Math.cos(axis), v = Math.sin(axis), still = h.size === 1 && h.turn === 0;
    const glint = (1 - h.set) * Math.max(0, Math.cos(Math.acos(h.flat) * 2 - 1.2)) ** 8 * 0.9;
    for (const [x, y, side, out, edge] of piece.tips) {
      let px = x + kx, py = y + ky;
      if (!still) {
        const dx = x - piece.x, dy = y - piece.y, ax = dx * c - dy * s, ay = dx * s + dy * c, squash = (ax * u + ay * v) * (h.flat - 1);
        px = h.x + ax + u * squash + kx; py = h.y + ay + v * squash + ky;
      }
      this.glass.add(px, py, side, out, edge, h.heat, h.set, pane, h.show, glint, since);
    }
  }

  private addTrail(pane: number, flight: Flight, age: number): void {
    const wide = 13 + 70 * Math.sqrt(flight.piece.share) * 0.6, spots = Array.from({ length: STEPS + 1 }, (_, k) => heldAt(flight, Math.max(0, age - k * STEP * FRAME), false));
    if (Math.hypot(spots[0]!.x - spots[STEPS]!.x, spots[0]!.y - spots[STEPS]!.y) < 4) return;
    const rows = spots.map((h, k) => {
      const a = spots[Math.max(0, k - 1)]!, b = spots[Math.min(STEPS, k + 1)]!, long = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = wide * (1 - k / STEPS) * h.size * 0.5;
      const nx = (-(b.y - a.y) / long) * w, ny = ((b.x - a.x) / long) * w, bright = (1 - k / STEPS) ** 1.5;
      return [-1, 1].map(e => [h.x + nx * e, h.y + ny * e, e, bright, h.heat, pane]);
    });
    for (let k = 0; k < STEPS; k++) {
      const [a, b] = rows[k]!, [c, d] = rows[k + 1]!;
      for (const row of [a, b, c, b, d, c]) this.trails.add(...row!);
    }
  }

  draw(look: number, lively: number): void {
    const values = { tint: TINT, spot: SPOT, look, lively };
    this.trails.flush(this.trail, values);
    this.glass.flush(this.piece, values);
  }
}
