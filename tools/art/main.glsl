vec2 M(vec3 p){p.xz=rot(uYaw)*p.xz;return map(p);}
void main(){
  vec2 f=gl_FragCoord.xy/uRes, q=mix(uBox.xy,uBox.zw,f);
  float cp=cos(PITCH),sp=sin(PITCH); vec3 V=vec3(0.,sp,cp),U=vec3(0.,cp,-sp),R=vec3(1,0,0); // toward the camera, up and right on the picture plane
  vec3 ro=R*q.x+U*q.y+V*REACH, rd=-V; float t=0.; vec2 r=vec2(1e3,0.); bool hit=false;
  for(int i=0;i<STEPS;i++){vec3 p=ro+rd*t;r=M(p);if(r.x<.012){hit=true;break;}t+=r.x*SAFE;if(t>REACH*2.)break;}
  if(!hit){oCol=vec4(0);oNrm=vec4(.5,.5,0,0);return;}
  vec3 p=ro+rd*t; vec2 e=vec2(.05,0.); vec3 n=normalize(vec3(M(p+e.xyy).x-M(p-e.xyy).x,M(p+e.yxy).x-M(p-e.yxy).x,M(p+e.yyx).x-M(p-e.yyx).x));
  float ao=0.,s=1.; for(int i=1;i<6;i++){float d=float(i)*AOD;ao+=(d-M(p+n*d).x)*s;s*=.62;} ao=sat(1.-ao*(.42/AOD));
  vec3 lp=p,ln=n; lp.xz=rot(uYaw)*lp.xz; ln.xz=rot(uYaw)*ln.xz; gE=0.;
  vec4 c=paint(r.y,lp,ln); float rim=sat(dot(n,V)); c.rgb*=mix(.66,1.,ao); c.rgb*=mix(EDGE,1.,smoothstep(.0,.42,rim)); c.rgb=mix(c.rgb,c.rgb*vec3(.86,.9,1.12),(1.-ao)*.5);
  vec3 vN=vec3(dot(n,R),dot(n,U),dot(n,V)); oCol=vec4(sat(c.r),sat(c.g),sat(c.b),1.);
#ifdef WEIGHTS
  oNrm=vec4(gW,1.);
#else
  oNrm=vec4(vN.xy*.5+.5,sat(gE),1.);
#endif
}
