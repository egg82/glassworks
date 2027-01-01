import { SHAPES } from '../../rules/moving/shape.ts';
import { f } from './sides.ts';

/** How a kind is cut at each height of its profile: smooth glass, glass pressed into a slab, ribbed from lip to foot, cut in diamonds, and, from `metal` on, what isn't glass. */
export const CUT = { smooth: 0, slab: 1, ribs: 2, diamonds: 5, metal: 7, tin: 8, capFace: 9 } as const;

/** Where the middle of a loose bottle cap lies on its profile. */
const CAP = SHAPES.sodaCap.middle[1];

/** A cut above this isn't glass. */
export const NOT_GLASS = `${f(CUT.metal - 0.5)}`;

/** What isn't glass, at a place on a kind's profile: nothing shows through it. `w` is its cut, `q` how far out the place is for how wide it is there, and `N` the way it faces. It is for a program that has the library. */
export const STUFF = `
vec3 stuff(float w,vec2 l,float q,vec3 N,vec3 at,mat2 M){
  if(w<${f(CUT.tin - 0.5)}){ // polished metal: bands of light and dark run down it
    float band=smoothstep(.25,.0,abs(q+.45))+.5*smoothstep(.16,.0,abs(q-.55));
    return vec3(.56,.57,.6)*(lightOn(at,N,1.)*.55+lightAround(at)*(.12+.75*band))+shineOn(at,N,30.,1.)*.7;
  }
  vec3 red=vec3(.72,.035,.03);
  if(w<${f(CUT.capFace - 0.5)}){ // the cap's side, crimped
    float fold=sin(asin(clamp(q,-1.,1.))*11.);N=normalize(N+vec3(fold*.5,0.,0.));
    return red*(lightOn(at,N,1.)*.9+lightAround(at)*.45)*(.75+.35*fold)+shineOn(at,N,24.,1.)*.5;
  }
  vec2 c=vec2(l.x,l.y-${f(CAP)})/14.;float d=length(c),a=atan(c.y,c.x),fold=cos(a*21.),star=d*(.78+.22*cos(a*5.+1.57));
  vec3 al=mix(red,vec3(.86,.83,.76),smoothstep(.41,.35,star));al=mix(al,vec3(.5),smoothstep(.76,.84,d)*.55);
  N=normalize(vec3(M*(c*.9*smoothstep(.6,1.,d)+vec2(-c.y,c.x)*fold*.4*smoothstep(.75,.9,d)),1.));
  return al*(lightOn(at,N,1.)*.9+lightAround(at)*.5)*(1.+.3*fold*smoothstep(.75,.9,d))+shineOn(at,N,24.,1.)*.4;
}`;
