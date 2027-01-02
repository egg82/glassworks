import { SHAPES } from '../../rules/moving/shape.ts';
import { f } from './sides.ts';

/** How a kind is cut at each height of its profile: smooth glass, glass pressed into a slab, ribbed from lip to foot, cut in diamonds, and, from `metal` on, what isn't glass. */
export const CUT = { smooth: 0, slab: 1, ribs: 2, diamonds: 5, metal: 7, tin: 8, capFace: 9, wood: 10, house: 11, iron: 12, china: 13, plate: 14 } as const;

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
  if(w>${f(CUT.china - 0.5)}){ // white china, painted blue
    vec3 blue=vec3(.03,.1,.5);float paint;
    if(w>${f(CUT.plate - 0.5)}){ // a plate's face: a band and leaves round its rim, and a flower in the middle
      float d=length(l),a=atan(l.y,l.x),well=smoothstep(24.,25.5,d)*smoothstep(28.,26.5,d);
      paint=max(step(abs(d-35.),1.3),step(abs(d-24.),.8));
      paint=max(paint,step(abs(d-29.5),3.2*abs(sin(a*7.))));
      paint=max(paint,step(d,15.*(.45+.55*abs(cos(a*3.))))*step(4.,d));paint=max(paint,step(d,2.4));
      N=normalize(vec3(M*(l/max(d,1.))*(.55*well+.5*smoothstep(35.,38.,d)),1.));
    }else{ // a cup's side: bands at its lip and foot, and a row of flowers between
      float turn=asin(clamp(q,-1.,1.))*3.,c=(fract(turn)-.5)*17.,y=l.y+8.,d=length(vec2(c,y)),a=atan(y,c);
      paint=max(step(abs(l.y+20.),1.3),step(abs(l.y-18.),1.2));
      paint=max(paint,step(d,8.*(.45+.55*abs(cos(a*2.5)))));paint=max(paint,step(abs(l.y-6.),.8));
    }
    vec3 c=mix(vec3(.93,.94,.95),blue,paint);
    vec3 lit=lightOn(at,N,1.)*.75+lightAround(at)*.55+.1; // no brighter than white, or it would glow and lose its blue
    return c*lit/max(1.,max(lit.r,max(lit.g,lit.b))/.85)+min(shineOn(at,N,50.,1.)*.3,vec3(.15));
  }
  if(w>${f(CUT.iron - 0.5)}){ // black iron: a horn on the left and a square heel on the right, cut out of its profile, with the face worn bright and a cool light along its edges, or it would be lost on the dark floor
    float horn=clamp((-24.-l.x)/42.,0.,1.),under=l.x<-24.?mix(-13.,-35.,pow(horn,1.6)):l.x>34.?-19.:99.;
    if(l.y<-10.&&(l.y>under||l.y<-40.+5.*horn))discard;
    float worn=smoothstep(-34.,-37.,l.y-5.*horn),rough=ns(l*.25);N=normalize(vec3(N.x*.35,N.y*.5,1.));
    float rim=max(smoothstep(.8,1.,abs(q)),max(smoothstep(-5.,-.5,l.y-under)*step(l.y,-10.),smoothstep(36.,39.5,l.y)));
    vec3 c=mix(vec3(.035,.038,.045)*(.8+.4*rough),vec3(.24,.25,.28),worn);
    return vec3(.2,.27,.37)*rim+c*(lightOn(at,N,1.)*.9+lightAround(at)*.7)+shineOn(at,N,10.,1.)*(.05+.1*worn)+vec3(.012,.013,.016)+vec3(.07,.075,.085)*worn;
  }
  if(w>${f(CUT.house - 0.5)}){ // the little house: snow on its roof and round its foot, and a lamp behind its window
    float snow=max(step(l.y,-13.+2.*sin(l.x*.55)),step(17.,l.y)),wall=step(-4.5,l.y);
    vec3 c=mix(mix(vec3(.5,.07,.05),vec3(.36,.19,.1),wall),vec3(.9,.93,1.),snow);vec2 p=abs(l-vec2(0.,6.));
    c*=lightOn(at,N,1.)*.8+lightAround(at)*.5+.12;
    float pane=step(max(p.x-7.,p.y-7.),0.),bar=step(min(p.x,p.y),.9),frame=step(max(p.x-9.,p.y-9.),0.);
    return mix(c*(1.-.7*frame),vec3(1.,.6,.17)*(1.-.75*bar),pane);
  }
  if(w>${f(CUT.wood - 0.5)}){ // turned wood
    vec3 c=vec3(.34,.15,.06)*(.75+.5*ns(vec2(l.x*.03,l.y*.5)));
    return c*(lightOn(at,N,1.)*.9+lightAround(at)*.5)+shineOn(at,N,20.,1.)*.25;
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
