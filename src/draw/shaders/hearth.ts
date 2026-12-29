import { SIDE } from '../../data/light.ts';
import { ASIDE, EYE, f } from './sides.ts';

/** In play units from the face of the wall inward: how thick the wall is, where the coals start, where the flames stand, and the back wall. */
const HEARTH = { thick: 34, coals: 26, flames: [40, 55, 72], back: 86 } as const;

/**
 * What is seen through the furnace's mouth. It needs `mouth`, and `C` as an opening has it. A place is in half widths and half heights of
 * the arch, and a look moves across it as it goes in.
 */
export const INSIDE = `
// one row of flames, from its foot up: how strongly it burns here, and how hot
vec2 flames(vec2 q,float foot,float tall,float seed){
  float t=uPicture.w,up=(foot-q.y)*.5;if(up<-.02)return vec2(0);
  float sway=(ns(vec2(q.y*2.6+t*1.7,seed))-.5)*.5*up,tongue=ns(vec2((q.x+sway)*3.1+seed*5.,t*.8+seed));
  float n=fbm(vec2((q.x+sway)*3.4+seed*7.,q.y*2.6+t*(1.9+.2*seed)));
  float lick=fbm(vec2((q.x+sway)*8.+seed*3.,q.y*4.+t*(2.6+.2*seed)));
  float burn=smoothstep(0.,.36,n*.8+.34-up/(tall*(.20+1.25*tongue)))*smoothstep(1.12,.85,abs(q.x));
  return vec2(burn*smoothstep(-.02,.14,up),burn*smoothstep(.20,.62,lick));}
vec3 inside(vec2 L,float k,float high){
  float t=uPicture.w,beat=.85+.3*ns(vec2(t*3.,2.));
  vec2 v=(vec2(C.x-${f(SIDE.near)},C.y-${f(EYE)})/C.zw+L)/${f(ASIDE)},q=L+v*${f(HEARTH.thick)};vec3 warm=vec3(1.,.27,.05)*(.10+.9*high)*beat,c;float far=min(${f(HEARTH.back)},(-1.2-L.x)/v.x);bool side=far<${f(HEARTH.back)};
  float top=.86-.10*ns(vec2(L.x*5.+3.,2.)),bed=max((top-L.y)/v.y,${f(HEARTH.coals)});
  if(mouth(q,k)>0.){far=0.;float b=${f(HEARTH.thick)};for(int i=0;i<7;i++){float m=(far+b)*.5;if(mouth(L+v*m,k)>0.)b=m;else far=m;}}
  bool coals=bed<far;if(coals)far=bed;q=L+v*far;
  if(coals){ // dark lumps with fire in the cracks between them. They dim with the fire and never quite go out
    vec2 lump=vec2(q.x*8.,far*.10+q.y*11.);float cell=ns(lump)*.6+ns(lump*2.3+5.)*.4,crack=mix(smoothstep(.60,.30,cell),.35,smoothstep(35.,75.,far)*.8),breath=.7+.5*ns(vec2(cell*7.,t*.9));
    c=vec3(.030,.014,.010)+warm*.10*smoothstep(.45,.8,cell)+vec3(1.,.24,.03)*crack*breath*(.10+.50*high);
  }else if(far<${f(HEARTH.thick)}){ // the wall's own thickness: bricks to the left, and the hearth stone below
    float in_=far/${f(HEARTH.thick)};bool under=q.y>.985;vec2 b=under?vec2(q.x*2.2,in_*1.2):vec2(in_*1.5,q.y*7.);if(!under)b.x+=mod(floor(b.y),2.)*.5;
    vec2 e=min(fract(b),1.-fract(b))*(under?vec2(45.,28.):vec2(22.,19.));float face=smoothstep(.6,2.6,min(e.x,e.y)-ns(q*30.)*.8);
    c=mix(vec3(.05,.04,.035),vec3(.34,.19,.13)*(.55+.6*h1(floor(b)+3.))*(.6+.7*ns(q*vec2(19.,31.))),face)*(warm*mix(.35,1.5,in_*in_)*mix(.45,1.,smoothstep(-1.,.6,q.y))+vec3(.03));
  }else{ // soot, which glows where the fire is close
    float soot=fbm(q*vec2(3.,5.)+7.),rise=(1.-q.y)*.5;c=vec3(.012,.008,.007)+warm*(.05+.42*exp(-rise*2.8))*(.25+1.1*soot)*(side?.35+.5*smoothstep(${f(HEARTH.thick)},${f(HEARTH.back)},far):1.);}
  // the flames stand in rows, the furthest first, and how tall they are says how much is left
  ${[...HEARTH.flames].reverse().map((d, i) => `if(far>${f(d)}){vec2 b=flames(L+v*${f(d)},top,(.05+${f(0.95 - i * 0.2)}*high),${f(i + 1)})*step(.012,high);
    c=mix(c,mix(vec3(.80,.11,.01),vec3(1.,.53,.13),b.y*b.y)*${f(0.40 + i * 0.12)}*(.45+.75*b.y)*(.55+.45*high),b.x*(.60+.38*b.y));}`).join('\n  ')}
  return c;}
`;
