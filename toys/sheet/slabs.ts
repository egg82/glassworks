import { compile, use, type GL, type Program } from '../../src/draw/gl.ts';
import { OPTICS } from '../../src/draw/shaders/glass.ts';
import { LIBRARY } from '../../src/draw/shaders/library.ts';
import type { Mesh } from '../../src/rules/breaking/mesh.ts';

/** How a flat piece lies: where the place `middle` of the sheet is, its turn, and how far it has tipped over about an axis. */
export interface Lie { x: number; y: number; turn: number; axis: number; tilt: number; middle: readonly [number, number] }
/** A piece of the sheet on the graphics card. Its corners keep their places on the sheet, so nothing moves when it comes loose. */
export interface Slab { array: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number }

const THICK = 8, CRACK = 2.6, SIZES = [2, 2, 4];
/** e: what it is (0 face, 1 broken edge, 2 crack), how far across it or in from its edge, front or back, and when it is first seen. */
const VERTEX = `
in vec2 q,n;in vec4 e;uniform vec2 at,mid,ax;uniform vec4 lie;out vec2 l,P;out vec3 E;flat out float kind,born;flat out vec4 K;out vec2 X;flat out vec2 turn;flat out float sc;flat out vec3 M0,M1,M2;out vec3 V;
void main(){
  float ct=cos(lie.y),st=sin(lie.y),cr=cos(lie.x),sr=sin(lie.x);vec2 pp=vec2(-ax.y,ax.x);vec3 A0=vec3(ax,0),A1=vec3(pp*ct,st);
  mat3 Z=mat3(cr,sr,0,-sr,cr,0,0,0,1),M=mat3(Z*(A0*ax.x+A1*pp.x),Z*(A0*ax.y+A1*pp.y),Z*vec3(-pp*st,ct));M0=M[0];M1=M[1];M2=M[2];
  vec3 v=M*vec3(q-mid,-e.z*${THICK}.);v.xy*=1.+v.z/420.;P=at+v.xy;P+=(vec2(1230.,560.)-P)*(-v.z*.0011)*step(.5,e.z);
  l=q;E=e.xyz;kind=e.x;born=e.w;K=vec4(lie.z,0,0,lie.w);X=vec2(0);turn=vec2(cr,sr);sc=1.;V=M*vec3(n,0);gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;
const FRAGMENT = `${OPTICS}in vec3 E,V;flat in float kind,born;flat in vec3 M0,M1,M2;uniform float now;
void main(){
  vec3 s=soaks(),tint=exp(-s*.55),at=vec3(P,20.);mat3 M=mat3(M0,M1,M2);
  if(kind>1.5){
    if(now<born)discard;vec2 n=normalize(V.xy+1e-5);float d=abs(E.y),w=max(fwidth(E.y),.05),core=smoothstep(.34+w,.34-w*.5,d),glint=.35+1.5*pow(ns(l*.05+K.w),2.);
    vec3 c=(lightOn(at,normalize(vec3(n,.2)),1.)+lightOn(at,normalize(vec3(-n,.2)),1.)*.6+shineOn(at,normalize(vec3(n*.5,1.)),26.,1.))*glint*core*mix(tint,vec3(1),.5);
    c+=vec3(.9,1.,.96)*core*exp(-(now-born)*9.)*.5;float al=max(core*.4,smoothstep(1.,.2,d)*step(0.,E.y)*.38);o=vec4(c,al);return;}
  if(kind>.5){
    vec3 N=normalize(V+vec3(ns(l*.2)-.5,ns(l*.2+17.)-.5,.35));if(N.z<0.)N=-N;
    vec3 c=behind(N.xy*20.,.09,1.2)*exp(-s*1.6)+carried(s,60.,.7,.5,at,N)*.9+(mirror(at,N,0.)*.06+shineOn(at,N,22.,1.)*.4)*mix(tint,vec3(1),.5);
    float a=smoothstep(0.,.12,E.z)*smoothstep(1.,.88,E.z)*.35+.65;o=vec4(c*a,a);return;}
  // rolled glass is never quite flat, which bends what is seen through it. Its mirror is left straight: bent bars look like cracks
  vec2 wave=(vec2(ns(l*.009+K.w),ns(l*.009+K.w+9.))-.5)*.3+(vec2(ns(l*.05),ns(l*.05+9.))-.5)*.08;
  vec3 N=normalize(M*normalize(vec3(l*vec2(.0021,.0019)+wave,1.))),F=normalize(M*normalize(vec3(l*vec2(.0021,.0019),1.)));if(N.z<0.)N=-N;if(F.z<0.)F=-F;
  float e=E.y,edge=smoothstep(.55,.0,e),turned=1.-abs(M2.z);
  vec3 c=behind(N.xy*(9.+20.*edge),.06,.3)*exp(-s*(.42+.5*turned+.5*edge))*1.5+carried(s,14.+30.*edge,.05+.55*turned+.3*edge,.0,at,N)*(.38+.4*turned);
  c+=mirror(at,F,l.y*.0012)*(.05+.6*pow(1.-clamp(N.z,0.,1.),3.))+shineOn(at,N,60.,1.)*.05;
  c+=mix(tint,vec3(1),.35)*smoothstep(.16,.02,e)*(lightAround(at)*.12+lightOn(at,N,1.)*.25);
  o=vec4(c,1);}`;

/** Draws glass that is flat: the sheet in its frame, and the plates that fall out of it. */
export class Slabs {
  private gl: GL;
  private program: Program;
  constructor(gl: GL) {
    this.gl = gl;
    this.program = compile(gl, LIBRARY, VERTEX, FRAGMENT, ['q', 'n', 'e']);
  }

  /** `born` says when the crack along a side is first seen. */
  make(mesh: Mesh, cells: number[], born: (side: number) => number): Slab {
    const mine = new Set(cells), out: number[] = [], edge = new Set<number>(), { corners, sides } = mesh;
    const lone = (k: number) => { const [a, b] = sides[k]!.cells; return !mine.has(a) || !mine.has(b); };
    for (const i of cells) for (const k of mesh.cells[i]!.sides) if (lone(k)) { edge.add(sides[k]!.a); edge.add(sides[k]!.b); }
    const quad = (k: number, nx: number, ny: number, kind: number, when: number) => {
      const a = corners[sides[k]!.a]!, b = corners[sides[k]!.b]!;
      for (const [j, u] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
        const p = j ? b : a, off = kind === 2 ? (u * 2 - 1) * CRACK : 0;
        out.push(p.x + nx * off, p.y + ny * off, nx, ny, kind, u * 2 - 1, kind === 1 ? u : 0, when);
      }
    };
    for (const i of cells) {
      const c = mesh.cells[i]!;
      c.corners.forEach((_, j) => {
        const p = corners[c.corners[j]!]!, r = corners[c.corners[(j + 1) % c.corners.length]!]!;
        out.push(c.x, c.y, 0, 0, 0, 1, 0, 0, p.x, p.y, 0, 0, 0, edge.has(c.corners[j]!) ? 0 : 1, 0, 0, r.x, r.y, 0, 0, 0, edge.has(c.corners[(j + 1) % c.corners.length]!) ? 0 : 1, 0, 0);
      });
    }
    const seen = new Set<number>();
    for (const i of cells) for (const k of mesh.cells[i]!.sides) {
      if (seen.has(k) || (!lone(k) && !sides[k]!.cut)) continue;
      seen.add(k);
      const a = corners[sides[k]!.a]!, b = corners[sides[k]!.b]!, d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / d, ny = (a.x - b.x) / d, c = mesh.cells[i]!;
      const away = nx * (a.x - c.x) + ny * (a.y - c.y) > 0 ? 1 : -1;
      quad(k, nx * away, ny * away, lone(k) ? 1 : 2, lone(k) ? 0 : born(k));
    }
    return this.upload(new Float32Array(out));
  }

  private upload(rows: Float32Array): Slab {
    const { gl } = this, array = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, rows, gl.STATIC_DRAW);
    let at = 0;
    SIZES.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, at); at += n * 4; });
    return { array, buffer, count: rows.length / 8 };
  }

  drop(s: Slab): void { this.gl.deleteBuffer(s.buffer); this.gl.deleteVertexArray(s.array); }

  draw(s: Slab, at: Lie, now: number, hue: number, behind: WebGLTexture): void {
    const { gl } = this;
    use(gl, this.program, { S: behind, at: [at.x, at.y], mid: at.middle, ax: [Math.cos(at.axis), Math.sin(at.axis)], lie: [at.turn, at.tilt, hue, 5], now });
    gl.bindVertexArray(s.array);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, s.count);
    gl.disable(gl.BLEND);
  }
}
