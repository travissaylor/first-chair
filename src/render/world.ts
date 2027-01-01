import { CELL, FRONT, SIDE, W, clamp, type Terrain } from '../sim/terrain.ts';
import { fbm, noise } from '../sim/rng.ts';
import { bind, buffer, program, target, texture, type GL, type Prog, type Target } from './gl.ts';
import { COMMON, MIST } from './glsl.ts';

const GROUND = `
uniform sampler2D uNorm,uHoriz,uStroke,uTracks,uMask; uniform vec4 uGround; uniform vec3 uRes; uniform float uSlopes;
vec3 bare(vec2 p,float s,float n1,float n2){
  vec3 fall=mix(vec3(.60,.52,.33),vec3(.42,.42,.27),smoothstep(.35,.65,n1)); fall=mix(fall,vec3(.45,.36,.27),smoothstep(.58,.75,n2));
  vec3 green=mix(vec3(.47,.66,.31),vec3(.33,.54,.29),smoothstep(.3,.7,n1)); 
  // Three turned and differently sized layers, so that no patch of meadow is ever seen twice.
  float m1=texture(uNoise,mat2(.81,.59,-.59,.81)*p*.0031+.21).g, m2=texture(uNoise,mat2(.42,-.91,.91,.42)*p*.0073+.57).r, m3=texture(uNoise,mat2(-.68,.73,-.73,-.68)*p*.0011).b, mm=m1*.45+m2*.25+m3*.5;
  green=mix(green,vec3(.63,.71,.35),smoothstep(.56,.78,mm)*.8); green=mix(green,vec3(.27,.47,.27),smoothstep(.56,.36,mm)*.55);
  vec2 c=floor(p/5.); float h=hash(c); vec2 o=fract(p/5.)-.5-(vec2(hash(c+7.),hash(c+3.))-.5)*.6;
  float fl=step(.88,h)*smoothstep(.17,.1,length(o*vec2(1.,1.5)))*smoothstep(.45,.6,n1)*uGround.w; vec3 fc=h>.96?vec3(.98,.82,.34):h>.92?vec3(.95,.95,.98):vec3(.82,.52,.75);
  return mix(mix(fall,green,uGround.w)*(.84+.34*s),fc,fl);
}
// Lamplight pools warm on the snow instead of only making it brighter.
vec3 glowOn(vec3 c,vec3 m,float l){ float a=1.-exp(-m.r*2.5); float cool=smoothstep(.6,.95,m.b/max(.02,m.r)); vec3 t=mix(vec3(1.02,.50,.24),vec3(1.05,.90,.66),smoothstep(.15,.9,a)); t=mix(t,vec3(.95,.97,1.),cool*.7); return mix(c,t*(.80+.24*l)+c*.08,a*.88); }
float shadeAt(vec2 uv,vec3 sun,float s){
  vec4 hz=texture(uHoriz,uv); float side=smoothstep(-.35,.35,sun.x), h=mix(hz.r,hz.g,side);
  return smoothstep(-.07,.09,h-sun.z+(s-.5)*.1);
}
`;
const VS = `${COMMON}
in vec3 aPos; out vec3 vP; void main(){ vP=aPos; gl_Position=clip(pic(aPos)); }`;
const FS = `${COMMON}${MIST}${GROUND}
in vec3 vP; out vec4 o;
void main(){
  vec2 p=vP.xy, uv=areaUv(p); vec4 nt=texture(uNorm,uv); vec4 mask=texture(uMask,gl_FragCoord.xy/uRes.xy);
  float s=texture(uStroke,uv).r, n1=texture(uNoise,p*.0021).r, n2=texture(uNoise,p*.0093).g, n3=texture(uNoise,p*.031).b;
  float flat_=smoothstep(.02,.2,nt.a*1.6); s=clamp((s-.5)*mix(.5,1.5,flat_)+.5+(n3-.5)*.18*flat_,0.,1.);
  vec3 n=vec3(nt.xy*2.-1.,0.); n.z=sqrt(max(.04,1.-dot(n.xy,n.xy))); float steep=nt.a*1.6;
  float sh=shadeAt(uv,uSun,s), up=1.-p.y/uLen.x;
  float nd=dot(n,uSun)/max(.35,uSun.z+.25), l=smoothstep(.12,1.08,nd*.95+(s-.5)*.34);
  l*=1.-sh*.92; l=mix(l,.52+(l-.5)*.3,uGloom*.8); l*=1.-mask.r*.72; float ao=nt.b;
  // Snow lies where it is cold, high, shaded and not too steep.
  float inside=smoothstep(-60.,60.,p.x)*smoothstep(1260.,1140.,p.x);
  float cover=uGround.x*1.5-.25+up*.35*smoothstep(0.,.3,uGround.x)-(steep-.55)*.55+(n1-.5)*.5+(n2-.5)*.45+(s-.5)*.25;
  float snow=smoothstep(.2,.42,cover)*smoothstep(1.2,.92,steep+(s-.5)*.75+(n2-.5)*.5-(uGround.y*.25));
  vec3 white=ramp(clamp(l+(s-.5)*.09,0.,1.));
  white*=mix(1.,.86+.14*ao,1.); white=mix(white,white*vec3(.93,.97,1.03),(1.-s)*.5);
  vec3 rock=mix(vec3(.60,.59,.66),vec3(.36,.38,.48),smoothstep(.25,.75,s+(n2-.5)*.6))+(n3-.5)*.10, dirt=bare(p,s,n1,n2);
  vec3 ground=mix(dirt,rock,smoothstep(.62,.86,steep+(n2-.5)*.2)+smoothstep(.72,.95,up)*.6*(1.-uGround.w*.3)); ground*=ramp(l)*1.08*(.75+.25*ao);
  vec3 c=mix(ground,white,snow);
  // Ski tracks: a groove, lit on one side.
  vec2 tuv=vec2(p.x/${W}.,p.y/uLen.x); if(tuv.x>0.&&tuv.x<1.&&tuv.y<1.){ vec2 d=normalize(uSun.xy+1e-4)*vec2(1.3/${W}.,1.3/uLen.x); float a=texture(uTracks,tuv).r,b=texture(uTracks,tuv+d).r; c=mix(c,mix(uShade,uMid,.55),a*.38*snow); c+=(b-a)*.2*uLight*snow*(1.-uGloom*.6); }
  // Sparkle: a few crystals catch the sun, at any zoom.
  float z=exp2(floor(log2(uRes.z*3.2))); vec2 g=p/z; float tw=hash(floor(g)); vec2 gf=fract(g)-.5;
  float gl=step(.986,tw)*smoothstep(.36,.05,length(gf))*pow(.5+.5*sin(uTime*(1.2+tw*2.)+tw*900.),6.); c+=gl*l*snow*(1.-uGloom)*uLight*.75;
  c=mix(c,glowOn(c,mask.gba,l),.35+.65*snow);
  if(uSlopes>0.){ // while drawing, the ground says how steep it is
    float g3=texture(uNorm,uv).a*1.6; vec3 k=g3<.27?vec3(.18,.62,.36):g3<.43?vec3(.16,.42,.82):g3<.66?vec3(.12,.12,.2):vec3(.62,.12,.16);
    float line=abs(fract(vP.z/22.)-.5); line=smoothstep(.5,.5-min(.5,uRes.z*.9*max(.08,steep)*1.6/22.*1.2),line); c=mix(c,k,uSlopes*(.2+.0*line)); c=mix(c,k*.8,uSlopes*(1.-line)*.3);
  }
  c=mix(c,mix(uSkyLow,uMid,.3),.16*up*(1.-uGloom*.3)+uGloom*.12*up);
  float m=mist(p); c=mix(c,mistCol(p),m*.93);
  o=vec4(c,1.);
}`;
const RVS = `${COMMON}
in vec3 aPos; in vec2 aUv; in vec4 aA; in vec4 aB; out vec3 vP; out vec2 vU; out vec4 vA,vB; void main(){ vP=aPos; vU=aUv; vA=aA; vB=aB; gl_Position=clip(pic(aPos)); }`;
const RFS = `${COMMON}${MIST}${GROUND}
in vec3 vP; in vec2 vU; in vec4 vA,vB; uniform float uGhost; out vec4 o;
void main(){
  vec2 p=vP.xy, uv=areaUv(p); float half_=vB.w*100., e=abs(vU.x), px=uRes.z;
  float n1=texture(uNoise,p*.0021).r,n2=texture(uNoise,p*.0093).g,n3=texture(uNoise,p*.031).b;
  float edge=(1.-e)*half_; float a=smoothstep(0.,3.4,edge+(n2-.5)*7.); if(a<.01) discard;
  vec4 nt=texture(uNorm,uv), mask=texture(uMask,gl_FragCoord.xy/uRes.xy); float s=texture(uStroke,uv).r; s=clamp((s-.5)*1.1+.5,0.,1.);
  float depth=vA.x,groom=vA.y,bump=vA.z,fresh=vA.w,ice=vB.x,slush=vB.y;
  vec3 n=vec3(nt.xy*2.-1.,0.)*.8; float w=vU.x*half_, along=vU.y;
  // Moguls: staggered humps, taller the more they have been skied.
  float row=floor(along/13.), hx=w/12.+mod(row,2.)*.5; vec2 hv=vec2(fract(hx)-.5,fract(along/13.)-.5); float hump=smoothstep(.62,.0,length(hv)); vec2 hd=-hv*hump*2.4*smoothstep(.18,.9,bump)*smoothstep(1.6,.35,px*.6);
  // The groomer's corduroy, fading out before it is too fine to draw.
  float cor=sin(w*2.6)*groom*smoothstep(1.1,.28,px);
  n.xy+=hd*.55; n.z=sqrt(max(.04,1.-dot(n.xy,n.xy)));
  float sh=shadeAt(uv,uSun,s), nd=dot(n,uSun)/max(.35,uSun.z+.25), l=smoothstep(.06,1.,nd*.98+(s-.5)*.34*(1.-groom*.72)+cor*.10);
  l*=1.-sh*.92; l=mix(l,.55+(l-.5)*.32,uGloom*.8); l*=1.-mask.r*.72;
  vec3 c=ramp(clamp(l+.05,0.,1.)); c=mix(c,c*vec3(1.02,1.02,1.01)+.012,groom);
  c=mix(c,mix(c,uShade*1.16,.42)+vec3(.0,.03,.05)*l,smoothstep(.35,.9,ice+(n2-.5)*.7)*.85);            // blue ice
  c=mix(c,c*vec3(.86,.87,.86)+vec3(.02,.015,0.),smoothstep(.3,.9,slush+(n3-.5)*.6)*.8);                     // wet slush
  float berm=smoothstep(5.5,1.,edge)*sign(vU.x)*sign(uSun.x); c=mix(c,berm>0.?mix(uShade,uMid,.55):min(vec3(1.),c*1.05+.02),abs(berm)*(.62+.2*fresh)); c=mix(c,mix(uShade,uMid,.75),smoothstep(3.2,0.,edge)*.30);
  vec2 tuv=vec2(p.x/${W}.,p.y/uLen.x), d=normalize(uSun.xy+1e-4)*vec2(1.3/${W}.,1.3/uLen.x); float ta=texture(uTracks,tuv).r,tb=texture(uTracks,tuv+d).r; c=mix(c,mix(uShade,uMid,.5),ta*.44); c+=(tb-ta)*.24*uLight*(1.-uGloom*.6);
  // Thin cover lets the ground through.
  float hole=smoothstep(.0,.16,depth+(n2-.5)*.34+(n3-.5)*.22-.10*(1.-e)); vec3 dirt=bare(p,s,n1,n2)*ramp(l); c=mix(dirt,c,hole);
  float z=exp2(floor(log2(px*3.2))); vec2 g=p/z; float tw=hash(floor(g)+9.), gl=step(.984,tw)*smoothstep(.36,.05,length(fract(g)-.5))*pow(.5+.5*sin(uTime*(1.2+tw*2.)+tw*900.),6.); c+=gl*l*hole*(1.-uGloom)*uLight*.8;
  c=mix(c,glowOn(c,mask.gba,l),.35+.65*hole);
  if(uSlopes>0.||vB.z>0.){ float k=floor(vB.z*8.+.5); vec3 kc=k<1.5?vec3(.13,.6,.33):k<2.5?vec3(.12,.4,.85):k<3.5?vec3(.1,.1,.17):vec3(.66,.1,.16); if(k>.5){ float rim=smoothstep(3.4,1.6,edge); c=mix(c,kc,max(rim*.75,.16)*max(uSlopes,step(4.5,k))); } }
  float up=1.-p.y/uLen.x; c=mix(c,mix(uSkyLow,uMid,.3),.16*up*(1.-uGloom*.3)+uGloom*.12*up);
  o=vec4(c*a,a);
}`;
const SKYVS = `in vec2 aPos; out vec2 vQ; void main(){ vQ=aPos; gl_Position=vec4(aPos,0.,1.); }`;
const SKYFS = `${COMMON} uniform sampler2D uNoise; uniform vec4 uView; uniform vec3 uRes; in vec2 vQ; out vec4 o;
float ridge(float x,float k){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*abs(texture(uNoise,vec2(x*.00035+k*.37,k*.173+float(i)*.21)).r-.5)*2.; x*=2.1; a*=.5; } return v; }
void main(){
  vec2 q=uCam.xy+vQ/uCam.zw; float y=(q.y-uView.x)/420.; // picture height relative to the summit
  float t=clamp(-y*.55+.32,0.,1.); vec3 c=mix(uSkyLow,uSkyTop,smoothstep(0.,1.,t));
  float night=uLamps*smoothstep(.93,1.,uView.w);
  vec2 par=vec2(q.x*.55+uCam.x*.35,q.y);
  if(night>0.){ vec2 g=q/9.; float h=hash(floor(g)); float st=step(.982,h)*smoothstep(.22,.0,length(fract(g)-.5+(h-.5)*.3)); c+=st*night*(.5+.5*sin(uTime*1.5+h*700.))*smoothstep(.0,-.8,y); }
  // Soft painted clouds.
  float cl=texture(uNoise,vec2(par.x*.00055+uTime*.0008,q.y*.0016)).r*.62+texture(uNoise,vec2(par.x*.0017+uTime*.0014,q.y*.0044)).g*.38; float cd=smoothstep(.56-.2*uGloom,.74-.12*uGloom,cl); c=mix(c,mix(uMid,uLight,.35+.65*smoothstep(.5,.8,cl)),cd*(.55+.3*uGloom)*(1.-.55*night));
  // Two far ranges, hazier with distance.
  for(int i=0;i<3;i++){ float k=float(i), top=uView.x+200.+k*78.-ridge(q.x*(1.+k*.3)+uCam.x*(.45-k*.13)+900.,k+1.)*(330.-k*45.); float d=q.y-top; if(d>-3.){ float s=texture(uNoise,vec2(q.x*.0019+k,d*.0042+q.x*.0007)).g; vec3 r=mix(mix(uShade,uMid,.35+.5*smoothstep(.42,.6,s+uSun.x*.06)),uSkyLow,.58-k*.17); r=mix(r,uLight,smoothstep(.56,.7,s)*(1.-uGloom)*.3*(1.-uLamps*.5)); c=mix(c,r,smoothstep(-3.,1.5,d)); } }
  o=vec4(c,1.);
}`;
const FULLVS = `in vec2 aPos; out vec2 vQ; void main(){ vQ=aPos*.5+.5; gl_Position=vec4(aPos,0.,1.); }`;
/** Brush strokes that follow the fall line: noise smeared along the slope. */
const STROKEFS = `uniform sampler2D uNorm,uNoise; uniform vec2 uSize; in vec2 vQ; out vec4 o;
void main(){ float v=0.,w=0.; vec2 a=vQ,b=vQ; vec2 st=1.6/uSize;
  for(int i=0;i<22;i++){ float k=1.-float(i)/22.; vec2 da=texture(uNorm,a).xy*2.-1.,db=texture(uNorm,b).xy*2.-1.; a+=normalize(da+vec2(1e-3,2e-2))*st; b-=normalize(db+vec2(1e-3,2e-2))*st;
    v+=k*(texture(uNoise,a*uSize*.0135).a+texture(uNoise,b*uSize*.0135).a); w+=2.*k; }
  v/=w; o=vec4(clamp((v-.5)*4.6+.5,0.,1.)); }`;
const TRACKVS = `in vec4 aSeg; in float aW; out float vE; uniform vec2 uSpan; void main(){ vec2 a=aSeg.xy,b=aSeg.zw,d=normalize(b-a+1e-5),n=vec2(-d.y,d.x); int i=gl_VertexID; float e=(i&1)==1?1.:-1.; vec2 p=((i>>1)==1?b+d*.3:a-d*.3)+n*e*aW; vE=e; gl_Position=vec4(p/uSpan*2.-1.,0.,1.); }`;
const TRACKFS = `in float vE; out vec4 o; void main(){ float a=.5*(1.-vE*vE); o=vec4(a); }`;
const FADEFS = `uniform float uA; in vec2 vQ; out vec4 o; void main(){ o=vec4(0.,0.,0.,uA); }`;

export interface Strip {
  pts: [number, number][];
  half: number;
  /** Per point: depth 0-1, groomed, bumps, fresh, ice, slush. */ state: (
    i: number,
  ) => [number, number, number, number, number, number];
  grade: (i: number) => number;
}
export interface Frame {
  cam: [number, number, number, number];
  res: [number, number, number];
  time: number;
  mist: number;
  light: {
    shade: number[];
    mid: number[];
    light: number[];
    sun: number[];
    top: number[];
    low: number[];
    gloom: number;
    lamps: number;
    tod: number;
  };
  ground: [number, number, number, number];
  slopes: number;
}

/** The painted ground: sky, mountain, runs and the marks skis leave. */
export class World {
  private terrainP!: Prog;
  private ribbonP!: Prog;
  private skyP!: Prog;
  private trackP!: Prog;
  private fadeP!: Prog;
  noise!: WebGLTexture;
  horiz!: WebGLTexture;
  norm!: WebGLTexture;
  private stroke!: Target;
  tracks!: Target;
  mask!: Target;
  private grid!: { vao: WebGLVertexArrayObject; n: number };
  private quad!: WebGLVertexArrayObject;
  private ribbons: { vao: WebGLVertexArrayObject; vb: WebGLBuffer; ib: WebGLBuffer; n: number; cap: number } | null =
    null;
  private ghost: World['ribbons'] = null;
  private segs = new Float32Array(5 * 3000);
  private nseg = 0;
  private segVao!: WebGLVertexArrayObject;
  private segBuf!: WebGLBuffer;
  constructor(
    readonly gl: GL,
    public terrain: Terrain,
  ) {
    this.terrainP = program(gl, VS, FS, ['aPos']);
    this.ribbonP = program(gl, RVS, RFS, ['aPos', 'aUv', 'aA', 'aB']);
    this.skyP = program(gl, SKYVS, SKYFS, ['aPos']);
    this.trackP = program(gl, TRACKVS, TRACKFS, ['aSeg', 'aW']);
    this.fadeP = program(gl, FULLVS, FADEFS, ['aPos']);
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    buffer(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.segVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.segVao);
    this.segBuf = buffer(gl, this.segs.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    this.noise = texture(gl, 256, 256, noiseSheet(), { repeat: true, mip: true });
    this.mask = target(gl, 4, 4);
    this.load(terrain);
  }
  /** Bakes a mountain: its mesh, its normals, how high the ground stands against the sun on each side, and its brush strokes. */
  load(t: Terrain): void {
    const gl = this.gl;
    this.terrain = t;
    if (this.norm) {
      for (const x of [this.norm, this.horiz, this.stroke.t, this.tracks.t]) gl.deleteTexture(x);
      gl.deleteFramebuffer(this.stroke.f);
      gl.deleteFramebuffer(this.tracks.f);
      gl.deleteVertexArray(this.grid.vao);
    }
    const cols = t.cols,
      rows = t.rows,
      pos = new Float32Array(cols * rows * 3),
      idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
    for (let r = 0, i = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        pos[i++] = t.x0 + c * CELL;
        pos[i++] = r * CELL;
        pos[i++] = t.h[r * cols + c];
      }
    for (let r = 0, i = 0; r < rows - 1; r++)
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        idx[i++] = a;
        idx[i++] = a + 1;
        idx[i++] = a + cols;
        idx[i++] = a + 1;
        idx[i++] = a + cols + 1;
        idx[i++] = a + cols;
      }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    buffer(gl, pos);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buffer(gl, idx, gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);
    this.grid = { vao, n: idx.length };
    const nm = new Uint8Array(cols * rows * 4),
      hz = new Uint8Array(cols * rows * 4),
      H = t.h,
      at = (r: number, c: number) => H[clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4,
          z = at(r, c),
          x = t.x0 + c * CELL,
          y = r * CELL,
          gx = (at(r, c + 1) - at(r, c - 1)) / (2 * CELL) + drift(x, y, 5),
          gy = (at(r + 1, c) - at(r - 1, c)) / (2 * CELL) + drift(x, y, 8);
        const n = Math.hypot(gx, gy, 1),
          round = (at(r - 3, c) + at(r + 3, c) + at(r, c - 3) + at(r, c + 3)) / 4 - z;
        nm[i] = ((-gx / n) * 0.5 + 0.5) * 255;
        nm[i + 1] = ((-gy / n) * 0.5 + 0.5) * 255;
        nm[i + 2] = clamp(1 - round / 26, 0, 1) * 255;
        nm[i + 3] = clamp(t.steep(x, y) / 1.6) * 255;
        for (let k = 0; k < 2; k++) {
          const dir = k ? 1 : -1;
          let best = 0;
          for (let j = 1; j < 26; j++) {
            const d = j < 10 ? j : 10 + (j - 10) * 2.4,
              zz = at(Math.round(r + d * 0.22), Math.round(c + dir * d));
            const s = (zz - z) / (d * CELL);
            if (s > best) best = s;
          }
          hz[i + k] = (best / Math.hypot(best, 1)) * 255;
        }
        hz[i + 3] = 255;
      }
    this.norm = texture(gl, cols, rows, nm);
    this.horiz = texture(gl, cols, rows, hz);
    this.stroke = target(gl, 2048, 2048);
    const sp = program(gl, FULLVS, STROKEFS, ['aPos']);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.stroke.f);
    gl.viewport(0, 0, 2048, 2048);
    gl.useProgram(sp.p);
    bind(gl, 0, this.norm);
    bind(gl, 1, this.noise);
    gl.uniform1i(sp.u.uNorm, 0);
    gl.uniform1i(sp.u.uNoise, 1);
    gl.uniform2f(sp.u.uSize, W + 2 * SIDE, t.len + FRONT);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.deleteProgram(sp.p);
    gl.bindTexture(gl.TEXTURE_2D, this.stroke.t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.tracks = target(gl, 1024, 2048);
    gl.bindVertexArray(null);
  }
  resize(w: number, h: number): void {
    const gl = this.gl,
      a = Math.ceil(w / 2),
      b = Math.ceil(h / 2);
    if (this.mask.w === a && this.mask.h === b) return;
    gl.deleteTexture(this.mask.t);
    gl.deleteFramebuffer(this.mask.f);
    this.mask = target(gl, a, b);
  }
  common(p: Prog, f: Frame): void {
    const gl = this.gl,
      u = p.u,
      l = f.light;
    gl.useProgram(p.p);
    gl.uniform4fv(u.uCam, f.cam);
    gl.uniform2f(u.uLen, this.terrain.len, 0);
    gl.uniform3fv(u.uRes, f.res);
    gl.uniform1f(u.uTime, f.time);
    gl.uniform4f(u.uMist, f.mist, this.terrain.wob, f.mist > 0 ? 1 : 0, 0);
    gl.uniform3fv(u.uShade, l.shade);
    gl.uniform3fv(u.uMid, l.mid);
    gl.uniform3fv(u.uLight, l.light);
    gl.uniform3fv(u.uSun, l.sun);
    gl.uniform3fv(u.uSkyTop, l.top);
    gl.uniform3fv(u.uSkyLow, l.low);
    gl.uniform1f(u.uGloom, l.gloom);
    gl.uniform1f(u.uLamps, l.lamps);
    if (u.uGround) gl.uniform4fv(u.uGround, f.ground);
    if (u.uSlopes) gl.uniform1f(u.uSlopes, f.slopes);
    if (u.uNoise) {
      bind(gl, 0, this.noise);
      gl.uniform1i(u.uNoise, 0);
    }
    const put = (k: string, unit: number, t: WebGLTexture) => {
      if (u[k]) {
        bind(gl, unit, t);
        gl.uniform1i(u[k], unit);
      }
    };
    put('uNorm', 1, this.norm);
    put('uHoriz', 2, this.horiz);
    put('uStroke', 3, this.stroke.t);
    put('uTracks', 4, this.tracks.t);
    put('uMask', 5, this.mask.t);
  }
  drawSky(f: Frame, top: number): void {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    this.common(this.skyP, f);
    gl.uniform4f(this.skyP.u.uView, top, 0, 0, f.light.tod);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  drawGround(f: Frame): void {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    this.common(this.terrainP, f);
    gl.bindVertexArray(this.grid.vao);
    gl.drawElements(gl.TRIANGLES, this.grid.n, gl.UNSIGNED_INT, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const r of [this.ribbons, this.ghost])
      if (r?.n) {
        this.common(this.ribbonP, f);
        if (r === this.ghost) gl.uniform1f(this.ribbonP.u.uSlopes, 1);
        gl.bindVertexArray(r.vao);
        gl.drawElements(gl.TRIANGLES, r.n, gl.UNSIGNED_INT, 0);
      }
    gl.bindVertexArray(null);
  }
  setRuns(strips: Strip[], ghost = false): void {
    const gl = this.gl,
      A = 7,
      S = 15;
    let nv = 0,
      ni = 0;
    for (const s of strips) {
      nv += s.pts.length * A;
      ni += Math.max(0, s.pts.length - 1) * (A - 1) * 6;
    }
    const v = new Float32Array(nv * S),
      ix = new Uint32Array(ni);
    let o = 0,
      k = 0,
      base = 0;
    for (const s of strips) {
      let along = 0,
        total = 0;
      const n = s.pts.length;
      for (let i = 1; i < n; i++) total += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
      for (let i = 0; i < n; i++) {
        const [x, y] = s.pts[i],
          a = s.pts[Math.max(0, i - 1)],
          b = s.pts[Math.min(n - 1, i + 1)],
          dx = b[0] - a[0],
          dy = b[1] - a[1],
          d = Math.hypot(dx, dy) || 1,
          nx = -dy / d,
          ny = dx / d;
        if (i) along += Math.hypot(x - s.pts[i - 1][0], y - s.pts[i - 1][1]);
        const st = s.state(i),
          gr = s.grade(i) / 8,
          near = Math.min(along, total - along) / s.half,
          half = s.half * (near < 1 ? Math.max(0.12, Math.sqrt(1 - (1 - near) ** 2)) : 1);
        for (let j = 0; j < A; j++) {
          const u = (j / (A - 1)) * 2 - 1,
            px = x + nx * u * half,
            py = y + ny * u * half;
          v[o] = px;
          v[o + 1] = py;
          v[o + 2] = this.terrain.at(px, py);
          v[o + 3] = u;
          v[o + 4] = along;
          for (let q = 0; q < 6; q++) v[o + 5 + q] = st[q];
          v[o + 11] = gr;
          v[o + 12] = half / 100;
          o += S;
        }
        if (i < n - 1)
          for (let j = 0; j < A - 1; j++) {
            const q = base + i * A + j;
            ix[k++] = q;
            ix[k++] = q + 1;
            ix[k++] = q + A;
            ix[k++] = q + 1;
            ix[k++] = q + A + 1;
            ix[k++] = q + A;
          }
      }
      base += n * A;
    }
    let r = ghost ? this.ghost : this.ribbons;
    if (!r) {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const vb = buffer(gl, 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW),
        ib = buffer(gl, 4, gl.ELEMENT_ARRAY_BUFFER, gl.DYNAMIC_DRAW);
      [
        [0, 3, 0],
        [1, 2, 12],
        [2, 4, 20],
        [3, 4, 36],
      ].forEach(([l, z, off]) => {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, z, gl.FLOAT, false, S * 4, off);
      });
      r = { vao, vb, ib, n: 0, cap: 0 };
      if (ghost) this.ghost = r;
      else this.ribbons = r;
    }
    gl.bindVertexArray(r.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, r.vb);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.DYNAMIC_DRAW);
    r.n = k;
    gl.bindVertexArray(null);
  }
  /** A short mark from one point to another. */
  track(x0: number, y0: number, x1: number, y1: number, w: number): void {
    if (this.nseg >= 3000) return;
    const i = this.nseg++ * 5,
      s = this.segs;
    s[i] = x0;
    s[i + 1] = y0;
    s[i + 2] = x1;
    s[i + 3] = y1;
    s[i + 4] = w;
  }
  /** Prints the marks made since the last frame. `fade` wipes some of the old ones, as falling snow does. */
  printTracks(fade = 0): void {
    if (!this.nseg && fade <= 0) return;
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.tracks.f);
    gl.viewport(0, 0, this.tracks.w, this.tracks.h);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (fade > 0) {
      gl.useProgram(this.fadeP.p);
      gl.uniform1f(this.fadeP.u.uA, fade);
      gl.bindVertexArray(this.quad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (this.nseg) {
      gl.useProgram(this.trackP.p);
      gl.uniform2f(this.trackP.u.uSpan, W, this.terrain.len);
      gl.bindVertexArray(this.segVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.segs, 0, this.nseg * 5);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nseg);
      this.nseg = 0;
    }
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
/** Small wind-blown bumps. The layers are turned against each other so no grid shows on flat snow. */
function drift(x: number, y: number, k: number): number {
  return (
    0.042 * noise((x * 0.82 + y * 0.57) / 37, (y * 0.82 - x * 0.57) / 24, k) +
    0.036 * noise((x * 0.34 - y * 0.94) / 21, (y * 0.34 + x * 0.94) / 29, k + 1) +
    0.022 * noise((x * 0.97 + y * 0.26) / 13, (y * 0.97 - x * 0.26) / 13, k + 2)
  );
}
/** Four tiling noises in one sheet: large, medium, fine, and pure grain. */
function noiseSheet(): Uint8Array {
  const N = 256,
    d = new Uint8Array(N * N * 4),
    tile = (x: number, y: number, cell: number, seed: number) => {
      let v = 0,
        a = 0.5,
        n = 0;
      for (let o = 0; o < 4; o++) {
        const c = Math.max(1, cell >> o),
          m = N / c,
          w = (i: number) => ((i % m) + m) % m,
          fx = x / c,
          fy = y / c,
          ix = Math.floor(fx),
          iy = Math.floor(fy),
          u = fx - ix,
          q = fy - iy,
          s = u * u * (3 - 2 * u),
          t = q * q * (3 - 2 * q),
          g = (i: number, j: number) => noise(w(i) + 0.001, w(j) + 0.001, seed + o);
        v +=
          a *
          ((g(ix, iy) * (1 - s) + g(ix + 1, iy) * s) * (1 - t) + (g(ix, iy + 1) * (1 - s) + g(ix + 1, iy + 1) * s) * t);
        n += a;
        a *= 0.5;
      }
      return clamp((v / n) * 0.62 + 0.5);
    };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      d[i] = tile(x, y, 64, 1) * 255;
      d[i + 1] = tile(x, y, 32, 20) * 255;
      d[i + 2] = tile(x, y, 16, 40) * 255;
      d[i + 3] = (noise(x, y, 60) * 0.5 + 0.5) * 255;
    }
  void fbm;
  return d;
}
