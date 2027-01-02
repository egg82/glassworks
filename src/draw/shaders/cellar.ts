import { SIDE } from '../../data/light.ts';
import { CELLAR } from '../../data/walls.ts';
import { f } from './sides.ts';

const { across, high, uneven, mortar } = CELLAR;

/**
 * The cellar's wall: stones from the field, as they came, laid in lime mortar that is nearly flush with them, and damp at the foot.
 * Each stone has the places that are nearer its middle than any other, and a larger one reaches further.
 */
export const CELLAR_WALL = `
// the middle of the stone in a cell of its grid, whose rows lie half a cell apart, and how far it reaches
vec3 stone(vec2 p,int k,out vec2 id){
  float row=floor(p.y/${f(high)})+float(k/3-1),half_=mod(row,2.)*.5;id=vec2(floor(p.x/${f(across)}-half_)+float(k%3-1),row);
  return vec3((id+.5+vec2(half_,0.)+(vec2(h1(id+3.),h1(id+41.))-.5)*vec2(.75,.6))*vec2(${f(across)},${f(high)}),h1(id+77.)*${f(uneven)});}
// which stone is at p, how far it is to its edge, and which way that is. Where two edges meet they run into each other, so the corners are round
float stones(vec2 p,out vec2 id,out vec2 to){
  vec3 own=vec3(0.),s;vec2 i,l;float least=1e9,sum=0.;to=vec2(0.);
  for(int k=0;k<9;k++){s=stone(p,k,i);l=p-s.xy;float q=dot(l,l)-s.z;if(q<least){least=q;own=s;id=i;}}
  for(int k=0;k<9;k++){s=stone(p,k,i);if(i==id)continue;l=p-s.xy;vec2 way=s.xy-own.xy;float far=length(way),e=exp((least-dot(l,l)+s.z)/(2.*far)*.16);sum+=e;to+=way/far*e;}
  to/=sum;return -log(sum)/.16;}
void cellar(vec2 p,out vec3 N,out vec3 base){
  vec2 id,to,bend=vec2(ns(p*.03),ns(p*.03+7.))-.5,rough=vec2(ns(p*.13),ns(p*.13+7.))-.5;
  float d=stones(p+bend*22.+rough*7.,id,to)-${f(mortar)}*(.6+.8*ns(p*.02+60.)),own=h1(id+5.),kind=h1(id+23.),on=smoothstep(-1.,4.,d);
  float grain=fbm(p*.045+own*30.);
  vec3 rock=mix(vec3(.112,.116,.116),kind<.3?vec3(.150,.120,.088):vec3(.136,.128,.108),step(kind,.65))*(.80+.34*own)*(.72+.52*grain);
  vec3 lime=vec3(.168,.158,.138)*(.72+.5*fbm(p*.09+70.));
  base=mix(lime,rock,on)*mix(1.,.72,smoothstep(3.5,0.,abs(d-1.)))*(.68+.6*fbm(p*.008+4.));
  N=normalize(vec3(to*.42*on*smoothstep(28.,2.,d)+rough*.28+(vec2(grain,fbm(p*.045+own*30.+9.))-.5)*.42,1.));
  // the damp climbs from the floor
  float wet=smoothstep(60.,-60.,${f(SIDE.foot)}-p.y-130.-(fbm(vec2(p.x*.006,p.y*.003)+30.)-.5)*420.);
  base*=mix(vec3(1.),vec3(.48,.58,.50),wet);
  base*=mix(1.5,.82,smoothstep(300.,1900.,p.x));} // the fire has smoked it, and where only the window lights it, it would be black
`;
