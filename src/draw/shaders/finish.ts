export const BLUR = `in vec2 v;uniform sampler2D s;uniform vec2 d;uniform float cut;out vec4 o;
void main(){vec3 c=vec3(0);float w[5]=float[](.227,.194,.121,.054,.016);
  for(int i=-4;i<=4;i++){vec3 x=min(texture(s,v+d*float(i)*1.35).rgb,vec3(5));if(cut>0.)x*=smoothstep(cut,cut+.8,max(x.r,max(x.g,x.b)));c+=x*w[abs(i)];}o=vec4(c,1);}`;

export const COPY = `in vec2 v;uniform sampler2D s;out vec4 o;void main(){o=texture(s,v);}`;

/** The last pass: rings rippling out, glow round bright things, darker corners, and film-like contrast. A ring is 26 play units thick. */
export const GRADE = `in vec2 v;uniform sampler2D s,near,wide;uniform float zoom;uniform vec2 shake;uniform vec4 wave[4];out vec4 o; // wave: middle, how far out, how hard. Those that run come first
void main(){vec2 q=(v-.5)*zoom+.5+shake,p=(v*2.-1.-uMap.zw)/uMap.xy;
  if(wave[0].w>0.)for(int i=0;i<4;i++){if(wave[i].w<=0.)break;vec2 d=p-wave[i].xy;float l=length(d);if(l>1.){float k=(l-wave[i].z)/26.;q-=d/l*exp(-k*k)*wave[i].w*uMap.xy*.5;}}
  vec3 c=texture(s,q).rgb+texture(near,q).rgb*.26+texture(wide,q).rgb*.30;
  vec2 e=v-.5;c*=1.-dot(e,e)*.8;c*=1.25;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.84));
  c+=(h1(gl_FragCoord.xy+fract(uPicture.w)*61.)-.5)*.016;o=vec4(c,1);}`;
