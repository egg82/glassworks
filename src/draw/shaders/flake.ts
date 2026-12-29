/**
 * A snowflake of clear glass, drawn whole from one square. The room shows through it, and its edges catch the light: cold from the window up on the left, and a little warm from the furnace on the right.
 * `L` is the place in the flake as it is seen from in front, in arm lengths. C.r: which shape, C.g: how much it glints, C.b: how brightly it waits to go off, C.a: an arm's length. K.y: how it is turned on the wall, K.z: how wide it shows.
 */
export const FLAKE = `
// a line of light from a to b, r thick to each side, as the streak of light is
float stroke(vec2 p,vec2 a,vec2 b,float r){vec2 v=b-a;float t=dot(p-a,v)/dot(v,v);if(t<0.||t>1.)return 0.;float d=length(p-a-v*t)/r,g=max(0.,1.-d*d);return g*g*g;}
// one bar of glass, from its foot along 'way' to its point: its outline, which is all that shows of it but a faint body
vec3 flakeBar(vec2 from,vec2 way,float len,float wid){
  vec2 across=vec2(-way.y,way.x),size=vec2(K.z,1)*C.a,p=L*size,end=from+way*len,neck=from+way*(len-wid);mat2 turn=mat2(cos(K.y),sin(K.y),-sin(K.y),cos(K.y));
  float thin=.3+.7*K.z;vec3 c=vec3(.16,.5,.85)*((.34+.2*C.g)*thin+C.b)*stroke(p,from*size,end*size,5.5);
  vec2 line[5]=vec2[](from+across*wid,neck+across*wid,end,neck-across*wid,from-across*wid);
  for(int i=1;i<5;i++){vec2 a=line[i-1]*size,b=line[i]*size,d=turn*normalize(b-a);
    // how far this edge faces the window, from -1 to 1. The one that faces away shows only what the furnace gives it
    float faces=.8*d.y-.6*d.x,edge=stroke(p,a,b,1.2);
    c+=(faces>0.?vec3(.55,.85,1)*((.12+.6*faces)*thin+C.b):vec3(1,.55,.28)*((.12-.12*faces)*thin+C.b))*edge;
    if(faces>0.)c+=1.1*C.g*faces*stroke(p,a,b,1.6);}
  return c;}
vec4 flake(){
  // the arm nearest this place, the first of which points up. Its side branches as how far out and how long, twice over
  const float SIXTH=1.0471976,HALF=.15;float at=floor((atan(L.y,L.x)+1.5707963)/SIXTH+.5)*SIXTH-1.5707963;
  vec2 arm=vec2(cos(at),sin(at));int shape=int(C.r+.5);
  vec4 b=shape==0?vec4(.48,.36,0,0):shape==1?vec4(.6,.42,0,0):vec4(.4,.26,.7,.24);
  vec3 c=flakeBar(arm*HALF*1.7,arm,1.-HALF*1.7,HALF);
  for(float side=-1.;side<2.;side+=2.){
    vec2 way=mat2(.5,.8660254*side,-.8660254*side,.5)*arm;
    c+=flakeBar(arm*b.x,way,b.y,HALF*.8);
    if(b.w>0.)c+=flakeBar(arm*b.z,way,b.w,HALF*.8);}
  return vec4(c,0);}
`;
