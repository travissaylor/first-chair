#define REACH 40.
#define STEPS 90
#define SAFE .8
#define AOD .7
#define EDGE .5
#define WEIGHTS
// A painted wooden figure. uVar pose, uA lean, uB hat, uC board instead of skis, uD body: 0 grown up, 1 child
// Poses: 0 glide, 1 carve, 2 plough, 3 tuck, 4 fallen, 5 stand, 6 and 7 walk, 8 cheer, 9 towed, 10 seated
vec3 gW=vec3(0.);
float ski(vec3 p){p.y-=.12*max(0.,p.z-6.6)*max(0.,p.z-6.6);return rbox(p,vec3(.78,.3,9.),.28);}
vec2 map(vec3 p){
  int v=int(uVar+.5); vec2 r=vec2(1e3,0.); bool board=uC>.5;bool plain_=uC>1.5; float kid=uD; p/=mix(1.,.76,kid);
  float hip=7.2,sh=12.6,crouch=0.,lean=uA; vec3 hl=vec3(3.9,9.,3.2),hr=vec3(-3.9,9.,3.2),fl=vec3(1.7,.9,0.),fr=vec3(-1.7,.9,0.); vec3 torso=vec3(0.,0.,.6); float yl=0.,yr=0.,edge=0.; bool poles=!board,skis=!board;if(plain_){poles=false;skis=false;} vec3 pl=vec3(5.,2.,-5.5),pr=vec3(-5.,2.,-5.5); float roll=0.,pit=0.;
  if(v==0){hip=6.4;sh=11.6;torso.z=1.2;}
  if(v==1){hip=5.7;sh=10.7;torso=vec3(-lean*1.6,0.,1.3);roll=lean*.42;edge=lean*.5;hl=vec3(4.6,8.4-lean*1.6,3.);hr=vec3(-4.6,8.4+lean*1.6,3.);fl.z=lean*1.1;fr.z=-lean*1.1;}
  if(v==2){hip=6.;sh=11.;yl=.38;yr=-.38;fl=vec3(2.7,.9,-1.2);fr=vec3(-2.7,.9,-1.2);hl=vec3(5.4,8.2,2.6);hr=vec3(-5.4,8.2,2.6);pl=vec3(8.,4.,-3.);pr=vec3(-8.,4.,-3.);torso.z=1.;}
  if(v==3){hip=5.2;sh=7.8;torso.z=4.;hl=vec3(1.6,7.,7.4);hr=vec3(-1.6,7.,7.4);pl=vec3(3.6,6.4,-5.);pr=vec3(-3.6,6.4,-5.);}
  if(v==5){hl=vec3(4.4,7.6,1.2);hr=vec3(-4.4,7.6,1.2);pl=vec3(5.,0.,1.4);pr=vec3(-5.,0.,1.4);}
  if(v==6||v==7){float s=v==6?1.:-1.;fl=vec3(1.5,.9+max(0.,-s)*.9,2.*s);fr=vec3(-1.5,.9+max(0.,s)*.9,-2.*s);skis=false;hl=vec3(3.4,12.,2.4);hr=vec3(-3.8,7.6,-1.8*s);if(uC>1.5)hl=vec3(3.8,7.6,1.8*s);poles=false;}
  if(v==8){hip=7.6;sh=13.;hl=vec3(5.4,19.,.6);hr=vec3(-5.4,19.,.6);pl=vec3(8.4,24.,-1.);pr=vec3(-8.4,24.,-1.);edge=.0;}
  if(v==9){hip=6.4;sh=11.8;torso.z=-.6;hl=vec3(1.1,9.6,5.);hr=vec3(-1.1,9.6,5.);poles=false;}
  if(v==10){hip=6.;sh=11.6;fl=vec3(1.7,1.2,5.2);fr=vec3(-1.7,1.2,5.2);torso.z=-.3;hl=vec3(2.8,7.4,3.4);hr=vec3(-2.8,7.4,3.4);poles=false;}
  if(v==4){p.y-=1.7;p.xy=rot(1.35)*p.xy;p.x+=2.;p.y+=6.;hl=vec3(5.6,14.5,2.);hr=vec3(-5.,16.,1.);yl=.6;yr=-.45;fl=vec3(2.6,1.4,2.);fr=vec3(-2.4,.9,-1.6);poles=false;}
  if(board&&v<4){float a=1.15;vec3 q=p;q.xz=rot(-a)*q.xz; hl=vec3(5.8,9.5,1.);hr=vec3(-5.8,9.5+.5*lean,1.);fl=vec3(3.2,1.,0.);fr=vec3(-3.2,1.,0.);torso=vec3(0,0,1.+(v==3?1.5:0.));hip=v==3?5.:5.8;sh=v==3?9.4:10.8;roll=0.;
    if(v==1){pit=lean*.42;}
    vec3 b=p;b.xy=rot(-lean*.45*(v==1?1.:0.))*b.xy;b.y-=.5;b.y-=.02*pow(max(0.,abs(b.z)-5.),2.);add(r,rbox(b,vec3(2.1,.36,9.2),.34),6.);
    q.yz=rot(-pit)*q.yz;p=q;}
  else if(board&&!plain_){vec3 b=p;if(v==5||v==9||v==8){b.y-=.5;add(r,rbox(b,vec3(2.1,.36,9.2),.34),6.);fl=vec3(1.,1.,2.4);fr=vec3(-1.,1.,-2.4);}if(v==10||v==4){b-=vec3(0.,.4,v==10?5.2:0.);if(v==10)b.xz=b.zx;add(r,rbox(b,vec3(2.1,.36,8.),.34),6.);}}
  if(skis){for(int i=0;i<2;i++){vec3 q=p-(i==0?vec3(fl.x,fl.y-.55,fl.z):vec3(fr.x,fr.y-.55,fr.z));q.xz=rot(i==0?yl:yr)*q.xz;q.xy=rot(-edge)*q.xy;add(r,ski(q),1.);}}
  if((v==6||v==7)&&!plain_){vec3 q=p-vec3(3.2,15.,.5);q.yz=rot(-.42)*q.yz;q.xy=rot(.12)*q.xy;if(board)add(r,rbox(p-vec3(-4.6,8.6,0.),vec3(.4,2.2,8.5),.36),6.);else{add(r,rbox(q-vec3(0,-.3,0),vec3(.7,.3,9.5),.28),1.);add(r,rbox(q-vec3(0,.45,.2),vec3(.7,.3,9.5),.28),1.);}}
  vec3 o=vec3(0.,1.,0.); p-=o;p.xy=rot(-roll)*p.xy;p+=o;
  vec3 H=vec3(torso.x*.5,hip,torso.z*.0-.2),S=vec3(torso.x,sh,torso.z);
  if(v==10)H.z=-1.;
  // Legs with a knee, boots
  for(int i=0;i<2;i++){float s=i==0?1.:-1.;vec3 f=i==0?fl:fr;vec3 h=H+vec3(1.45*s,-.2,0.),k=mix(h,f,.5)+vec3(.35*s,.5,1.5-crouch);if(v==10)k=vec3(1.7*s,6.1,5.);float d=min(cap2(p,h,k,1.75,1.45),cap2(p,k,f+vec3(0,.9,-.1),1.4,1.3));add(r,d,3.);add(r,rbox(p-f-vec3(0.,.35,.3),vec3(1.15,1.,1.75),.7),4.);}
  // Body: a tapering jacket
  add(r,smin(cap2(p,H+vec3(0,.6,0),S-vec3(0,.7,0),3.05,2.75),ell(p-H-vec3(0,.6,0),vec3(3.35,2.3,3.05)),.8),2.);
  for(int i=0;i<2;i++){float s=i==0?1.:-1.;vec3 a=S+vec3(2.5*s,-.7,0.),h=i==0?hl:hr;vec3 e=mix(a,h,.5)+vec3(.9*s,-.8,-.5);if(v==8)e=mix(a,h,.5)+vec3(1.*s,0.,0.);add(r,min(cap2(p,a,e,1.4,1.25),cap2(p,e,h,1.25,1.1)),2.);add(r,sph(p-h,1.35),5.);if(poles){vec3 t=i==0?pl:pr;add(r,cap(p,h,t,.26),8.);add(r,sph(p-mix(h,t,.93),.62),8.);}}
  // Head
  vec3 h=S+vec3(0.,v==3?3.:3.9,v==3?2.4:.4); vec3 q=p-h; add(r,sph(q,3.35),7.); add(r,sph(q-vec3(0.,-.95,3.3),.72),9.);
  // Scarf, then hats: 0 bobble, 1 helmet with goggles, 2 floppy tassel, 3 earflaps
  add(r,tor(p-S-vec3(0.,1.15,.2),2.1,.85),10.);
  int hat=int(uB+.5);
  if(hat==0){add(r,max(sph(q-vec3(0,.35,-.1),3.62),-(q.y-.9)),11.);add(r,tor(q-vec3(0,1.15,-.1),3.15,.72),12.);add(r,sph(q-vec3(0.,4.5,-.2),1.35),12.);}
  if(hat==1){add(r,max(sph(q-vec3(0,.3,-.25),3.75),-(q.y+.2+.35*q.z*.6)),11.);add(r,max(abs(length(q-vec3(0,.2,0))-3.6)-.35,max(abs(q.y-.65)-1.05,-q.z+.6)),13.);}
  if(hat==2){add(r,max(sph(q-vec3(0,.35,-.1),3.62),-(q.y-.9)),11.);add(r,cap2(q,vec3(0.,3.,-.4),vec3(2.4,4.6,-1.6),1.9,.9),11.);add(r,cap2(q,vec3(2.4,4.6,-1.6),vec3(3.9,2.4,-2.2),.9,.5),11.);add(r,sph(q-vec3(4.,1.5,-2.2),1.),12.);add(r,tor(q-vec3(0,1.15,-.1),3.15,.6),12.);}
  if(hat==3){add(r,max(sph(q-vec3(0,.4,-.2),3.7),-(q.y-.8)),11.);add(r,cap2(vec3(abs(q.x),q.yz),vec3(3.2,1.,-.2),vec3(3.3,-2.2,.3),1.1,.8),12.);add(r,max(tor(q-vec3(0,1.4,0.),3.1,.95),-q.z+1.4),12.);}
  r.x*=mix(1.,.76,kid); return r;}
vec4 paint(float m,vec3 p,vec3 n){vec3 c=vec3(.9);p/=mix(1.,.76,uD); float s=.9+.2*vn(p*1.1);
  if(m<1.5){c=hx(0x2b3150)*(p.z>5.5?2.2:1.);c=mix(c,hx(0xf0c84a),step(3.2,p.z)*step(p.z,4.6)*step(.5,n.y));}
  else if(m<2.5){gW.r=1.;c=vec3(.97)*s;c*=1.-.24*smoothstep(.75,.95,sin(p.y*2.1));}
  else if(m<3.5){gW.g=1.;c=vec3(.95)*s;} else if(m<4.5)c=hx(0x3a3646); else if(m<5.5)c=hx(0x44506e); else if(m<6.5){c=hx(0xe8e3d2);gW.b=.55;c*=.75+.3*step(0.,sin(p.z*1.1));}
  else if(m<7.5){c=hx(0xf3c39c); // the face
    vec3 q=p; c=mix(c,hx(0xe98a78),.55*smoothstep(.75,.55,abs(n.x)*0.+length(vec2(abs(n.x)-.62,n.y+.36))*2.)*step(0.,n.z)); vec2 e=vec2(abs(n.x)-.35,n.y+.06); if(n.z>0.&&length(e*vec2(1.05,.8))<.15)c=hx(0x2a2233);}
  else if(m<8.5)c=hx(0x4b5272); else if(m<9.5)c=hx(0xe89a7c); else if(m<10.5){gW.b=.8;c=vec3(.96)*(.8+.2*sin(p.y*4.));} else if(m<11.5){gW.b=1.;c=vec3(.95)*(.86+.14*sin(p.y*3.4+sin(atan(p.x,p.z)*9.)*.6));}
  else if(m<12.5)c=hx(0xf7efe0)*(.9+.1*sin(atan(p.x,p.z)*22.)); else c=mix(hx(0x2f3d63),hx(0xf2a24c),smoothstep(-.3,.7,n.y+n.x*.4));
  return vec4(c,1.);}
