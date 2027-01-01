#define REACH 130.
#define STEPS 170
#define SAFE .72
#define AOD 1.5
#define EDGE .78
// The buildings. uVar says which, uA is the level from 1 to 3. x is right, y up, z toward the viewer.
// Materials: 1 wall, 2 roof, 3 stone, 4 cream trim, 5 dark wood, 6 metal, 7 lit glass, 8 red paint, 9 striped cloth, 10 pale wood, 11 packed snow, 13 brass, 14 black, 15 green, 17 flame, 18 blue, 19 water, 20 logs, 21 lit bulb, 22 orange, 23 sign board
float dbox(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
vec4 dims(int v,int L){ // half width, wall height, half depth, roof rise
  float l=float(L-1);
  if(v==0)return vec4(9.5+l*1.2,11.,7.,8.); if(v==1)return vec4(15.+l*1.5,12.,8.,9.); if(v==2)return vec4(11.+l*.6,14.,9.,10.); if(v==3)return vec4(11.,12.,8.,8.5);
  if(v==5)return vec4(17.+l*3.,15.+l*1.5,11.,7.); if(v==6)return vec4(10.,12.,8.,7.); if(v==7)return vec4(22.+l*2.,22.+(L==3?3.:0.),14.,16.); if(v==9)return vec4(14.+l,12.,9.,5.);
  if(v==11)return vec4(7.5,12.,6.,6.); if(v==12)return vec4(12.,12.,8.,8.); if(v==13)return vec4(10.+l*2.,11.,6.,5.); if(v==15)return vec4(24.,31.+(L>1?8.:0.),14.,15.);
  if(v==20)return vec4(10.,12.,8.,9.); if(v==21)return vec4(9.,15.,9.,10.); if(v==22)return vec4(13.,10.,8.,8.); if(v==23)return vec4(7.,16.,8.,8.);
  return vec4(10.,10.,8.,8.);}
void shell(inout vec2 r,vec3 p,vec4 d,float o,bool cross_){vec3 q=cross_?p.zyx:p;float w=cross_?d.z:d.x,l=cross_?d.x:d.z;
  add(r,box(p-vec3(0,d.y*.5,0),vec3(d.x,d.y*.5,d.z)),1.);add(r,prism(q-vec3(0,d.y-.02,0),w,d.w,l-.01),1.);
  float k=d.w/w;add(r,gable(q-vec3(0,d.y-o*k+.9,0),w+o,d.w+o*k,l+o*.8,1.5),2.);
  add(r,gable(q-vec3(0,d.y-o*k+.5,0),w+o+.2,d.w+o*k,l+o*.8+.35,1.1),4.);
  add(r,rbox(p-vec3(0,.6,0),vec3(d.x+.7,1.,d.z+.7),.3),3.);}
void chimney(inout vec2 r,vec3 p,float h){add(r,rbox(p-vec3(0,h*.5,0),vec3(1.7,h*.5,1.7),.25),3.);add(r,rbox(p-vec3(0,h,0),vec3(2.2,.6,2.2),.2),3.);add(r,cyl(p-vec3(0,h+1.2,0),.8,1.),14.);}
void porch(inout vec2 r,vec3 p,float w,float h,float dep){vec3 q=p;q.y-=h;q.yz=rot(-.42)*q.yz;add(r,rbox(q,vec3(w,.5,dep),.2),2.);vec3 a=vec3(abs(p.x),p.yz);add(r,cap(a,vec3(w-1.,0.,dep-.6),vec3(w-1.,h-1.6,dep-.6),.5),10.);}
void lantern(inout vec2 r,vec3 p){add(r,rbox(p,vec3(.7,1.,.7),.3),21.);add(r,cone(p-vec3(0,1.,0),1.2,.1,1.),14.);}
void skiPair(inout vec2 r,vec3 p,float m){add(r,rbox(p-vec3(-.7,5.4,0.),vec3(.55,5.4,.2),.18),m);add(r,rbox(p-vec3(.7,5.4,.0),vec3(.55,5.4,.2),.18),m);}
float gn(float x,float n){return clamp(floor(x+.5),-n,n);}
void bench(inout vec2 r,vec3 p){add(r,rbox(p-vec3(0,2.2,0),vec3(4.2,.35,1.1),.2),10.);add(r,rbox(p-vec3(0,4.4,-1.1),vec3(4.2,.9,.25),.2),10.);vec3 a=vec3(abs(p.x),p.yz);add(r,box(a-vec3(3.2,1.1,0.),vec3(.35,1.1,.9)),5.);}
void table_(inout vec2 r,vec3 p,float m){add(r,cyl(p-vec3(0,3.6,0),2.6,.25),10.);add(r,cyl(p-vec3(0,1.8,0),.4,1.8),5.);add(r,cyl(p-vec3(0,7.,0),.25,4.),5.);add(r,cone(p-vec3(0,9.2,0),4.6,.2,2.6),m);}
void railing(inout vec2 r,vec3 p,float w,float h){add(r,rbox(p-vec3(0,h,0),vec3(w,.32,.32),.2),10.);add(r,rbox(p-vec3(0,h*.55,0),vec3(w,.2,.2),.1),10.);vec3 q=p;q.x-=3.*gn(q.x/3.,floor(w/3.));add(r,box(q-vec3(0,h*.5,0),vec3(.3,h*.5,.3)),10.);}
vec2 map(vec3 p){int v=int(uVar+.5);int L=int(uA+.5);vec2 r=vec2(1e3,0.);vec4 d=dims(v,L);vec3 ax=vec3(abs(p.x),p.yz);
  if(v==0){ // cocoa shack: a hatch under a striped awning, and a cup on the roof
    shell(r,p,d,2.,false);vec3 q=p-vec3(0,8.6,d.z+2.);q.yz=rot(-.5)*q.yz;add(r,rbox(q,vec3(d.x-1.4,.35,2.8),.2),9.);add(r,rbox(p-vec3(0,4.4,d.z+1.),vec3(d.x-1.6,.4,1.5),.2),10.);
    vec3 c=p-vec3(0,d.y+d.w+4.2,2.);add(r,max(cap2(c,vec3(0,-2.,0),vec3(0,2.4,0),2.5,3.1),c.y-2.4),8.);add(r,cyl(c-vec3(0,2.3,0),2.5,.3),11.);add(r,torz(c-vec3(3.4,.3,0),1.5,.5),8.);add(r,cyl(c-vec3(0,-3.4,0),.7,1.6),5.);
    if(L>1){vec3 e=p-vec3(d.x+4.6,0,0);add(r,box(e-vec3(0,4.6,0),vec3(4.8,4.6,5.6)),1.);vec3 s=e-vec3(.6,10.,0);s.xy=rot(.3)*s.xy;add(r,rbox(s,vec3(6.4,.6,7.),.2),2.);vec3 a=e-vec3(0,7.6,6.6);a.yz=rot(-.5)*a.yz;add(r,rbox(a,vec3(4.4,.3,2.4),.2),9.);}
    if(L>2){porch(r,p-vec3(-d.x-4.,0,1.),4.6,10.,5.);vec3 s=p-vec3(-d.x-4.,0,1.);add(r,rbox(s-vec3(0,2.6,0),vec3(1.7,2.,1.6),.4),14.);add(r,cyl(s-vec3(0,8.,-.5),.55,7.),14.);add(r,box(s-vec3(0,2.6,1.7),vec3(1.,.8,.15)),17.);bench(r,s-vec3(0,0,4.6));}
    else chimney(r,p-vec3(-5.,d.y+1.,-3.),8.);}
  if(v==1){ // boot room: skis along the wall and a great boot for a sign
    shell(r,p,d,2.2,true);for(float i=0.;i<5.;i++){vec3 q=p-vec3(-d.x+3.+i*2.9,.4,d.z+1.3);q.yz=rot(-.13)*q.yz;q.xy=rot((h1(i)-.5)*.16)*q.xy;skiPair(r,q,i<1.?8.:i<2.?18.:i<3.?13.:i<4.?15.:22.);}
    add(r,rbox(p-vec3(0,6.8,d.z+.9),vec3(d.x-1.,.3,.4),.1),5.);vec3 b=p-vec3(d.x-4.5,d.y+8.6,d.z-2.);add(r,rbox(b,vec3(1.7,3.4,1.8),.9),8.);add(r,rbox(b-vec3(1.6,-2.5,0.),vec3(3.1,1.4,1.8),.9),8.);add(r,rbox(b-vec3(1.5,-4.,0),vec3(3.5,.5,2.),.3),14.);add(r,rbox(b-vec3(0,3.2,0),vec3(2.,.6,2.1),.4),4.);add(r,cyl(b-vec3(0,-6.,0),.6,2.),5.);
    if(L>1){vec3 e=p-vec3(-d.x-5.,0,0);add(r,box(e-vec3(0,4.6,-.5),vec3(5.4,4.6,6.)),1.);vec3 s=e-vec3(0.,10.2,-.5);s.xy=rot(-.25)*s.xy;add(r,rbox(s,vec3(7.,.6,7.6),.2),2.);}
    if(L>2){chimney(r,p-vec3(5.,d.y+2.,-3.),13.);chimney(r,p-vec3(-6.,d.y+2.,-3.),13.);}}
  if(v==2){ // ski school: red boards, white trim, a bell
    shell(r,p,d,2.,false);vec3 t=p-vec3(0,d.y+d.w-2.,-1.);add(r,box(t-vec3(0,3.,0),vec3(3.2,4.,3.2)),4.);add(r,box(ax-vec3(3.2,d.y+d.w+5.8,2.2),vec3(.5,2.4,.5)),4.);add(r,box(vec3(ax.x,p.y,abs(p.z+1.))-vec3(2.8,d.y+d.w+5.6,2.8),vec3(.5,2.6,.5)),4.);add(r,cone(t-vec3(0,10.,0),4.6,.1,6.5),2.);add(r,max(cap2(t,vec3(0,5.8,0),vec3(0,8.2,0),1.9,.8),-(t.y-5.6)),13.);add(r,sph(t-vec3(0,17.,0),.7),13.);
    add(r,box(p-vec3(0,1.6,d.z+2.),vec3(3.6,.5,2.)),3.);
    if(L>1){vec4 e=vec4(8.,10.,7.,7.);vec2 s=vec2(1e3,0.);shell(s,p-vec3(-d.x-7.,0,-.5),e,1.6,true);if(s.x<r.x)r=s;}
    if(L>2){vec4 e=vec4(8.,10.,7.,7.);vec2 s=vec2(1e3,0.);shell(s,p-vec3(d.x+7.,0,-.5),e,1.6,true);if(s.x<r.x)r=s;add(r,cylz(p-vec3(0,d.y+4.,d.z+.4),2.4,.5),23.);}}
  if(v==3){ // patrol: orange, with a lantern mast
    shell(r,p,d,2.,false);vec3 m=p-vec3(d.x-1.5,0,d.z+2.);add(r,cyl(m-vec3(0,13.,0),.45,13.),6.);add(r,box(m-vec3(3.2,23.,0),vec3(3.,2.,.18)),22.);lantern(r,m-vec3(0,27.,0));
    add(r,box(p-vec3(0,d.y+3.,d.z+.35),vec3(1.1,3.4,.4)),4.);add(r,box(p-vec3(0,d.y+3.,d.z+.35),vec3(3.4,1.1,.4)),4.);
    if(L>1){vec3 s=p-vec3(-d.x-5.,0,4.);s.xz=rot(.5)*s.xz;add(r,rbox(s-vec3(0,2.4,0),vec3(2.4,.8,6.),.5),22.);add(r,rbox(vec3(abs(s.x),s.yz)-vec3(1.8,.5,0.),vec3(.3,.4,7.),.2),6.);add(r,cap(vec3(abs(s.x),s.yz),vec3(1.8,2.6,-6.),vec3(1.4,7.,-9.),.3),10.);add(r,rbox(s-vec3(0,3.6,.6),vec3(2.,.8,4.),.6),8.);}
    if(L>2){vec3 k=p-vec3(d.x+7.,0,1.);vec4 e=vec4(4.,4.6,4.,3.4);vec2 s=vec2(1e3,0.);shell(s,k,e,1.,false);if(s.x<r.x)r=s;add(r,cylz(k-vec3(0,2.6,4.),2.,.4),14.);vec3 g=p-vec3(d.x+4.5,0,9.);add(r,cap2(g,vec3(0,2.6,-2.),vec3(0,3.,1.6),1.7,1.5),5.);add(r,sph(g-vec3(.2,5.,2.6),1.6),10.);add(r,sph(g-vec3(.2,4.5,4.),.8),14.);add(r,cap2(vec3(abs(g.x),g.yz),vec3(1.2,5.8,2.4),vec3(1.8,4.2,2.5),.6,.5),5.);add(r,cap(vec3(abs(g.x),abs(g.z)*1.,g.y).xzy,vec3(1.,0.,1.6),vec3(1.,2.4,1.6),.5),5.);add(r,cap2(g,vec3(0,3.4,-3.4),vec3(.8,5.8,-4.6),.6,.4),5.);}}
  if(v==4){ // waffle hut: all roof, with a waffle as big as a door
    float w=11.+float(L-1),h=21.+float(L-1)*1.5;add(r,prism(p-vec3(0,1.,0),w-.8,h-1.,8.),1.);add(r,gable(p-vec3(0,.4,0),w+1.6,h+1.8,10.,1.4),2.);add(r,gable(p,w+1.8,h+1.8,10.4,1.),4.);add(r,box(p-vec3(0,1.,0),vec3(w+1.,1.,11.)),10.);
    vec3 s=p-vec3(0,h+4.6,8.);add(r,cylz(s,4.,.8),13.);add(r,torz(s,4.,.5),5.);add(r,cyl(p-vec3(0,h+.6,7.6),.5,2.),5.);
    vec3 a=p-vec3(0,8.8,11.);a.yz=rot(-.5)*a.yz;add(r,rbox(a,vec3(5.6,.3,2.4),.2),9.);add(r,rbox(p-vec3(0,4.6,9.6),vec3(5.4,.4,1.4),.2),10.);chimney(r,p-vec3(4.8,h*.5,-3.),h*.62);
    if(L>1){vec3 e=p-vec3(-w-4.,0,1.);add(r,box(e-vec3(0,4.4,0),vec3(5.,4.4,5.)),1.);vec3 q=e-vec3(-.5,9.6,0);q.xy=rot(-.3)*q.xy;add(r,rbox(q,vec3(6.6,.6,6.4),.2),2.);}
    if(L>2){vec3 e=p-vec3(w+5.,0,1.);add(r,box(e-vec3(0,4.4,0),vec3(5.,4.2,5.)),7.);add(r,rbox(e-vec3(0,9.,0),vec3(6.,.6,6.),.3),2.);table_(r,p-vec3(w+7.,0,10.),9.);}}
  if(v==5){ // groomer shed
    shell(r,p,d,2.,true);float n=L>1?1.:0.;vec3 q=p;q.x-=n>0.?(p.x>0.?d.x*.5:-d.x*.5):0.;add(r,box(q-vec3(0,5.6,d.z+.2),vec3(6.4,5.6,.4)),14.);add(r,max(box(q-vec3(0,5.8,d.z+.3),vec3(7.4,6.4,.6)),-box(q-vec3(0,5.4,d.z),vec3(6.4,5.8,3.))),4.);
    vec3 g=q-vec3(0,0,d.z-2.);add(r,rbox(g-vec3(0,4.2,0),vec3(3.6,2.4,4.),.6),8.);add(r,rbox(g-vec3(0,7.6,-1.),vec3(2.8,1.9,2.6),.5),7.);add(r,rbox(vec3(abs(g.x),g.yz)-vec3(4.,1.8,0),vec3(1.4,1.8,5.),.8),14.);
    add(r,rbox(p-vec3(d.x+3.,1.6,4.),vec3(1.6,1.6,1.6),.5),18.);add(r,rbox(p-vec3(d.x+3.2,4.4,4.),vec3(1.3,1.2,1.3),.5),18.);
    if(L>2){vec3 c=p-vec3(-d.x-3.,0,2.);add(r,box(c-vec3(0,13.,0),vec3(1.,13.,1.)),22.);add(r,cap(c,vec3(0,26.,0),vec3(-1.,27.,12.),.8),22.);add(r,cap(c,vec3(-1.,27.,11.5),vec3(-1.,19.,11.5),.25),14.);add(r,cylx(c-vec3(0,21.,0),2.6,1.4),6.);}}
  if(v==6){ // pump house: stone, pipes and a round tank
    shell(r,p-vec3(6.,0,0),d,1.6,false);float hh=17.+float(L-1)*3.;vec3 t=p-vec3(-9.,0,-1.);add(r,cyl(t-vec3(0,hh*.5+3.,0),6.4,hh*.5),20.);add(r,cone(t-vec3(0,hh+3.,0),7.6,.2,5.),2.);vec3 q=t;q.y=mod(q.y-1.,5.)-2.5;if(t.y>3.&&t.y<hh+2.)add(r,tor(q,6.45,.4),6.);vec3 a=vec3(abs(t.x),t.y,abs(t.z));add(r,cap(a,vec3(4.4,0,4.4),vec3(4.,3.6,4.),.8),5.);
    if(L>1){vec3 u=p-vec3(-9.,0,-15.);add(r,cyl(u-vec3(0,14.,0),6.,12.),20.);add(r,cone(u-vec3(0,26.,0),7.2,.2,5.),2.);}
    float pd=min(cap(p,vec3(-3.,3.,8.5),vec3(14.,3.,8.8),1.05),cap(p,vec3(14.,3.,8.8),vec3(19.5,3.,8.8),1.05));add(r,pd,18.);add(r,cylx(p-vec3(1.,3.,8.6),1.7,.6),18.);add(r,torz(p-vec3(10.,5.6,9.6),1.8,.34),8.);add(r,cap(p,vec3(10.,3.,8.8),vec3(10.,5.6,9.4),.4),6.);
    if(L>2){add(r,cap(p,vec3(-3.,6.,8.5),vec3(19.,6.,8.6),.8),18.);add(r,cylx(p-vec3(17.,3.,8.6),2.2,2.),22.);}}
  if(v==7){ // lodge: a great chalet
    shell(r,p,d,3.4,false);add(r,box(p-vec3(0,4.,0),vec3(d.x+.6,4.2,d.z+.6)),3.);vec3 b=p-vec3(0,12.6,d.z+3.);add(r,box(b,vec3(d.x+.6,.6,3.4)),10.);railing(r,b-vec3(0,.6,3.1),d.x+.4,3.6);vec3 a=vec3(abs(p.x)-d.x+1.,p.y,p.z-d.z-5.6);add(r,box(a-vec3(0,6.5,0),vec3(.8,6.5,.8)),10.);
    chimney(r,p-vec3(12.,d.y+2.,-5.),L>2?19.:17.);if(L>2)add(r,rbox(p-vec3(12.,d.y+7.,-5.),vec3(3.4,8.,3.),.4),3.);add(r,box(p-vec3(0,3.8,d.z+.8),vec3(3.2,3.8,.6)),5.);
    if(L>1){vec3 t=p-vec3(d.x+11.,0,4.);add(r,box(t-vec3(0,1.6,0),vec3(11.,1.6,13.)),10.);railing(r,t-vec3(0,3.2,12.6),10.6,3.4);table_(r,t-vec3(-4.,3.2,4.),9.);table_(r,t-vec3(5.,3.2,-3.),8.);}
    if(L>2){add(r,box(p-vec3(0,d.y+3.,d.z+.4),vec3(7.,6.,.7)),7.);vec3 e=p-vec3(-d.x-8.,0,0);vec2 s=vec2(1e3,0.);shell(s,e,vec4(9.,15.,11.,9.),2.4,true);if(s.x<r.x)r=s;}}
  if(v==8){ // weather mast
    float h=34.+float(L-1)*5.;vec3 a=vec3(abs(p.x),p.y,abs(p.z));float k=mix(3.6,.8,sat(p.y/h));add(r,max(length(a.xz-vec2(k))-.42,max(-p.y,p.y-h)),8.);float seg=floor(p.y/5.);float f=fract(p.y/5.)*2.-1.;float kk=k;if(p.y<h-1.&&p.y>0.){add(r,max(abs(abs(p.x)-abs(f)*kk)*.7-.22,abs(a.z-kk)-.25),4.);add(r,max(abs(abs(p.z)-abs(f)*kk)*.7-.22,abs(a.x-kk)-.25),4.);}
    vec3 t=p-vec3(0,h,0);add(r,cyl(t-vec3(0,2.,0),.35,3.),6.);for(float i=0.;i<3.;i++){float b=i*2.1+.4;vec3 e=vec3(cos(b),0.,sin(b))*3.6;add(r,cap(t-vec3(0,4.6,0),vec3(0),e,.25),6.);add(r,max(sph(t-vec3(0,4.6,0)-e,1.3),-sph(t-vec3(0,4.6,0)-e*1.12,1.1)),22.);}
    add(r,cap(t,vec3(-5.,.4,0),vec3(6.,.4,0),.3),6.);add(r,box(t-vec3(6.,.4,0),vec3(2.,1.5,.2)),8.);
    vec3 b=p-vec3(8.,0,3.);add(r,box(vec3(abs(b.x),b.y,abs(b.z))-vec3(2.4,2.6,1.8),vec3(.3,2.6,.3)),4.);add(r,rbox(b-vec3(0,7.,0),vec3(3.2,2.4,2.6),.3),4.);add(r,rbox(b-vec3(0,9.8,0),vec3(3.8,.5,3.2),.2),2.);
    if(L>1){add(r,cylz(p-vec3(0,h*.6,2.6),3.,.6),23.);add(r,cylz(p-vec3(-5.4,h*.42,2.),1.9,.5),23.);add(r,cap(p,vec3(-5.4,h*.42,1.4),vec3(0,h*.42,0),.3),6.);}
    if(L>2){vec3 e=p-vec3(-10.,0,0);vec2 s=vec2(1e3,0.);shell(s,e,vec4(6.,9.,6.,6.),1.4,false);if(s.x<r.x)r=s;}}
  if(v==9){ // park workshop: a loud shed with a rail out front
    add(r,box(p-vec3(0,d.y*.5,0),vec3(d.x,d.y*.5,d.z)),1.);vec3 q=p-vec3(0,d.y+2.2,0);q.yz=rot(.2)*q.yz;add(r,rbox(q,vec3(d.x+2.,.8,d.z+3.),.3),2.);add(r,box(p-vec3(d.x*.45,5.,d.z+.2),vec3(4.6,5.,.4)),14.);
    add(r,cap(p,vec3(-d.x,3.4,d.z+7.),vec3(1.,5.,d.z+8.),.6),22.);add(r,cap(p,vec3(1.,5.,d.z+8.),vec3(6.,3.,d.z+8.5),.6),22.);add(r,cap(p,vec3(-d.x+2.,0.,d.z+7.),vec3(-d.x+2.,3.6,d.z+7.),.4),6.);add(r,cap(p,vec3(0,0.,d.z+8.),vec3(0,5.,d.z+8.),.4),6.);
    vec3 s=p-vec3(-d.x+3.5,d.y+8.,2.);s.xy=rot(.35)*s.xy;add(r,rbox(s,vec3(1.7,6.4,.4),.35),15.);
    if(L>1){vec3 k=p-vec3(d.x+8.,0,2.);float w=smoothstep(-8.,6.,k.x)*9.;add(r,max(max(k.y-w,-k.y),max(abs(k.z)-6.,abs(k.x)-7.))*.7,11.);}
    if(L>2){for(float i=0.;i<2.;i++){vec3 m=p-vec3(-d.x-3.+i*(d.x*2.+20.),0,-4.);add(r,cyl(m-vec3(0,12.,0),.5,12.),14.);add(r,rbox(m-vec3(0,24.,1.),vec3(2.4,1.4,.8),.3),21.);}}}
  if(v==10){ // fire pit
    float n=6.+float(L-1)*1.;for(float i=0.;i<9.;i++){float a=i*.698;add(r,rbox((p-vec3(cos(a)*5.,1.,sin(a)*5.)),vec3(1.5,1.2,1.3),.6),3.);}add(r,cyl(p-vec3(0,.5,0),4.6,.6),14.);
    for(float i=0.;i<4.;i++){float a=i*1.57+.4;add(r,cap2(p,vec3(cos(a)*3.4,1.2,sin(a)*3.4),vec3(-cos(a)*.6,5.4,-sin(a)*.6),.8,.6),5.);}
    float f=1e3;for(float i=0.;i<4.;i++){float a=i*1.7;f=smin(f,cap2(p,vec3(cos(a)*1.6,2.,sin(a)*1.6),vec3(cos(a+.6)*.7,7.+h1(i)*4.2,sin(a+.6)*.7),1.7,.15),1.);}add(r,f+(vn(p*.9)-.5)*.6,17.);
    for(float i=0.;i<n;i++){float a=i/n*6.283+.52;if(sin(a)>.86)continue;vec3 q=p-vec3(cos(a)*11.5,0,sin(a)*10.);q.xz=rot(-a+1.57)*q.xz;add(r,cylx(q-vec3(0,1.6,0),1.5,3.6),20.);}
    if(L>2){vec3 a=vec3(abs(p.x)-14.,p.y,p.z+6.);add(r,cyl(a-vec3(0,8.,0),.45,8.),5.);float sag=13.6+2.6*pow(p.x/14.,2.);add(r,length(vec2(p.y-sag,p.z+6.))*.8-.15+step(14.,abs(p.x))*9.,14.);vec3 b=p;b.x-=3.5*gn(b.x/3.5,3.);add(r,sph(b-vec3(0,sag-.9,-6.),.8),21.);}}
  if(v==11){ // start hut
    shell(r,p,d,1.6,false);add(r,box(p-vec3(0,4.6,d.z+.2),vec3(3.6,4.6,.4)),14.);add(r,cylz(p-vec3(0,d.y+2.4,d.z+.5),2.,.5),23.);vec3 g=vec3(abs(p.x)-9.5,p.y,p.z-10.);add(r,cyl(g-vec3(0,7.,0),.55,7.),8.);add(r,box(p-vec3(0,12.6,10.),vec3(9.6,1.8,.25)),9.);
    if(L>1){vec3 s=p-vec3(-17.,0,2.);for(float i=0.;i<3.;i++)add(r,box(s-vec3(0,1.4+i*2.4,2.-i*3.2),vec3(7.,1.4+i*1.2*0.+.0,1.7)),10.);vec3 q=s-vec3(0,14.6,-2.);q.yz=rot(-.16)*q.yz;add(r,rbox(q,vec3(8.2,.5,7.6),.2),9.);vec3 a=vec3(abs(s.x)-7.,s.y,abs(s.z+2.)-6.);add(r,cyl(a-vec3(0,7.,0),.4,7.4),4.);}
    if(L>2){vec3 t=p-vec3(15.,0,0);add(r,box(vec3(abs(t.x),t.y,abs(t.z))-vec3(3.,8.,3.),vec3(.45,8.,.45)),4.);add(r,rbox(t-vec3(0,19.,0),vec3(4.,3.,4.),.3),7.);add(r,rbox(t-vec3(0,22.8,0),vec3(5.,.6,5.),.3),2.);}}
  if(v==12){ // lamp shed: a big bulb on the roof and rows of lanterns
    shell(r,p,d,2.,true);vec3 b=p-vec3(0,d.y+d.w+5.,1.);add(r,smin(sph(b,3.6),cyl(b-vec3(0,-3.8,0),1.5,1.2),1.6),21.);add(r,cyl(b-vec3(0,-5.4,0),1.8,1.3),13.);
    vec3 q=p-vec3(0,8.4,d.z+3.);add(r,box(q-vec3(0,2.4,0),vec3(d.x+2.,.25,.25)),14.);q.x-=4.6*gn(q.x/4.6,2.);lantern(r,q);vec3 a=vec3(abs(p.x)-d.x-1.8,p.y,p.z-d.z-3.);add(r,cyl(a-vec3(0,5.6,0),.45,5.6),14.);
    if(L>1){for(float i=0.;i<2.;i++){vec3 m=p-vec3(-d.x-5.,0,3.+i*-9.);add(r,cyl(m-vec3(0,9.,0),.5,9.),14.);add(r,rbox(m-vec3(1.2,18.,0),vec3(2.,1.,1.3),.4),21.);}}
    if(L>2){float s=d.y+d.w+4.-10.*pow(abs(p.x)/18.,1.);vec3 c=p;c.x-=3.4*gn(c.x/3.4,5.);add(r,sph(c-vec3(0,s-.4,d.z+4.),.95),21.);add(r,(length(vec2(p.y-s-.6,p.z-d.z-4.))-.14+step(18.,abs(p.x))*9.)*.7,14.);}}
  if(v==13){ // wax bench: an open front, skis on trestles, blocks of wax
    vec3 q=p-vec3(0,d.y+3.,-2.4);q.yz=rot(-.3)*q.yz;add(r,rbox(q,vec3(d.x+1.6,.7,d.z+.8),.2),2.);add(r,box(p-vec3(0,d.y*.5,-d.z),vec3(d.x,d.y*.5,.6)),1.);add(r,box(ax-vec3(d.x,d.y*.5,-d.z*.4),vec3(.5,d.y*.5,d.z*.6)),1.);add(r,cyl(vec3(abs(p.x)-d.x,p.y,p.z-d.z)-vec3(0,d.y*.5+1.6,-2.),.55,d.y*.5+1.4),10.);
    add(r,rbox(p-vec3(0,4.6,1.),vec3(d.x-1.6,.5,2.4),.2),10.);add(r,box(vec3(abs(p.x)-d.x+3.,p.y-2.2,p.z-1.),vec3(.4,2.2,1.6)),5.);add(r,rbox(p-vec3(0.,5.8,.6),vec3(d.x-2.4,.25,.6),.2),18.);add(r,rbox(p-vec3(0.,5.8,2.2),vec3(d.x-3.4,.25,.6),.2),22.);
    for(float i=0.;i<4.;i++)add(r,rbox(p-vec3(-4.5+i*3.,8.8,-d.z+1.6),vec3(1.,.8,.8),.2),i<1.?18.:i<2.?8.:i<3.?15.:13.);add(r,rbox(p-vec3(0,7.8,-d.z+1.6),vec3(7.,.25,1.2),.1),10.);lantern(r,p-vec3(0,d.y-1.6,2.));
    if(L>1){vec3 s=p-vec3(d.x+4.,0,3.);skiPair(r,s,8.);skiPair(r,s-vec3(2.8,0,0),15.);}if(L>2)chimney(r,p-vec3(-d.x+2.,d.y-2.,-4.),9.);}
  if(v==14){ // snow garden: a picket fence, a snowman and a little hill for sledges
    float w=16.+float(L-1)*2.;vec3 q=vec3(p.x,p.y,abs(p.z)-10.);q.x-=2.6*gn(q.x/2.6,floor(w/2.6));add(r,rbox(q-vec3(0,2.2,0),vec3(.7,2.2,.25),.2),h1(floor(p.x/2.6+.5))>.5?8.:4.);add(r,box(vec3(p.x,p.y-2.6,abs(p.z)-10.3),vec3(w,.3,.2)),4.);vec3 z=vec3(abs(p.x)-w,p.y,p.z);z.z-=2.6*gn(z.z/2.6,3.);add(r,rbox(z-vec3(0,2.2,0),vec3(.25,2.2,.7),.2),13.);
    vec3 s=p-vec3(-6.,0,3.);add(r,min(min(sph(s-vec3(0,2.4,0),3.),sph(s-vec3(0,6.2,0),2.2)),sph(s-vec3(0,9.2,0),1.6)),11.);add(r,cap2(s,vec3(0,9.2,1.4),vec3(0,9.,3.4),.4,.05),22.);add(r,cyl(s-vec3(0,11.2,0),1.4,1.2),14.);add(r,cyl(s-vec3(0,10.4,0),2.2,.2),14.);add(r,tor(s-vec3(0,7.9,0),1.6,.55),8.);add(r,cap(vec3(abs(s.x),s.yz),vec3(1.8,6.4,0),vec3(5.,8.4,.6),.25),5.);
    vec3 h=p-vec3(8.,0,-1.);add(r,ell(h-vec3(0,-1.,-2.),vec3(8.,7.,7.))*.8,11.);vec3 g=h-vec3(1.,5.,3.6);g.yz=rot(.62)*g.yz;add(r,rbox(g,vec3(1.5,.3,2.8),.2),8.);
    add(r,cyl(p-vec3(0,8.,-10.),.4,8.),4.);for(float i=0.;i<6.;i++){float x=(i-2.5)*5.;add(r,cone(vec3(p.x-x,-(p.y-14.4+.05*x*x*0.),p.z+10.),.0,1.4,2.2),i<2.?18.:i<4.?8.:15.);}add(r,(length(vec2(p.y-14.6,p.z+10.))-.15+step(15.,abs(p.x))*9.),5.);
    if(L>1){vec4 e=vec4(6.,8.,5.,5.);vec2 o=vec2(1e3,0.);shell(o,p-vec3(-10.,0,-6.),e,1.2,false);if(o.x<r.x)r=o;}
    if(L>2){vec3 c=p-vec3(w+9.,0,0);add(r,cyl(c-vec3(0,8.,0),.8,8.),13.);add(r,cone(c-vec3(0,14.,0),8.6,.4,5.),9.);add(r,cyl(c-vec3(0,1.2,0),7.6,.8),10.);for(float i=0.;i<5.;i++){float b=i*1.256;vec3 k=c-vec3(cos(b)*6.,5.2,sin(b)*6.);add(r,cyl(k-vec3(0,4.,0),.2,4.6),6.);add(r,rbox(k,vec3(1.3,1.6,1.3),.8),i<2.?8.:i<4.?18.:13.);}}}
  if(v==15){ // inn: tall, with rows of lit windows
    shell(r,p,d,3.,true);vec3 g=p-vec3(-9.,0,d.z);vec2 s=vec2(1e3,0.);shell(s,g,vec4(9.,d.y,5.,11.),2.2,false);if(s.x<r.x)r=s;add(r,box(p-vec3(0,4.,0),vec3(d.x+.6,4.2,d.z+.6)),3.);for(float i=0.;i<2.+float(L>1);i++){vec3 b=p-vec3(11.,13.+i*9.,d.z+1.8);add(r,box(b,vec3(10.,.5,2.)),10.);railing(r,b-vec3(0,.4,1.8),9.8,3.);}
    porch(r,p-vec3(11.,0,d.z+3.),6.,9.6,4.);chimney(r,p-vec3(14.,d.y+4.,-4.),14.);chimney(r,p-vec3(-17.,d.y+4.,-5.),13.);
    if(L>2){vec3 t=p-vec3(d.x+4.,0,2.);add(r,cyl(t-vec3(0,28.,0),7.,28.),1.);add(r,cyl(t-vec3(0,49.,0),7.4,3.6),7.);add(r,cone(t-vec3(0,55.5,0),9.4,.2,15.),2.);add(r,cyl(t-vec3(0,55.4,0),9.2,.5),4.);add(r,sph(t-vec3(0,71.,0),1.),13.);}}
  if(v==16){ // lookout
    float w=9.+float(L-1)*3.;vec3 q=p-vec3(0,6.,0);add(r,box(q,vec3(w,.7,8.)),L>2?18.:10.);vec3 a=vec3(abs(p.x)-w+1.2,p.y,abs(p.z)-6.6);add(r,cyl(a-vec3(0,3.,0),.7,3.2),5.);railing(r,q-vec3(0,.7,7.6),w,4.4);vec3 z=vec3(q.z,q.y,abs(q.x)-w+.4);railing(r,z-vec3(0,.7,0),7.6,4.4);bench(r,q-vec3(-2.,.7,-3.));
    vec3 t=q-vec3(4.6,.7,3.6);add(r,cyl(t-vec3(0,2.4,0),.5,2.4),6.);vec3 u=t-vec3(0,5.6,0);u.yz=rot(.35)*u.yz;add(r,cylz(u,1.1,2.8),13.);add(r,cylz(u-vec3(0,0,2.8),1.4,.4),14.);for(float i=0.;i<4.;i++)add(r,box(p-vec3(-w+1.,1.+i*1.4,-9.5-(3.-i)*1.4),vec3(3.,.4,.8)),10.);
    if(L>1){vec3 f=q-vec3(-w+1.,0,-6.);add(r,cyl(f-vec3(0,8.,0),.4,9.),4.);add(r,box(f-vec3(3.2,14.6,0),vec3(3.,1.9,.2)),8.);}
    if(L>2){add(r,box(q-vec3(0,.2,11.),vec3(6.,.35,5.)),7.);railing(r,q-vec3(0,.7,15.6),6.,4.4);}}
  if(v==17){ // bandstand
    float R=12.;float a=atan(p.z,p.x),k=6.2832/8.;float b=mod(a+k*.5,k)-k*.5;vec2 o=length(p.xz)*vec2(cos(b),sin(b));float oc=o.x;add(r,max(oc-R,abs(p.y-1.8)-1.8),10.);add(r,max(oc-R-.4,abs(p.y-3.5)-.3),4.);vec2 pc=o-vec2(R-1.4,0.);float e=mod(a,k)-k*.5;vec2 oo=length(p.xz)*vec2(cos(e),sin(e));add(r,max(length(oo-vec2(R-.6,0.))-.55,abs(p.y-9.)-6.),4.);
    float h=15.;float rr=R+2.;float t=sat((p.y-h)/9.);add(r,max(oc-mix(rr,1.2,pow(t,.75)),max(h-p.y,p.y-h-9.))*.6,2.);add(r,max(oc-rr-.2,abs(p.y-h)-.6),13.);add(r,sph(p-vec3(0,h+10.4,0),1.6),13.);
    if(b*b<9.){add(r,max(abs(oc-R+.8)-.25,abs(p.y-7.)-.3),4.);}
    if(L>1){vec3 c=p-vec3(0,h+11.6,0);add(r,cap2(c,vec3(0,0,0),vec3(0,3.,5.),.6,2.4),13.);add(r,cap(c,vec3(0,0,0),vec3(0,3.,-3.),.5),13.);}
    if(L>2){float q=mod(a,k*.5)-k*.25;vec2 l=length(p.xz)*vec2(cos(q),sin(q));add(r,length(vec3(l.x-rr-.6,l.y,p.y-h+1.4))-.85,21.);}
    vec3 m=p-vec3(-3.,3.8,3.);add(r,cyl(m-vec3(0,2.,0),2.6,1.8),8.);add(r,cyl(m-vec3(0,3.8,0),2.4,.2),4.);vec3 n=p-vec3(4.4,3.8,2.6);add(r,cap(n,vec3(0),vec3(0,5.,0),.25),14.);add(r,box(n-vec3(0,5.4,0.3),vec3(1.6,1.1,.15)),14.);}
  if(v==18){ // bus stop, and the bus itself
    vec3 s=p-vec3(-9.,0,-2.);add(r,box(s-vec3(0,5.,-3.),vec3(6.,5.,.4)),1.);add(r,box(vec3(abs(s.x)-6.,s.y-5.,s.z+1.),vec3(.4,5.,2.2)),1.);vec3 q=s-vec3(0,11.,-.4);q.yz=rot(-.14)*q.yz;add(r,rbox(q,vec3(7.6,.6,4.6),.2),2.);bench(r,s-vec3(0,0,-1.2));add(r,cyl(s-vec3(8.6,6.,3.),.4,6.),14.);add(r,cylz(s-vec3(8.6,13.,3.),2.2,.35),13.);
    for(float i=0.;i<1.+float(L>1);i++){vec3 b=p-vec3(9.+i*4.,0,2.-i*13.);add(r,rbox(b-vec3(0,6.4,0),vec3(9.6,4.8,4.4),1.6),i<1.?8.:18.);add(r,max(rbox(b-vec3(0,8.4,0),vec3(9.8,1.8,4.6),.7),-(abs(abs(b.x)-.0)-9.9)*1.),7.);add(r,rbox(b-vec3(0,11.2,0),vec3(8.6,.6,3.8),.5),4.);vec3 w=vec3(abs(b.x)-5.8,b.y-1.9,abs(b.z)-4.);add(r,cylz(w,1.9,.7),14.);add(r,cylz(w,.9,.9),6.);add(r,sph(vec3(b.x-9.6,b.y-4.,abs(b.z)-2.8),.8),21.);for(float j=0.;j<3.;j++)add(r,rbox(b-vec3(-3.+j*2.2,12.8,0),vec3(.6,.5,4.),.2),j<1.?22.:j<2.?15.:18.);}
    if(L>2)lantern(r,s-vec3(0,8.6,2.));}
  if(v==19){ // sauna: a barrel with a chimney
    vec3 b=p-vec3(0,8.,0);add(r,max(cylz(b,8.4,10.),-cylz(b-vec3(0,0,10.),7.4,2.)),20.);add(r,cylz(b,7.6,8.4),1.);vec3 q=b;q.z=abs(abs(q.z)-6.);add(r,torz(vec3(b.xy,q.z),8.5,.45),6.);add(r,box(vec3(abs(p.x)-5.,p.y-1.6,abs(p.z)-6.),vec3(2.,1.8,1.2)),5.);add(r,rbox(b-vec3(0,-1.,8.5),vec3(2.4,4.6,.3),.2),5.);add(r,cyl(b-vec3(3.4,11.,-4.),1.1,4.),14.);add(r,cone(b-vec3(3.4,15.,-4.),1.9,.3,1.4),14.);
    add(r,rbox(p-vec3(-10.5,2.,8.),vec3(2.,2.,2.),.4),20.);add(r,rbox(b-vec3(0,8.6,0),vec3(3.6,.7,10.4),.4),2.);
    if(L>1){vec3 k=p-vec3(15.,0,5.);add(r,max(cyl(k-vec3(0,2.,0),6.4,2.),-cyl(k-vec3(0,4.,0),5.6,2.)),20.);add(r,cyl(k-vec3(0,1.6,0),5.6,1.4),19.);}
    if(L>2){add(r,box(b-vec3(-8.,1.,0),vec3(1.4,3.6,5.6)),7.);bench(r,p-vec3(-14.,0,-2.));}}
  // The village around it: houses, a clock tower, a barn and a chapel-shaped post office.
  if(v>=20&&v<=23){shell(r,p,d,2.2,v==22);if(v!=23)chimney(r,p-vec3(d.x*.5,d.y+1.,-3.),v==21?13.:11.);if(v==22)add(r,box(p-vec3(0,4.6,d.z+.2),vec3(4.,4.6,.4)),8.);
    if(v==23){vec3 t=p-vec3(0,0,3.);add(r,box(t-vec3(0,16.,0),vec3(4.4,16.,4.4)),4.);add(r,cone(t-vec3(0,32.,0),6.6,.1,14.),2.);add(r,cylz(t-vec3(0,27.,4.5),2.6,.3),23.);add(r,cylx(t-vec3(0,27.,0),2.6,4.7),23.);add(r,sph(t-vec3(0,46.6,0),.9),13.);}}
  return r;}
vec3 WALL(int v){return v==0?hx(0xb4532f):v==1?hx(0x3f7f86):v==2?hx(0xb93a34):v==3?hx(0xe0813a):v==4?hx(0xc98a4a):v==5?hx(0x4f6b74):v==6?hx(0x9a8f88):v==7?hx(0x9c5f35):v==9?hx(0x5c4a8a):v==11?hx(0x355a8c):v==12?hx(0x4b4f6e):v==13?hx(0x7a4d33):v==14?hx(0xd8a24a):v==15?hx(0xe9d3a6):v==18?hx(0x5d7f5a):v==19?hx(0x8c5a38):v==20?hx(0xd9b98a):v==21?hx(0xa8432f):v==22?hx(0x7a4a34):v==23?hx(0xefe3cc):hx(0xa8683d);}
vec3 ROOF(int v){return v==0?hx(0x5b3a3a):v==1?hx(0x6b3f3a):v==2?hx(0x3f4d63):v==3?hx(0x4a5270):v==4?hx(0x7a4430):v==5?hx(0x5a4a4a):v==6?hx(0x47606b):v==7?hx(0x4d5a4e):v==9?hx(0xd9b23c):v==12?hx(0x8c4a3a):v==15?hx(0xa24a36):v==17?hx(0x2f7f78):v==21?hx(0x4a4456):v==23?hx(0x3a6b6b):hx(0x5f4640);}
vec4 paint(float m,vec3 p,vec3 n){int v=int(uVar+.5);int L=int(uA+.5);vec3 c=vec3(1,0,1);vec4 d=dims(v,L);bool side=abs(n.x)>abs(n.z);float u=side?p.z:p.x;
  if(m<1.5){c=stroke(WALL(v),p,.35);if(v==6)c=stone(hx(0x9a94a0),p,2.6);else if(v==15||v==20||v==23){c=mix(c,c*.86,smoothstep(.5,.75,fb(p*.6)));if(v!=23){vec2 q=vec2(mod(u+40.,8.)-4.,mod(p.y-3.,9.)-4.5);if(p.y>8.&&(abs(q.x)<.5||abs(q.y)<.5||abs(q.x-q.y*.9)<.45&&v==20))c=stroke(hx(0x6b4430),p,.4);}}else c=boards(c,(v==0||v==2||v==3||v==11||v==9||v==14)?u:p.y,p.y+u*.2,(v==0||v==2||v==3||v==9||v==11||v==14)?1.9:1.7);
    if(v==9){float s=sin(p.x*.5+p.y*.3)+sin(p.y*.7-p.x*.2);if(!side){if(s>.8)c=hx(0xf07a3c);else if(s<-.9)c=hx(0x3fb5a3);else if(abs(s)<.12)c=hx(0xf4e3b0);}}
    // Windows sit on a grid, a door in the middle at the bottom.
    float sp=6.,y0=6.4,rh=9.,rows=1.;vec2 sz=vec2(1.7,2.);float half_=side?d.z:d.x,off=.5;bool win=true;
    if(v==0){y0=6.8;sz=vec2(side?1.6:4.4,1.5);sp=side?7.:60.;off=side?.5:0.;}if(v==1){y0=7.;sp=7.4;}if(v==2){y0=7.6;sp=5.6;sz=vec2(1.7,2.7);}if(v==3){y0=6.6;sp=7.;}if(v==4){y0=6.6;sp=60.;off=0.;sz=vec2(4.4,1.8);half_=20.;}if(v==5){y0=11.;sp=8.;win=side;}if(v==6){y0=7.;sp=6.;}if(v==7){y0=16.6;rh=8.2;rows=2.;sp=5.8;sz=vec2(1.7,2.3);}if(v==9){win=p.x<0.&&!side;y0=7.4;sp=7.;}if(v==11){win=side;}if(v==12){sp=6.;y0=6.4;}if(v==13)win=false;if(v==15){y0=8.6;rh=9.;rows=L>1?4.:3.;sp=5.4;sz=vec2(1.5,2.3);if(p.x>25.){u=atan(p.z-2.,p.x-d.x-4.)*7.;sp=5.;half_=50.;rows=5.;}}if(v==18)win=false;if(v==19){win=!side;y0=11.;sp=60.;off=0.;sz=vec2(1.4,1.2);half_=9.;}if(v==21){rows=1.;y0=9.;}if(v==22)win=false;if(v==23){sp=5.;}
    if(v==14||v==8){sp=5.;y0=5.;}
    float k=floor(u/sp+(off>0.?0.:.5)),cx=(k+off)*sp,row=clamp(floor((p.y-y0)/rh+.5),0.,rows-1.);vec3 wc;float e;
    if(win&&abs(cx)+sz.x+.8<half_+.01||(v==4&&win&&!side)){if(window_(vec2(u-cx,p.y-y0-row*rh),sz,wc,e,v==15||v==20||v==23?hx(0x7a4a34):hx(0xf3e6cc))){c=wc;gE=e*(h1(k*3.1+row*7.3+float(v)+(side?5.:0.))>.22?1.:.35);}
      else{vec2 q=vec2(abs(u-cx)-sz.x-1.7,p.y-y0-row*rh);if((v==7||v==15||v==20||v==21)&&abs(q.x)<.75&&abs(q.y)<sz.y+.3)c=(v==7?hx(0x2f6f62):v==15?hx(0x2f6f7a):hx(0x3d6b52))*(.85+.15*step(0.,sin(p.y*5.)));if(v==7&&abs(p.y-y0-row*rh+sz.y+1.4)<.7&&abs(u-cx)<2.2)c=mix(hx(0xd5453b),hx(0xf2c14a),step(.5,vn(p*2.3)));}}
    if(!side&&n.z>0.&&(v==2||v==3||v==20||v==21||v==23)&&abs(p.x)<1.9&&p.y<7.4&&p.z>0.&&d.x<20.){c=boards(v==3?hx(0xf3e6cc):hx(0x3b5a4a),p.x,p.y,1.);}
    // The gable gets a little round window.
    if(!side&&p.y>d.y+d.w*.22&&p.y<d.y+d.w*.62&&length(vec2(p.x,p.y-d.y-d.w*.4))<1.9&&v!=0&&v!=4&&v!=3&&v!=11&&v!=9&&v!=1&&v!=7&&v!=2){c=hx(0xf3e6cc);if(length(vec2(p.x,p.y-d.y-d.w*.4))<1.35){c=hx(0x8fb0cc);gE=.8;}}
    if(v==7&&!side&&p.y>d.y+1.&&length(vec2(p.x,p.y-d.y-5.))<3.4){c=hx(0xf3e6cc);if(length(vec2(p.x,p.y-d.y-5.))<2.8){c=abs(p.x)<.3||abs(p.y-d.y-5.)<.3?hx(0xf3e6cc):hx(0x8fb0cc);gE=.9;}}
  }
  else if(m<2.5){vec2 q=abs(n.x)>abs(n.z)?vec2(p.z,p.y*1.4):vec2(p.x,p.z-p.y*1.4);c=shingles(ROOF(v),q,vec2(2.6,2.2));if(v==9)c=hx(0xd9b23c)*(.8+.3*step(0.,sin(p.x*2.2)));if(v==17){float a=atan(p.z,p.x);c=mix(hx(0x2f7f78),hx(0xf3e6cc),step(.0,sin(a*8.)));}}
  else if(m<3.5)c=stone(hx(0x8d8796),p,2.7); else if(m<4.5)c=stroke(hx(0xf1e4ca),p,.2); else if(m<5.5)c=stroke(hx(0x5a3b2e),p,.5); else if(m<6.5)c=mix(hx(0x7d8a99),hx(0xaab6c2),vn(p*.6));
  else if(m<7.5){vec2 q=vec2(u,p.y);vec2 f=abs(fract(q/vec2(3.6,4.))-.5);bool bar=max(f.x,f.y)>.44;c=bar?hx(0xf1e4ca):mix(hx(0x6d86a6),hx(0xa9c8de),sat(.5+n.y+fb(p*.3)-.5));gE=bar?0.:.95;if(n.y>.8&&v==16){c=hx(0x9fd0e6);gE=.35;}}
  else if(m<8.5)c=stroke(hx(0xd23c34),p,.25); else if(m<9.5){float s=step(0.,sin(p.x*1.9));if(v==7||v==4&&p.x>14.||v==14){float a=atan(p.z,p.x);s=step(0.,sin(p.x*1.6));}c=mix(hx(0xf6ead2),v==11?hx(0x2f6fb0):hx(0xd6453a),s);if(v==11&&p.z>9.){float k=mod(floor(p.x*.7)+floor(p.y*.7),2.);c=k<.5?hx(0xf6ead2):hx(0x23283c);}}
  else if(m<10.5)c=boards(stroke(hx(0xc79a63),p,.35),abs(n.y)>.7?p.x:p.y,p.x*.2,1.5); else if(m<11.5)c=vec3(.93,.95,1.)*(.94+.1*fb(p*.5)); else if(m<13.5)c=mix(hx(0xd99a2e),hx(0xf7d06a),sat(n.y*.5+.5)); else if(m<14.5)c=hx(0x33313f)*(.85+.3*vn(p)); else if(m<15.5)c=hx(0x4a9a5c); else if(m<17.5){float k=sat((p.y-2.)/8.);c=mix(hx(0xffe48a),hx(0xf0672a),k);gE=1.;} else if(m<18.5)c=stroke(hx(0x2f6fb0),p,.2); else if(m<19.5){c=mix(hx(0x3f8fa8),hx(0x8fd0dc),fb(p*.8));gE=.25;}
  else if(m<20.5){float a=v==19?atan(p.y-8.,p.x)*9.:v==6?atan(p.z+(p.z<-8.?15.:1.),p.x+9.)*7.:p.y*2.;c=boards(stroke(hx(0xb07a48),p,.4),a,v==19?p.z:p.y,1.9);} else if(m<21.5){c=hx(0xffe9b0);if(L>2&&(v==12||v==17)&&p.y<30.&&abs(p.x)>1.){float k=floor(p.x/3.4+.5);k=mod(k+20.,4.);c=k<1.?hx(0xff9a8a):k<2.?hx(0x9fd8ff):k<3.?hx(0xb6f0a0):hx(0xffe28a);}gE=1.;} else if(m<22.5)c=stroke(hx(0xe9832f),p,.2);
  else {vec2 q=v==8?(p.x<-3.?p.xy-vec2(-5.4,(34.+float(L-1)*5.)*.42):p.xy-vec2(0,(34.+float(L-1)*5.)*.6)):v==2?p.xy-vec2(0,d.y+4.):v==11?p.xy-vec2(0,d.y+2.4):vec2(side?p.z-3.:p.x,p.y-27.);float R=length(q);c=R>(v==8&&p.x<-3.?1.5:v==11?1.6:2.)?hx(0x7a4a34):hx(0xfaf2de);float a=atan(q.x,q.y);if(R<1.7&&(abs(q.x)<.28&&q.y>0.||abs(q.y-q.x*.4)<.24&&q.x>0.))c=hx(0x2a2433);if(v==23)gE=R<2.?.55:0.;}
  if(v!=10&&m!=17.)c*=.86+.16*sat(p.y/6.);
  return vec4(c,1.);}
