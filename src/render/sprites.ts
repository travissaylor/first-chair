import atlas from '../art/atlas.json';
import { CP, SP } from '../sim/terrain.ts';
import { bind, buffer, program, texture, type GL, type Prog } from './gl.ts';
import { COMMON, MIST } from './glsl.ts';
import type { Frame, World } from './world.ts';

const urls = import.meta.glob('../art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>;
export const PAGES = ['people', 'wild', 'works'] as const;
type Cell = [number, number, number, number, number, number, number, number];
/** A picture's place on its sheet, and its edges in world units from the point where it stands. */
export interface Pic {
  page: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  l: number;
  t: number;
  r: number;
  b: number;
}
const sizes = atlas.sizes as unknown as Record<string, [number, number]>;
export const PICS: Record<string, Pic> = {};
for (const [name, c] of Object.entries(atlas.cells as unknown as Record<string, Cell>)) {
  const [pg, x, y, w, h, ax, ay, ppu] = c,
    [W, H] = sizes[PAGES[pg]];
  PICS[name] = {
    page: pg,
    u0: x / W,
    v0: y / H,
    u1: (x + w) / W,
    v1: (y + h) / H,
    l: -ax / ppu,
    t: ay / ppu,
    r: (w - ax) / ppu,
    b: (ay - h) / ppu,
  };
}
export async function loadImages(tell: (part: number) => void): Promise<HTMLImageElement[]> {
  let n = 0;
  return Promise.all(
    PAGES.flatMap((p) => [p, `${p}-n`]).map(async (f) => {
      const im = new Image(),
        src = urls[`../art/${f}.webp`];
      if (src) {
        im.src = src;
        await im.decode();
      }
      tell(++n / (PAGES.length * 2));
      return im;
    }),
  );
}

const VS = `${COMMON}
in vec4 aBase,aBox,aUv,aTurn,aC0,aC1,aC2; uniform sampler2D uHoriz; uniform vec2 uCast; uniform float uCastOn;
out vec2 vUv; out vec2 vQ; out vec4 vC0,vC1,vC2; out float vSh,vAlpha; out vec2 vPlan; flat out int vPage; flat out float vFlip; out float vUp;
void main(){
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vec2 q=vec2(mix(aBox.x,aBox.z,c.x),mix(aBox.y,aBox.w,c.y)); vQ=c*2.-1.; vUv=mix(aUv.xy,aUv.zw,c); vUp=q.y;
  float cs=cos(aTurn.x),sn=sin(aTurn.x); q.x+=q.y*aTurn.y*max(0.,q.y)*.02; q=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs);
  vec2 p=aBase.xy+vec2(q.x,-q.y-aTurn.z); if(uCastOn>0.)p=aBase.xy+vec2(q.x+(max(q.y,-2.)+aTurn.z)*uCast.x,-(q.y*.0+(max(q.y,-2.)+aTurn.z)*uCast.y));
  vPlan=aBase.zw; vFlip=aUv.z<aUv.x?-1.:1.; vPage=int(aC1.a*255.+.5); vAlpha=aTurn.w; vC0=aC0; vC1=aC1; vC2=aC2; vec4 hz=texture(uHoriz,areaUv(aBase.zw)); float h=mix(hz.r,hz.g,smoothstep(-.35,.35,uSun.x)); vSh=smoothstep(-.07,.12,h-uSun.z);
  gl_Position=clip(p);
}`;
const FS = `${COMMON}${MIST}
uniform sampler2D uP0,uP1,uP2,uN0,uN1,uN2,uMask,uPaper; uniform vec3 uRes; uniform vec4 uGround;
in vec2 vUv; in vec2 vQ; in vec4 vC0,vC1,vC2; in float vSh,vAlpha,vUp; in vec2 vPlan; flat in int vPage; flat in float vFlip; out vec4 o;
vec3 lamp(vec3 m){ return m*vec3(1.5,1.32,1.)/(1.+m.r); }
void main(){
  if(vPage==8){ o=texture(uPaper,vUv)*vAlpha; return; }
  vec4 c,k; if(vPage==0){c=texture(uP0,vUv);k=texture(uN0,vUv);} else if(vPage==1){c=texture(uP1,vUv);k=texture(uN1,vUv);} else if(vPage==2){c=texture(uP2,vUv);k=texture(uN2,vUv);} 
  else { // simple marks: 3 a line in the light, 4 a soft disc, 5 a ring, 6 a glow, 7 flat colour
    float r=length(vQ); vec3 col=vC0.rgb; float a=vAlpha; if(vPage==3)col*=ramp(.62*(1.-vSh*.7)); if(vPage==4)a*=smoothstep(1.,vUv.x,r); if(vPage==5){float w=vUv.x;a*=smoothstep(1.,1.-w*.35,r)*smoothstep(1.-w*1.35,1.-w,r);} if(vPage==6){a*=pow(max(0.,1.-r),2.);o=vec4(col*a,0.);return;}
    float m=(vPage==3||vC0.a>.5)?mist(vPlan):0.; a*=1.-m; o=vec4(col*a,a); return; }
  if(c.a<.02)discard; vec3 al=c.rgb/c.a; if(vPage==2){ float red=smoothstep(.22,.42,al.r-max(al.g,al.b)*1.15); al=mix(al,vC2.rgb*(.3+.86*al.r),red*step(.5,vC1.g)); } float snow=vC0.a, l; vec3 light=vec3(0.),n=vec3(0.,.55,.83); vec4 mk=texture(uMask,gl_FragCoord.xy/uRes.xy);
  float lowsh=vSh*(1.-.35*smoothstep(0.,60.,vUp));
  if(vPage==0){ // people: the second sheet says which parts are jacket, trousers and hat
    vec3 w=k.rgb; float t=clamp(w.r+w.g+w.b,0.,1.); vec3 dye=(vC0.rgb*w.r+vC1.rgb*w.g+vC2.rgb*w.b)/max(.001,w.r+w.g+w.b); al=mix(al,al*dye,t); l=.74+.18*vQ.x*uSun.x; l*=1.-lowsh*.62; l=mix(l,.62,uGloom*.7); al=mix(al,vec3(1.),0.);
    vec3 s=ramp(l); o=vec4(al*mix(s,vec3(dot(s,vec3(.33))),.25)*1.12+al*lamp(mk.gba)*1.1,1.);
    o.rgb=max(o.rgb,al*.30);  // never lost in the dark
  } else {
    vec3 v=vec3(k.xy*2.-1.,0.); v.x*=vFlip; v.z=sqrt(max(0.,1.-dot(v.xy,v.xy))); n=vec3(v.x,-v.y*SP+v.z*CP,v.y*CP+v.z*SP); // right, front, up
    float br=texture(uNoise,vPlan*.013+vQ*.09).g, nd=dot(n,uSun)/max(.35,uSun.z+.25); l=smoothstep(-.15,1.05,nd*.9+(br-.5)*.4); l*=1.-lowsh*.9; l=mix(l,.5+(n.z-.5)*.35,uGloom*.8);
    float cap=smoothstep(-.06,.10,n.z*.9+(br-.5)*.7-mix(1.25,vPage==1?.5:.42,snow)+(vPage==1?-.06:.1)+smoothstep(20.,60.,vUp)*.12)*step(.02,snow); vec3 rm=ramp(l);
    vec3 body=al*rm*1.1*(vPage==1?1.:1.04), white=ramp(clamp(l+.1,0.,1.)); o=vec4(mix(body,white,cap),1.); o.rgb+=mix(al,vec3(.9),cap)*lamp(mk.gba)*(.4+.6*max(0.,n.y));
    float em=k.b*(vPage==2?1.:0.); o.rgb=mix(o.rgb,mix(vec3(1.,.66,.26),vec3(1.,.88,.50),smoothstep(.45,.95,k.b)),min(1.,em*1.3)*uLamps*(1.-cap)*vC1.r); 
  }
  float m=mist(vPlan); float up=1.-vPlan.y/uLen.x; o.rgb=mix(o.rgb,mix(uSkyLow,uMid,.3),.16*up*(1.-uGloom*.3)+uGloom*.12*up); o.rgb=mix(o.rgb,mistCol(vPlan),m*.93);
  o.rgb=mix(o.rgb,vec3(1.),vC2.a); o*=c.a*vAlpha;
}`;
const SFS = `${COMMON} uniform sampler2D uP0,uP1,uP2; in vec2 vUv; in vec2 vQ; in vec4 vC0,vC1,vC2; in float vSh,vAlpha,vUp; in vec2 vPlan; flat in int vPage; out vec4 o;
void main(){ float a=0.; if(vPage==0)a=texture(uP0,vUv).a; else if(vPage==1)a=texture(uP1,vUv).a; else if(vPage==2)a=texture(uP2,vUv).a; else if(vPage==3)a=.35; else discard; o=vec4(a*vAlpha*(1.-.45*smoothstep(0.,70.,vUp)),0.,0.,0.); }`;
const LVS = `${COMMON} in vec4 aL; in vec4 aLc; out vec2 vQ; out vec4 vC; void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vQ=c; vC=aLc; gl_Position=clip(aL.xy+c*vec2(aL.z,aL.z*.72)); }`;
const LFS = `in vec2 vQ; in vec4 vC; out vec4 o; void main(){ float r=length(vQ); float a=pow(max(0.,1.-r),1.6); o=vec4(0.,vC.rgb*a*vC.a*.5); }`;
const FVS = `${COMMON} uniform vec3 uFall; uniform vec2 uPx; out float vA; void main(){ float i=float(gl_VertexID); float d=.35+.65*hash(vec2(i,3.)); vec2 w=vec2(hash(vec2(i,1.)),hash(vec2(i,2.)));
  w.x+=uTime*uFall.y*.05*d+sin(uTime*.7+i)*.012-uCam.x*uCam.z*.5*d*.6; w.y+=uTime*(.05+.09*d)*(1.+uFall.y*.6)+uCam.y*uCam.w*.5*d*.6; w=fract(w); vA=(.45+.5*d); gl_Position=vec4(w.x*2.-1.,1.-w.y*2.,0.,1.); gl_PointSize=uPx.x*(1.6+3.2*d*d); }`;
const FFS = `uniform vec3 uShade,uLight; in float vA; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,r)*vA; o=vec4(mix(uShade,vec3(1.),.8)*a,a); }`;

export const FL = 19;
const pack = (r: number, g: number, b: number, a: number): number =>
  (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
/** Colours are 0xRRGGBB. The fourth byte carries something else for each of the three. */
export const rgba = (c: number, a: number): number => pack(c >> 16, c >> 8, c, a);
export interface Look {
  rot?: number;
  lean?: number;
  alt?: number;
  alpha?: number;
  a?: number;
  b?: number;
  c?: number;
  snow?: number;
  glow?: number;
  flash?: number;
  scale?: number;
  flip?: boolean;
}

export class Sprites {
  data = new Float32Array(FL * 9000);
  bits = new Uint32Array(this.data.buffer);
  n = 0;
  private lights = new Float32Array(8 * 700);
  private nl = 0;
  private p: Prog;
  private sp: Prog;
  private lp: Prog;
  private fp: Prog;
  private vao: WebGLVertexArrayObject;
  private buf: WebGLBuffer;
  private lvao: WebGLVertexArrayObject;
  private lbuf: WebGLBuffer;
  private none: WebGLVertexArrayObject;
  private tex: WebGLTexture[];
  constructor(
    readonly gl: GL,
    images: HTMLImageElement[],
  ) {
    const at = ['aBase', 'aBox', 'aUv', 'aTurn', 'aC0', 'aC1', 'aC2'];
    this.p = program(gl, VS, FS, at);
    this.sp = program(gl, VS, SFS, at);
    this.lp = program(gl, LVS, LFS, ['aL', 'aLc']);
    this.fp = program(gl, FVS, FFS);
    this.tex = images.map((im, i) => {
      const t = im.naturalWidth
        ? texture(gl, 0, 0, im, { mip: true, premul: i % 2 === 0 })
        : texture(gl, 1, 1, new Uint8Array(4));
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 2.5);
      return t;
    });
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.buf = buffer(gl, this.data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 7; i++) {
      gl.enableVertexAttribArray(i);
      if (i < 4) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FL * 4, i * 16);
      else gl.vertexAttribPointer(i, 4, gl.UNSIGNED_BYTE, true, FL * 4, 64 + (i - 4) * 4);
      gl.vertexAttribDivisor(i, 1);
    }
    this.lvao = gl.createVertexArray()!;
    gl.bindVertexArray(this.lvao);
    this.lbuf = buffer(gl, this.lights.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    this.none = gl.createVertexArray()!;
    gl.bindVertexArray(null);
  }
  paper: WebGLTexture | null = null;
  begin(): void {
    this.n = 0;
    this.nl = 0;
  }
  /** Writes one sprite into `d` at slot `i`. `px`,`py` is its foot in the picture; `x`,`y` the same spot on the map. */
  static write(
    d: Float32Array,
    u: Uint32Array,
    i: number,
    p: Pic,
    px: number,
    py: number,
    x: number,
    y: number,
    k: Look = {},
  ): void {
    const o = i * FL,
      s = k.scale ?? 1;
    d[o] = px;
    d[o + 1] = py;
    d[o + 2] = x;
    d[o + 3] = y;
    d[o + 4] = p.l * s;
    d[o + 5] = p.t * s;
    d[o + 6] = p.r * s;
    d[o + 7] = p.b * s;
    if (k.flip) {
      d[o + 4] = -p.r * s;
      d[o + 6] = -p.l * s;
      d[o + 8] = p.u1;
      d[o + 10] = p.u0;
    } else {
      d[o + 8] = p.u0;
      d[o + 10] = p.u1;
    }
    d[o + 9] = p.v0;
    d[o + 11] = p.v1;
    d[o + 12] = k.rot ?? 0;
    d[o + 13] = k.lean ?? 0;
    d[o + 14] = k.alt ?? 0;
    d[o + 15] = k.alpha ?? 1;
    u[o + 16] = rgba(k.a ?? 0xffffff, (k.snow ?? 0) * 255);
    u[o + 17] =
      p.page === 0 ? rgba(k.b ?? 0xffffff, 0) : pack((k.glow ?? 1) * 255, k.c === undefined ? 0 : 255, 0, p.page);
    u[o + 18] = rgba(k.c ?? 0xffffff, (k.flash ?? 0) * 255);
  }
  push(p: Pic, px: number, py: number, x: number, y: number, k?: Look): void {
    if (this.n < 9000) Sprites.write(this.data, this.bits, this.n++, p, px, py, x, y, k);
  }
  /** A plain mark: 3 lit line, 4 soft disc, 5 ring, 6 glow, 7 flat. Centred on px, py. */
  mark(
    kind: number,
    px: number,
    py: number,
    w: number,
    h: number,
    color: number,
    alpha = 1,
    rot = 0,
    soft = 0.4,
    x = 0,
    y = 0,
  ): void {
    if (this.n >= 9000) return;
    const o = this.n++ * FL,
      d = this.data;
    d[o] = px;
    d[o + 1] = py;
    d[o + 2] = x;
    d[o + 3] = y;
    d[o + 4] = -w / 2;
    d[o + 5] = h / 2;
    d[o + 6] = w / 2;
    d[o + 7] = -h / 2;
    d[o + 8] = d[o + 10] = soft;
    d[o + 9] = d[o + 11] = 0;
    d[o + 12] = rot;
    d[o + 13] = 0;
    d[o + 14] = 0;
    d[o + 15] = alpha;
    this.bits[o + 16] = rgba(color, y > 0 ? 255 : 0);
    this.bits[o + 17] = pack(0, 0, 0, kind);
    this.bits[o + 18] = 0;
  }
  line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    w: number,
    color: number,
    x: number,
    y: number,
    alpha = 1,
    kind = 3,
  ): void {
    this.mark(
      kind,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      Math.hypot(x1 - x0, y1 - y0) + w * 0.6,
      w,
      color,
      alpha,
      -Math.atan2(y1 - y0, x1 - x0),
      0,
      x,
      y,
    );
  }
  light(px: number, py: number, r: number, c: [number, number, number], k: number): void {
    if (this.nl >= 700) return;
    const o = this.nl++ * 8,
      d = this.lights;
    d[o] = px;
    d[o + 1] = py;
    d[o + 2] = r;
    d[o + 4] = c[0];
    d[o + 5] = c[1];
    d[o + 6] = c[2];
    d[o + 7] = k;
  }
  private setup(p: Prog, f: Frame, w: World): void {
    const gl = this.gl;
    w.common(p, f);
    for (let i = 0; i < 3; i++) {
      for (const [k, j] of [
        [`uP${i}`, i * 2],
        [`uN${i}`, i * 2 + 1],
      ] as const)
        if (p.u[k]) {
          bind(gl, 6 + j, this.tex[j]);
          gl.uniform1i(p.u[k], 6 + j);
        }
    }
    if (p.u.uPaper && this.paper) {
      bind(gl, 12, this.paper);
      gl.uniform1i(p.u.uPaper, 12);
    }
    if (p.u.uCast) {
      const s = f.light.sun,
        k = Math.min(1.7, 1 / Math.max(0.12, s[2]));
      gl.uniform2f(p.u.uCast, -s[0] * k, s[1] * k * SP * 0.8 + 0.1);
    }
  }
  /** Sends everything queued to the card once. The shadow pass and the picture pass both draw from it. */
  upload(): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * FL);
  }
  /** Shadows and lamplight go on a half-size picture first, so overlapping shadows never get darker than one. */
  drawMask(f: Frame, w: World): void {
    const gl = this.gl,
      m = w.mask;
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.f);
    gl.viewport(0, 0, m.w, m.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    if (f.light.gloom < 0.85) {
      gl.colorMask(true, false, false, false);
      gl.blendEquation(gl.MAX);
      this.setup(this.sp, f, w);
      gl.uniform1f(this.sp.u.uCastOn, 1);
      gl.bindVertexArray(this.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
      gl.blendEquation(gl.FUNC_ADD);
    }
    if (this.nl && f.light.lamps > 0.02) {
      gl.colorMask(false, true, true, true);
      gl.blendFunc(gl.ONE, gl.ONE);
      w.common(this.lp, f);
      gl.bindVertexArray(this.lvao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lbuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lights, 0, this.nl * 8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nl);
    }
    gl.colorMask(true, true, true, true);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, f.res[0], f.res[1]);
  }
  draw(f: Frame, w: World): void {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.setup(this.p, f, w);
    gl.uniform1f(this.p.u.uCastOn, 0);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    gl.bindVertexArray(null);
  }
  /** Falling snow. `much` is 0 to 1, `wind` pushes it sideways. */
  drawFall(f: Frame, w: World, much: number, wind: number, dpr: number): void {
    if (much <= 0.01) return;
    const gl = this.gl;
    w.common(this.fp, f);
    gl.uniform3f(this.fp.u.uFall, much, wind, 0);
    gl.uniform2f(this.fp.u.uPx, dpr, 0);
    gl.bindVertexArray(this.none);
    gl.drawArrays(gl.POINTS, 0, Math.round(480 * much));
    gl.bindVertexArray(null);
  }
}
export const PIC_UP = CP;
