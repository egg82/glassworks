import { FURNACE, SIDE } from '../../data/light.ts';
import { ASIDE, EYE, f } from './sides.ts';

/** In play units from the face of the wall inward: how thick the wall is, where the coals start, where the flames stand, and the back wall. */
const HEARTH = { thick: 34, coals: 13, flames: [15, 34, 58], back: 86 } as const;
const HALF = FURNACE.height / 2, WIDE = FURNACE.halfWidth;

/**
 * What is seen through the furnace's mouth. It needs `mouth`, and `C` as an opening has it. A place is in half widths and half heights of
 * the arch, and a look moves across it as it goes in.
 */
export const INSIDE = `
// one row of flames, from its foot up: how strongly it burns here, and how hot
vec2 flames(vec2 q,float foot,float tall,float seed){
  float t=uPicture.w,up=(foot-q.y)*.5;if(up<-.03)return vec2(0);
  float sway=(ns(vec2(q.y*2.6+t*1.7,seed))-.5)*.5*up,x=q.x+sway,tongue=ns(vec2(x*2.7+seed*5.,t*.8+seed));
  float n=fbm(vec2(x*2.2+seed*7.,q.y*2.6+t*(1.7+.2*seed))),lick=fbm(vec2(x*4.5+seed*3.,q.y*3.2+t*(2.3+.2*seed)));
  return vec2(smoothstep(0.,.42,n*.75+.30-up/(tall*(.50+.65*tongue)))*smoothstep(-.03,.05,up),smoothstep(.28,.72,lick));}
// the wall's own thickness, laid like the wall: uneven bricks, whose courses turn with the arch
vec3 lining(vec2 q,float deep,vec3 warm){
  float w=${f(WIDE)},top=${f(WIDE - HALF)},y=q.y*${f(HALF)};bool under=q.y>.985;float along=y<top?top-w*atan(top-y,abs(q.x)*w):y;
  vec2 p=under?vec2(deep,q.x*w):vec2(deep,along),b=p/vec2(38.,19.);b.x+=mod(floor(b.y),2.)*.5+.2;
  vec2 id=floor(b)+3.,e=(.5-abs(fract(b)-.5))*vec2(38.,19.);float face=smoothstep(.3,3.4,min(e.x,e.y)-ns(p*.33)*1.6),soot=fbm(p*.05+4.);
  vec3 c=mix(vec3(.11,.085,.07),mix(vec3(.25,.125,.085),vec3(.16,.10,.085),h1(id)),face)*(.55+.8*h1(id+5.))*(.45+.9*fbm(p*.14));
  c*=mix(.24,1.,smoothstep(-1.05,.35,q.y+(soot-.5)*.9));
  return c*(warm*mix(.55,2.6,smoothstep(0.,${f(HEARTH.thick)},deep))*mix(.5,1.25,smoothstep(-.6,.8,q.y))+vec3(.05));}
// the coals: three rows of lumps, the front one largest, dark on top, with the glow beneath and between them. p: a place in the arch in play
// units, fall: how far a look drops for each unit inward. They are round as they are seen, so the wall's slant is taken out. Gives the colour, and how far in it is
vec4 coals(vec2 p,float fall,float high){
  const float FLOOR=${f(HALF * 0.985)};float t=uPicture.w,in_=(FLOOR-p.y)/fall,line=FLOOR-${f(HEARTH.coals)}*fall;
  vec4 o=in_>${f(HEARTH.coals)}?vec4(vec3(1.,.25,.035)*(.16+.80*high)*(.55+.7*ns(vec2(p.x*.09,p.y*.12-t*.5)))*exp((${f(HEARTH.coals)}-in_)*.02),in_):vec4(0,0,0,1e3);
  for(int j=2;j>=0;j--)for(int k=-1;k<2;k++){float r=22.-4.*float(j),s=r*1.36,i=floor(p.x/s-.37*float(j))+float(k);vec2 id=vec2(i,j)+3.;
    r*=.80+.35*h1(id);vec2 e=p-vec2((i+.5+.37*float(j)+(h1(id+5.)-.5)*.4)*s,line-4.-10.*float(j)-4.*h1(id+9.));
    e=vec2(e.x*1.2,e.y*2.4+e.x)/r;e+=(vec2(ns(e*1.7+id*7.),ns(e*1.7+id*7.+4.))-.5)*.36;float l=length(e),a=smoothstep(1.,.84,l);if(a<=0.)continue;
    float rough=ns(e*4.+id*3.)-.5,low=smoothstep(-.15,.95,e.y+rough*.5)+.3*smoothstep(.6,1.,l),breath=.7+.6*ns(vec2(h1(id)*40.,t*.9));
    vec3 c=vec3(.032,.021,.017)*(.8+1.1*rough)+vec3(1.,.42,.12)*.035*high*max(0.,rough-e.y*.6)+vec3(1.,.17,.02)*low*low*breath*(.18+.75*high);
    o=vec4(mix(o.rgb,c,a),${f(HEARTH.coals)}+15.*float(j));}
  return o;}
vec3 inside(vec2 L,float k,float high){
  float t=uPicture.w,beat=.85+.3*ns(vec2(t*3.,2.));
  vec2 v=(vec2(C.x-${f(SIDE.near)},C.y-${f(EYE)})/C.zw+L)/${f(ASIDE)},q=L+v*${f(HEARTH.thick)};vec3 warm=vec3(1.,.42,.12)*(.10+.9*high)*beat,c;float far=min(${f(HEARTH.back)},(-1.2-L.x)/v.x);bool side=far<${f(HEARTH.back)};
  if(mouth(q,k)>0.){far=0.;float b=${f(HEARTH.thick)};for(int i=0;i<7;i++){float m=(far+b)*.5;if(mouth(L+v*m,k)>0.)b=m;else far=m;}}
  vec4 bed=coals(L*vec2(${f(WIDE)},${f(HALF)}),v.y*${f(HALF)},high);bool lump=bed.w<far;if(lump)far=bed.w;q=L+v*far;
  if(lump)c=bed.rgb;
  else if(far<${f(HEARTH.thick)})c=lining(q,far,warm);
  else{ // soot, which glows where the fire is close
    float soot=fbm(q*vec2(3.,5.)+7.),rise=(1.-q.y)*.5;c=vec3(.012,.008,.007)+vec3(1.,.24,.04)*(.10+.9*high)*beat*(.03+.60*exp(-rise*2.6))*(.25+1.1*soot)*(side?.35+.5*smoothstep(${f(HEARTH.thick)},${f(HEARTH.back)},far):1.);}
  // the flames stand in rows, the furthest first, and how tall they are says how much is left
  ${[...HEARTH.flames].reverse().map((d, i) => `if(far>${f(d)}){vec2 b=flames(L+v*${f(d)},.82-.08*ns(vec2(L.x*5.,${f(i)})),.05+${f(0.74 + i * 0.08)}*high,${f(i + 1)});b.x*=step(.012,high)*smoothstep(${f(d)},${f(d + 11)},far);float hot=.42+.9*b.y;
    c=c*(1.-.8*b.x)+mix(vec3(1.,.20,.02),vec3(1.,.58,.16),b.x*b.x)*b.x*vec3(hot,hot*hot*.8,hot*hot*.6)*${f(0.5 + i * 0.09)}*(.55+.45*high);}`).join('\n  ')}
  return c;}
`;
