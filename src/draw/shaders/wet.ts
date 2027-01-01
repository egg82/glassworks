import { KIND_NAMES } from '../../data/glass.ts';

/** One vertex: its place in the room, its place in the shape, what it is (see FRAGMENT), and its colour. */
export const WET_SIZES = [2, 2, 4, 3];
export const WET_NAMES = ['p', 'q', 'k', 'c'];

export const WET_VERTEX = `
in vec2 p,q;in vec4 k;in vec3 c;out vec2 P,l;flat out vec4 K;flat out vec3 C;
void main(){P=p;l=q;K=k;C=c;gl_Position=vec4(P*uMap.xy+uMap.zw,0,1);}`;

/** K in glass: 0, its kind, how high in the room the liquid stands, and its turn. */
export const WET_FRAGMENT = `
in vec2 P,l;flat in vec4 K;flat in vec3 C;uniform sampler2D F;out vec4 o;
// Bright places are held down, so that it is never what shines most in the room.
vec3 held(vec3 c){return c/(1.+.9*max(c.r,max(c.g,c.b)));}
void inGlass(){
  float r=texture(F,vec2((l.y+110.)/220.,(K.y+.5)/${KIND_NAMES.length}.)).y,u=l.x/max(r,1.),under=P.y-K.z;
  float a=clamp((r-abs(l.x))*.8,0.,1.)*clamp(under*.6+.5,0.,1.);if(a<=0.)discard;
  float z=sqrt(max(0.,1.-u*u)),s=sin(K.w),t=cos(K.w);vec3 N=normalize(vec3(u*t,u*s,z+.15)),at=vec3(P,z*r);
  // light goes some way into it, so its dark side is never as dark as a stone's would be
  vec3 c=C*(lightOn(at,N,1.)*.85+lightAround(at)*.15);
  c*=1.+.3*smoothstep(5.,1.,under);o=vec4(held(c)*.44*a,a);}
void main(){inGlass();}`;
