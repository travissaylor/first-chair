#define REACH 90.
#define STEPS 150
#define SAFE .5
#define AOD 1.6
#define EDGE .8
// uVar: 0-3 firs, 4 larch, 5 a small bush, 6 stump, 7 and 8 rocks, 9 fallen log
float fir(vec3 p,float H,float R,float n,float sd,float droop){
  float d=cyl(p-vec3(0,4,0),1.7,5.); float a=atan(p.z,p.x),r=length(p.xz);
  for(float i=0.;i<n;i++){float t=i/(n-1.),y=mix(7.,H-7.,pow(t,.92)),rr=mix(R,3.1,pow(t,.86))*(.92+.16*h1(i+sd)),k=floor(mix(11.,5.,t)+h1(i*3.+sd)*2.);
    float w=.5+.5*cos(a*k+h1(i+sd*7.)*6.28),w2=.5+.5*cos(a*(k*2.+1.)+i); float rad=rr*(.70+.24*w+.08*w2); float hh=mix(15.,10.,t);
    vec3 q=p; q.y-=y-droop*pow(r/rr,2.)*(.5+.6*w); float tt=q.y/hh; float edge=mix(rad,.3,sat(tt)); float dd=max((r-edge)*.72,max(-q.y-1.1*(1.-r/rr),q.y-hh)); d=min(d,dd);}
  return d;}
vec2 map(vec3 p){int v=int(uVar+.5);vec2 r=vec2(1e3,0.);
  if(v==0)add(r,fir(p,58.,16.,7.,1.,4.),1.); if(v==1)add(r,fir(p,66.,14.5,8.,5.,5.),1.); if(v==2)add(r,fir(p,48.,15.5,6.,9.,3.),2.); if(v==3)add(r,fir(p,54.,12.5,7.,13.,6.),2.);
  if(v==4){float d=cap2(p,vec3(0),vec3(.6,50.,0),1.9,.5);float a=atan(p.z,p.x),rr=length(p.xz);for(float i=0.;i<9.;i++){float y=9.+i*4.5,L=mix(14.,4.,i/8.);for(float j=0.;j<4.;j++){float b=j*1.57+i*1.1;vec3 e=vec3(cos(b)*L,4.+h1(i+j)*4.,sin(b)*L);d=min(d,cap2(p-vec3(0,y,0),vec3(0),e,.62,.3));}}add(r,d,3.);
    float q=1e3;for(float i=0.;i<8.;i++){float y=13.+i*4.8,L=mix(11.5,3.2,i/7.);q=min(q,ell(p-vec3(0,y,0),vec3(L,3.1,L))+(fb(p*.55)-.42)*6.);}add(r,max(q,-(fb(p*.9+3.)-.52)*4.),4.);}
  if(v==5){float d=1e3;for(float i=0.;i<5.;i++){float b=i*1.35;d=smin(d,sph(p-vec3(cos(b)*5.*h1(i+1.),3.5+2.5*h1(i),sin(b)*4.),4.4),1.5);}add(r,d+(fb(p*.8)-.5)*1.8,2.);}
  if(v==6){add(r,cyl(p-vec3(0,1.6,0),2.4,2.),5.);}
  if(v==7||v==8){float sd=float(v);vec3 q=p;q.xz=rot(sd)*q.xz;float d=1e3;for(float i=0.;i<4.;i++){vec3 c=vec3((h1(i+sd)-.5)*16.,h1(i+sd*2.)*3.,(h1(i+sd*3.)-.5)*9.);vec3 u=q-c;u.xy=rot(h1(i*5.+sd)*1.2-.6)*u.xy;d=min(d,rbox(u,vec3(6.,7.,5.)*(.55+.7*h1(i+sd*4.)),1.6));}add(r,d+(fb(p*.35)-.5)*3.,6.);}
  if(v==9){add(r,cap(p-vec3(0,2,0),vec3(-13,0,-2),vec3(13,0,2),2.1),5.);add(r,cap(p-vec3(4,3,0),vec3(0),vec3(3,5,1),.8),5.);}
  return r;}
vec4 paint(float m,vec3 p,vec3 n){vec3 c=vec3(1,0,1);float s=fb(p*vec3(.5,.22,.5)+uVar*9.);
  if(m<1.5)c=mix(hx(0x1f4a48),hx(0x3d7a62),smoothstep(.3,.75,s)); else if(m<2.5)c=mix(hx(0x2a5247),hx(0x588a5c),smoothstep(.3,.75,s)); else if(m<3.5)c=stroke(hx(0x6d4c3d),p,.5); else if(m<4.5)c=mix(hx(0xb06a2c),hx(0xe6ab4b),smoothstep(.3,.7,s));
  else if(m<5.5){c=stroke(hx(0x7a5540),p,.5);if(n.y>.8||abs(n.x)>.93)c=mix(hx(0xd9ae7c),hx(0xb78453),smoothstep(.4,.6,sin(length(p.xz)*5.)*.5+.5));} else c=mix(hx(0x565a72),hx(0x8d8ea2),smoothstep(.3,.72,fb(p*.4)));
  if(m<2.5){c*=.72+.42*smoothstep(3.,56.,p.y);if(length(p.xz)<2.&&p.y<8.)c=hx(0x5b4036);}
  return vec4(c,1.);}
