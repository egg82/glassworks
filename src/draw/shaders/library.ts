import { MOST_FLAMES } from '../../data/light.ts';
import { SHARED_BLOCK } from '../gl.ts';

/**
 * What every program starts with: noise, the shared block, and the only code that turns lights into colour. A material says
 * how it answers the light and never where the light is.
 */
export const LIBRARY = `
layout(std140) uniform ${SHARED_BLOCK} {
  vec4 uMap;        // clip space = place * xy + zw
  vec4 uPicture;    // width and height in pixels, pixels per play unit, seconds
  vec4 uDay;        // place, strength
  vec4 uDayTint;    // colour, reach
  vec4 uFire;
  vec4 uFireTint;
  vec4 uFlameTint;
  vec4 uAir;
  vec4 uFlame[${MOST_FLAMES}]; // those that burn come first, so a loop over them stops at one that doesn't
};
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}

vec3 toLight(vec4 l,vec3 P,float reach,out float power){vec3 d=l.xyz-P;float q=dot(d,d);power=l.w/(1.+q/(reach*reach));return d*inversesqrt(max(q,1.));}

// Light falling on a surface at P that faces N, but for the flames'. day: how much of the window it can see.
vec3 lampsOn(vec3 P,vec3 N,float day){
  float p;vec3 L=toLight(uDay,P,uDayTint.a,p),c=uAir.rgb*(.7+.3*N.z);
  c+=uDayTint.rgb*p*day*max(0.,dot(N,L));
  L=toLight(uFire,P,uFireTint.a,p);c+=uFireTint.rgb*p*max(0.,dot(N,L)*.92+.08);
  return c;
}
vec3 flamesOn(vec3 P,vec3 N){
  vec3 L;float p,f=0.;for(int i=0;i<${MOST_FLAMES};i++){if(uFlame[i].w<=0.)break;L=toLight(uFlame[i],P,uFlameTint.a,p);f+=p*max(0.,dot(N,L)*.88+.12);}
  return uFlameTint.rgb*f;
}
vec3 lightOn(vec3 P,vec3 N,float day){return lampsOn(P,N,day)+flamesOn(P,N);}

// All the light that reaches a place, whichever way it comes: what glass gathers and carries inside it.
vec3 lightAround(vec3 P){
  float p;toLight(uDay,P,uDayTint.a,p);vec3 c=uAir.rgb+uDayTint.rgb*p;toLight(uFire,P,uFireTint.a,p);c+=uFireTint.rgb*p*.8;
  float f=0.;for(int i=0;i<${MOST_FLAMES};i++){if(uFlame[i].w<=0.)break;toLight(uFlame[i],P,uFlameTint.a,p);f+=p;}
  return c+uFlameTint.rgb*f*.5;
}

// The same lights mirrored in a rough or polished surface, seen from straight ahead. tight: 1 dull iron, 60 polished steel.
float gleam(vec3 L,vec3 N,float tight){vec3 H=normalize(L+vec3(0,0,1));return pow(max(0.,dot(N,H)),tight)*(tight+8.)*.04;}
vec3 shineOn(vec3 P,vec3 N,float tight,float day){
  float p;vec3 L=toLight(uDay,P,uDayTint.a,p),c=uDayTint.rgb*p*day*gleam(L,N,tight);
  L=toLight(uFire,P,uFireTint.a,p);c+=uFireTint.rgb*p*gleam(L,N,tight*.6);
  for(int i=0;i<${MOST_FLAMES};i++){if(uFlame[i].w<=0.)break;L=toLight(uFlame[i],P,uFlameTint.a,p);c+=uFlameTint.rgb*p*gleam(L,N,tight);}
  return c;
}
`;
