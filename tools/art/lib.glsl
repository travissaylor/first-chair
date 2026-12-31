#version 300 es
precision highp float; precision highp int;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oNrm;
uniform vec2 uRes; uniform vec4 uBox; uniform float uYaw,uVar,uA,uB,uC,uD; // uBox: left, bottom, right, top of the cell in units, on the picture plane
const float PITCH=.63; float gE;
float sat(float x){return clamp(x,0.,1.);} mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float h1(float n){return fract(sin(n*127.1)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1)*.3+vn(p*4.3)*.15;}
float smin(float a,float b,float k){float h=sat(.5+.5*(b-a)/k);return mix(b,a,h)-k*h*(1.-h);} float smax(float a,float b,float k){return -smin(-a,-b,k);}
float sph(vec3 p,float r){return length(p)-r;} float ell(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);} float rbox(vec3 p,vec3 b,float r){return box(p,b-r)-r;}
float cyl(vec3 p,float r,float h){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h);return min(max(d.x,d.y),0.)+length(max(d,0.));}
float cylx(vec3 p,float r,float h){return cyl(p.yxz,r,h);} float cylz(vec3 p,float r,float h){return cyl(p.xzy,r,h);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;return length(pa-ba*sat(dot(pa,ba)/dot(ba,ba)))-r;}
float cap2(vec3 p,vec3 a,vec3 b,float r0,float r1){vec3 pa=p-a,ba=b-a;float h=sat(dot(pa,ba)/dot(ba,ba));return length(pa-ba*h)-mix(r0,r1,h);}
float cone(vec3 p,float r0,float r1,float h){float t=sat(p.y/h);float r=mix(r0,r1,t);float d=(length(p.xz)-r)*cos(atan((r0-r1)/h));return max(d,max(-p.y,p.y-h));}
float tor(vec3 p,float R,float r){return length(vec2(length(p.xz)-R,p.y))-r;} float torz(vec3 p,float R,float r){return length(vec2(length(p.xy)-R,p.z))-r;}
// A gable roof: ridge along z, half width w, rise h, half length l, thickness t, standing on y=0.
float gable(vec3 p,float w,float h,float l,float t){vec2 n=normalize(vec2(h,w));float d=dot(vec2(abs(p.x),p.y-h),n);return max(max(max(d,-d-t),abs(p.z)-l),-p.y-t*.6);}
float prism(vec3 p,float w,float h,float l){vec2 n=normalize(vec2(h,w));return max(max(dot(vec2(abs(p.x),p.y-h),n),-p.y),abs(p.z)-l);}
void add(inout vec2 r,float d,float m){if(d<r.x)r=vec2(d,m);}
vec3 hx(int c){return pow(vec3((c>>16)&255,(c>>8)&255,c&255)/255.,vec3(1.));}
// Paint helpers. Boards, logs, shingles and stone, all slightly uneven, as if done by hand.
vec3 stroke(vec3 c,vec3 p,float k){float n=fb(p*vec3(.35,.12,.35)+7.),m=vn(p*1.7);return c*(1.+(n-.5)*k+(m-.5)*k*.5);}
vec3 boards(vec3 c,float u,float along,float w){float i=floor(u/w),f=fract(u/w);c*=.88+.24*h1(i+3.);c*=.93+.14*vn(vec3(u*2.,along*.18,i));return c*mix(.62,1.,smoothstep(0.,.13,f)*smoothstep(1.,.9,f));}
vec3 shingles(vec3 c,vec2 q,vec2 s){q/=s;float r=floor(q.y);q.x+=mod(r,2.)*.5;vec2 f=fract(q);c*=.82+.34*h2(vec2(floor(q.x),r));return c*mix(.6,1.,smoothstep(0.,.16,f.y))*mix(.8,1.,smoothstep(0.,.1,f.x)*smoothstep(1.,.9,f.x));}
vec3 stone(vec3 c,vec3 p,float s){vec2 q=vec2(p.x+p.z,p.y)/s;float r=floor(q.y);q.x+=h1(r)*3.;q.x*=.62;vec2 f=fract(q);c*=.72+.5*h2(vec2(floor(q.x),r));return c*mix(.62,1.,smoothstep(0.,.14,f.x)*smoothstep(1.,.86,f.x)*smoothstep(0.,.2,f.y)*smoothstep(1.,.85,f.y));}
// A glowing window with a cross bar. q is centred, s its half size.
bool window_(vec2 q,vec2 s,out vec3 c,out float e,vec3 frame){vec2 a=abs(q);e=0.;if(a.x>s.x+.9||a.y>s.y+.9)return false;c=frame;if(a.x<s.x&&a.y<s.y){if(a.x<.32||abs(q.y-s.y*.15)<.32){c=frame*.95;return true;}float g=.75+.25*vn(vec3(q*.4,2.));c=mix(vec3(.42,.52,.66),vec3(.62,.74,.85),sat(.5+q.y/s.y*.4+q.x/s.x*.2));e=g;}return true;}
