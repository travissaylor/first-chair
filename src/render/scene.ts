import { BUILDS, LIFTS, type LiftKind } from '../sim/catalog.ts';
import { DO, OPEN, type Day, type Skier } from '../sim/day.ts';
import type { Hill } from '../sim/hill.ts';
import { HALVES, inWay, nearest, pointAt, standing, type Build, type Geo, type Lift, type Run } from '../sim/layout.ts';
import { Rng, mix } from '../sim/rng.ts';
import { CP, FRONT, SP, W, clamp, lerp, smooth, type Pt, type Terrain } from '../sim/terrain.ts';
import { mood, type Mood } from './light.ts';
import { FL, PICS, Sprites, type Look, type Pic } from './sprites.ts';
import { World, type Frame, type Strip } from './world.ts';
import type { GL } from './gl.ts';

/** Buildings stand a little larger than life, so they read on a phone. */
export const BIG = 1.3;
/** How far below its point a grip hangs, in screen pixels. */
export const GRIP = 46;
const TAU = Math.PI * 2,
  TREES = ['fir0', 'fir1', 'fir2', 'fir3', 'larch', 'fir2'];
export const JACKETS = [
    0xe2483d, 0xf2a93b, 0x2f9f8f, 0x3f6fc4, 0xe05c93, 0xf4d35e, 0x7a4fa3, 0x4fa3c7, 0xf07a3c, 0x5c9e4a, 0xd8d2f0,
    0xc03050,
  ],
  PANTS = [0x2b3150, 0x6b4a3a, 0x3d4a6b, 0x8a3b3b, 0x4a5a48, 0xe8dcc0, 0x2f2f3f, 0x5a4a7a];
/** Lift paint the player can choose, first the one everybody starts with. */
export const PAINTS = [0xd8362f, 0x2f6fc0, 0x2f8f62, 0xf2a93b, 0x7a4fa3, 0xe05c93, 0x26325a, 0xf3ead4];
const HANG: Partial<Record<LiftKind, number>> = {
    rope: 7.5,
    tbar: 20,
    double: 26,
    quad: 27,
    six: 36,
    gondola: 36,
    tram: 55,
  },
  POST: Partial<Record<LiftKind, number>> = { tbar: 0, double: 0, quad: 1, six: 1, gondola: 1, tram: 2 },
  LANE: Partial<Record<LiftKind, number>> = {
    rope: 2.4,
    tbar: 5,
    double: 7,
    quad: 9.6,
    six: 9.6,
    gondola: 9.6,
    tram: 9,
  };
/** Where the smoke comes out, from the foot of each building. */
const SMOKE: Record<string, [number, number]> = {
  cocoa1: [-5, 24],
  cocoa2: [-5, 24],
  cocoa3: [-13, 18],
  waffle1: [6, 30],
  waffle2: [6, 32],
  waffle3: [6, 33],
  lodge1: [13, 46],
  lodge2: [13, 46],
  lodge3: [13, 48],
  inn1: [14, 54],
  inn2: [14, 60],
  inn3: [14, 60],
  sauna1: [4, 25],
  sauna2: [4, 25],
  sauna3: [4, 25],
  rental3: [6, 30],
  wax3: [-9, 16],
  home0: [5, 24],
  home1: [4, 28],
  home2: [5, 22],
};
export interface Ghost {
  kind: 'lift' | 'build';
  ok: boolean;
  lift?: LiftKind;
  a?: Pt;
  b?: Pt;
  build?: string;
  at?: Pt;
  size?: number;
}
export interface Draft {
  pts: Pt[];
  half: number;
  grade: number[];
  ok: boolean;
  warn: boolean;
}
export interface Cam {
  x: number;
  y: number;
  z: number;
}
export interface View {
  day: Day | null;
  mix: number;
  tod: number;
  gloom: number;
  nature: string;
  fall: number;
  wind: number;
  draft: Draft | null;
  ghost: Ghost | null;
  slopes: number;
  rings: { x: number; y: number; on: number; label?: number }[];
  grips: { x: number; y: number }[];
  hint: Pt[];
  pick: number;
  night: { guns: number[]; groom: number[] } | null;
  fresh: number;
  summer: number;
  calm: boolean;
  few: boolean;
}
export const view0 = (): View => ({
  day: null,
  mix: 1,
  tod: 0.9,
  gloom: 0,
  nature: '',
  fall: 0,
  wind: 0.2,
  draft: null,
  ghost: null,
  slopes: 0,
  rings: [],
  grips: [],
  hint: [],
  pick: 0,
  night: null,
  fresh: 0,
  summer: 0,
  calm: false,
  few: false,
});
interface Cable {
  lift: Lift;
  pts: { x: number; y: number; z: number; s: number }[];
  len: number;
  nx: number;
  ny: number;
  ang: number;
  yaw: number;
  flip: boolean;
}
interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
  g: number;
  t: number;
  life: number;
  c: number;
  a: number;
}
export interface Keep {
  pic: string;
  x: number;
  y: number;
  scale?: number;
}

/** Draws one mountain and everyone on it. Knows nothing about rules: it only looks. */
export class Scene {
  world: World;
  sprites: Sprites;
  hill!: Hill;
  t!: Terrain;
  cam: Cam = { x: 600, y: 700, z: 0.6 };
  w = 1;
  h = 1;
  dpr = 1;
  quality = 1;
  time = 0;
  light!: Mood;
  top = 0;
  bottom = 0;
  private sdata = new Float32Array(0);
  private sbits = new Uint32Array(0);
  private sy = new Float32Array(0);
  private stree = new Int32Array(0);
  private sn = 0;
  private up: boolean[] = [];
  private tip = new Map<number, { a: number; to: number; dir: number; gone: boolean; at: number }>();
  private cables = new Map<number, Cable>();
  private puffs: Puff[] = [];
  private reveal = new Map<number, number>();
  private ver = -1;
  private stripAt = 0;
  private dyn: { y: number; go: () => void }[] = [];
  private pics = PICS;
  keep: Keep[] = [];
  private seen = new Set<number>();
  pops: { x: number; y: number; t: number; pic: Pic; dx: number }[] = [];
  homes = 2;
  private rng = new Rng(9);
  private lastDraft = '';
  private lamps: { x: number; y: number; r: number; k: number }[] = [];
  private smokes: { x: number; y: number; py: number }[] = [];
  private kindle = new Map<number, number>();
  constructor(
    readonly gl: GL,
    images: HTMLImageElement[],
    t: Terrain,
  ) {
    this.world = new World(gl, t);
    this.sprites = new Sprites(gl, images);
    this.t = t;
  }
  setHill(h: Hill, reload: boolean): void {
    if (reload || this.world.terrain !== h.t) this.world.load(h.t);
    this.hill = h;
    this.t = h.t;
    this.ver = -1;
    this.tip.clear();
    this.reveal.clear();
    this.puffs.length = 0;
    this.pops.length = 0;
    this.seen.clear();
    for (const r of h.s.runs) this.seen.add(r.id);
    for (const l of h.s.lifts) this.seen.add(l.id);
    for (const b of h.s.builds) this.seen.add(b.id);
    this.top = Math.min(...Array.from({ length: 60 }, (_, i) => this.t.sy(i * 20, 0)));
    this.bottom = this.t.sy(W / 2, this.t.len + 190);
    this.floor = this.t.sy(W / 2, this.t.len + FRONT - 20);
    this.stripAt = 0;
  }
  size(w: number, h: number, dpr: number): void {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    const cv = this.gl.canvas as HTMLCanvasElement,
      a = Math.round(w * dpr * this.quality),
      b = Math.round(h * dpr * this.quality);
    if (cv.width !== a || cv.height !== b) {
      cv.width = a;
      cv.height = b;
    }
    this.world.resize(a, b);
  }

  // ---- Between the screen, the picture and the map ----

  toPic(sx: number, sy: number): Pt {
    return [this.cam.x + (sx - this.w / 2) / this.cam.z, this.cam.y + (sy - this.h / 2) / this.cam.z];
  }
  toMap(sx: number, sy: number): Pt {
    const [x, y] = this.toPic(sx, sy);
    return [x, this.t.ground(x, y)];
  }
  toScreen(x: number, y: number, up = 0): Pt {
    return [(x - this.cam.x) * this.cam.z + this.w / 2, (this.t.sy(x, y) - up - this.cam.y) * this.cam.z + this.h / 2];
  }
  floor = 0;
  /** The furthest the view can pull back without showing past the edge of the painting. */
  get least(): number {
    return Math.max(this.h / (this.floor - this.top + 240), this.w / (W + 1000));
  }
  clampCam(c: Cam, pad = { t: 70, b: 90 }): void {
    c.z = clamp(c.z, this.least, 2.4);
    const hw = this.w / 2 / c.z,
      x0 = -90,
      x1 = W + 90;
    c.x = hw * 2 >= x1 - x0 ? W / 2 : clamp(c.x, x0 + hw, x1 - hw);
    const y0 = this.top - 110 - pad.t / c.z,
      y1 = Math.min(this.floor, this.bottom + pad.b / c.z),
      hh = this.h / 2 / c.z;
    c.y = hh * 2 >= y1 - y0 ? (y0 + y1) / 2 : clamp(c.y, y0 + hh, y1 - hh);
  }

  // ---- What stands still ----

  private build(): void {
    const { hill, t } = this,
      s = hill.s,
      P = this.pics,
      items: { y: number; tree: number; p: Pic; x: number; k: Look; py: number }[] = [],
      cover = this.capFor(),
      put = (name: string, x: number, y: number, k: Look = {}, up = 0) => {
        const p = P[name];
        if (p) items.push({ y, tree: -1, p, x, k, py: t.sy(x, y) - up });
      };
    this.lamps = [];
    this.smokes = [];
    this.cables.clear();
    this.up = standing(t, s);
    const green = this.greenNow();
    t.trees.forEach((q, i) => {
      const on = this.up[i];
      if (!on && !this.tip.get(i)) return;
      items.push({
        y: q.y,
        tree: i,
        p: P[TREES[q.kind]],
        x: q.x,
        py: t.sy(q.x, q.y),
        k: { scale: q.size, snow: green > 0.5 ? 0 : cover, lean: q.lean },
      });
    });
    const paint = (l: Lift) => PAINTS[l.paint] ?? PAINTS[0];
    for (const l of s.lifts) {
      const c = this.cable(l),
        col = paint(l),
        up = clamp(cover * 0.9 + 0.1),
        k: Look = { snow: up, c: col, flip: c.flip };
      put(`st-${l.kind}-${c.yaw}`, l.a[0], l.a[1], k);
      put(`st-${l.kind}-${c.yaw}`, l.b[0], l.b[1] - 2, k);
      const big = POST[l.kind];
      if (big !== undefined)
        for (const q of c.pts.slice(1, -1)) put(`post-${big}-${c.yaw}`, q.x, q.y, { snow: up, c: col, flip: c.flip });
      for (const e of [l.a, l.b]) this.lamps.push({ x: e[0] + 10, y: e[1] + 8, r: 74, k: 0.8 });
    }
    for (const b of s.builds) this.house(b, items, cover);
    for (const r of s.runs) this.dress(r, put);
    this.village(put, cover);
    for (const k of this.keep) put(k.pic, k.x, k.y, { snow: cover, scale: k.scale ?? 1 });
    items.sort((a, b) => a.y - b.y);
    const n = items.length;
    if (this.sdata.length < n * FL) {
      this.sdata = new Float32Array(n * FL + FL * 400);
      this.sbits = new Uint32Array(this.sdata.buffer);
      this.sy = new Float32Array(n + 400);
      this.stree = new Int32Array(n + 400);
    }
    items.forEach((q, i) => {
      Sprites.write(this.sdata, this.sbits, i, q.p, q.x, q.py, q.x, q.y, q.k);
      this.sy[i] = q.y;
      this.stree[i] = q.tree;
    });
    this.sn = n;
    this.ver = hill.version;
  }
  private greenNow(): number {
    return this.green;
  }
  green = 0;
  private capFor(): number {
    const c = this.hill.s.cover,
      wx = this.hill.today;
    return clamp(smooth(4, 60, c) * 0.42 + (wx.snow > 0 ? Math.min(0.5, wx.snow / 36) : 0) + 0.08);
  }
  private house(
    b: Build,
    items: { y: number; tree: number; p: Pic; x: number; k: Look; py: number }[],
    cover: number,
  ): void {
    const name = `${b.kind}${b.level}`,
      p = this.pics[name],
      y = b.y,
      py = this.t.sy(b.x, b.y),
      born = this.kindle.get(b.id);
    void born;
    if (!p) return;
    items.push({ y: y + 4, tree: -1, p, x: b.x, py, k: { snow: clamp(cover + 0.12), scale: BIG } });
    const r = BUILDS[b.kind].size;
    this.lamps.push({ x: b.x, y: b.y + 14, r: 40 + r * 1.1, k: b.kind === 'fire' ? 1.5 : 0.95 });
    if (r > 60) {
      this.lamps.push({ x: b.x - r * 0.4, y: b.y + 16, r: 70, k: 0.7 });
      this.lamps.push({ x: b.x + r * 0.4, y: b.y + 16, r: 70, k: 0.7 });
    }
    const sm = SMOKE[name];
    if (sm) this.smokes.push({ x: b.x + sm[0] * BIG, y: b.y, py: py - sm[1] * BIG });
    if (b.kind === 'sauna' || b.kind === 'fire') this.smokes.push({ x: b.x, y: b.y, py: py - 12 });
  }
  /** Signs, lamps, guns and jumps along a run. */
  private dress(r: Run, put: (n: string, x: number, y: number, k?: Look, up?: number) => void): void {
    const g = this.hill.net.geo.get(r.id);
    if (!g) return;
    const at = (s: number, side: number): Pt => {
        const q = pointAt(g, s);
        return [q[0] - q[3] * side, q[1] + q[2] * side];
      },
      edge = r.half + 7;
    const m = at(26, edge);
    put(`sign${g.label}`, m[0], m[1]);
    if (r.lamps)
      for (let s = 30, i = 0; s < g.len - 10; s += 92, i++) {
        const p = at(s, i % 2 ? edge : -edge);
        put('lamp', p[0], p[1], { flip: i % 2 === 1 });
        const q = at(s, 0);
        this.lamps.push({ x: q[0], y: q[1], r: 128, k: 1.05 });
      }
    if (r.guns)
      for (let s = 60, i = 0; s < g.len - 20; s += 150, i++) {
        const p = at(s, i % 2 ? edge + 3 : -edge - 3);
        put('gun', p[0], p[1], { flip: i % 2 === 0 });
      }
    if (r.park)
      for (let s = 80, i = 0; s < g.len - 60; s += 74, i++) {
        const p = at(s, ((i % 3) - 1) * r.half * 0.42);
        put(['jump', 'rail', 'box'][i % 3], p[0], p[1], { flip: i % 2 === 0 });
      }
    if (this.hill.s.course === r.id)
      for (let s = 40, i = 0; s < g.len - 30; s += 40, i++) {
        const p = at(s, (i % 2 ? 1 : -1) * r.half * 0.45);
        put(`gate${i % 2}`, p[0], p[1]);
      }
    if (this.hill.s.course === r.id) {
      const p = at(g.len - 12, 0);
      put('finish', p[0], p[1] + 6);
    }
  }
  /** The village grows with the hill: more roofs, more cars, more lights. */
  private village(put: (n: string, x: number, y: number, k?: Look, up?: number) => void, cover: number): void {
    const t = this.t,
      r = new Rng(mix(t.shape.seed, 5)),
      L = t.len,
      k: Look = { snow: clamp(cover + 0.1), scale: 1.25 };
    put('arch', W / 2 - 150, L + 92, { ...k, scale: 1 });
    const spots: [string, number, number][] = [
      ['home1', 250, 176],
      ['home0', 960, 168],
      ['home3', 330, 262],
      ['home0', 130, 214],
      ['home2', 850, 238],
      ['home1', 1080, 236],
      ['home2', 200, 300],
      ['home0', 440, 306],
      ['home1', 760, 316],
      ['home0', 960, 316],
      ['home1', 60, 290],
      ['home2', 1160, 300],
      ['home1', 340, 372],
      ['home0', 880, 390],
      ['home2', 620, 372],
      ['home1', 1050, 392],
    ];
    for (const [n, x, y] of spots.slice(0, this.homes)) {
      put(n, x, L + y, k);
      this.lamps.push({ x, y: L + y + 12, r: 76, k: 0.8 });
      const sm = SMOKE[n];
      if (sm) this.smokes.push({ x: x + sm[0], y: L + y, py: t.sy(x, L + y) - sm[1] });
    }
    const cars = Math.min(26, Math.round((this.hill.s.last?.guests ?? 8) / 9) + 2);
    for (let i = 0; i < cars; i++) {
      const x = 520 + (i % 13) * 27 + r.range(-3, 3),
        y = L + 150 + Math.floor(i / 13) * 26;
      put(`car${i % 3 === 2 ? 2 : 0}`, x, y, { snow: cover * 0.5, c: JACKETS[r.int(JACKETS.length)] });
    }
  }
  private cable(l: Lift): Cable {
    const old = this.cables.get(l.id);
    if (old) return old;
    const t = this.t,
      H = HANG[l.kind] ?? 0,
      dx = l.b[0] - l.a[0],
      dy = l.b[1] - l.a[1],
      d = Math.hypot(dx, dy) || 1,
      pts: Cable['pts'] = [],
      gap = l.kind === 'tram' ? 1e4 : l.kind === 'tbar' ? 105 : 135,
      n = POST[l.kind] === undefined ? 1 : Math.max(1, Math.round(d / gap));
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        x = l.a[0] + dx * f,
        y = l.a[1] + dy * f,
        end = i === 0 || i === n;
      pts.push({
        x,
        y,
        z: t.at(x, y) + (end ? H * (l.kind === 'tram' ? 0.4 : l.kind === 'rope' ? 1 : 0.58) : H),
        s: f,
      });
    }
    if (l.kind === 'tram' && d > 300) {
      const f = 0.34,
        x = l.a[0] + dx * f,
        y = l.a[1] + dy * f;
      pts.splice(1, 0, { x, y, z: t.at(x, y) + H, s: f });
      const f2 = 0.7,
        x2 = l.a[0] + dx * f2,
        y2 = l.a[1] + dy * f2;
      pts.splice(2, 0, { x: x2, y: y2, z: t.at(x2, y2) + H, s: f2 });
    }
    const ang = Math.atan2(dx, -(t.sy(l.b[0], l.b[1]) - t.sy(l.a[0], l.a[1])) / 0.72),
      c: Cable = {
        lift: l,
        pts,
        len: d,
        nx: -dy / d,
        ny: dx / d,
        ang,
        yaw: Math.min(2, Math.round(Math.abs(ang) / 0.42)),
        flip: ang < 0,
      };
    this.cables.set(l.id, c);
    return c;
  }
  /** Where a carrier hangs: `f` of the way up, on the side going up or coming down. */
  hangs(c: Cable, f: number, side: number): [number, number, number, number] {
    const p = c.pts;
    let i = 0;
    while (i < p.length - 2 && p[i + 1].s < f) i++;
    const a = p[i],
      b = p[i + 1],
      u = clamp((f - a.s) / (b.s - a.s)),
      long = (b.s - a.s) * c.len,
      sag = (c.lift.kind === 'tram' ? 0.05 : c.lift.kind === 'rope' ? 0 : 0.035) * long * 4 * u * (1 - u) * 0.5,
      off = (LANE[c.lift.kind] ?? 0) * side,
      x = lerp(a.x, b.x, u),
      y = lerp(a.y, b.y, u),
      z = lerp(a.z, b.z, u) - sag;
    return [x + c.nx * off, (y + c.ny * off) * SP - z * CP, x, y];
  }

  // ---- Runs ----

  private strips(): void {
    const { hill } = this,
      out: Strip[] = [],
      t = this.t;
    const road: Pt[] = [];
    for (let x = -660; x <= 1860; x += 40) road.push([x, t.len + 122 + 10 * Math.sin(x / 190)]);
    if (hill.s.cover < 200) out.push({ pts: road, half: 13, state: () => [0.24, 0, 0, 0, 0, 0.7], grade: () => 0 });
    for (const r of hill.s.runs) {
      const g = hill.net.geo.get(r.id);
      if (!g || (this.reveal.get(r.id) ?? 1) < 1) continue;
      out.push(this.strip(r, g));
    }
    this.world.setRuns(out);
    const pend = [...this.reveal]
      .filter(([, f]) => f < 1)
      .map(([id]) => hill.run(id))
      .filter((r): r is Run => !!r);
    if (!this.lastDraft || pend.length)
      this.world.setRuns(
        pend.map((r) => {
          const g = hill.net.geo.get(r.id)!,
            n = Math.max(2, Math.floor(r.pts.length * (this.reveal.get(r.id) ?? 1))),
            s = this.strip(r, g);
          return { ...s, pts: r.pts.slice(0, n), grade: () => 0 };
        }),
        true,
      );
  }
  private strip(r: Run, g: Geo): Strip {
    const n = r.snow,
      k = n.d.length,
      L = r.pts.length,
      cv = this.hill.s.summer ? 0 : 1;
    return {
      pts: r.pts,
      half: r.half,
      grade: () => 0,
      state: (i) => {
        const f = clamp((i / (L - 1)) * k - 0.5, 0, k - 1),
          a = Math.floor(f),
          b = Math.min(k - 1, a + 1),
          u = f - a,
          m = (v: number[]) => v[a] + (v[b] - v[a]) * u;
        void g;
        return [clamp(m(n.d) / 24) * cv, m(n.g) * cv, clamp(m(n.b) * 1.25), clamp(m(n.f) / 18), m(n.i), m(n.s)];
      },
    };
  }
  private draftStrip(d: Draft | null): void {
    const key = d ? `${d.pts.length},${d.pts[d.pts.length - 1]},${d.half},${d.ok}` : '';
    if (key === this.lastDraft) return;
    this.lastDraft = key;
    if (!d || d.pts.length < 2) {
      this.world.setRuns([], true);
      this.fell(null);
      this.stripAt = 0;
      return;
    }
    const n = d.grade.length;
    this.world.setRuns(
      [
        {
          pts: d.pts,
          half: d.half,
          state: () => [1, 0.8, 0, 0, 0, 0],
          grade: (i) => 1 + Math.min(3, Math.floor(d.grade[Math.min(n - 1, Math.floor((i / d.pts.length) * n))] ?? 0)),
        },
      ],
      true,
    );
    this.fell(d);
  }
  /** Trees in the way of the line being drawn tip over, and stand up again if it goes elsewhere. */
  private fell(d: Draft | null): void {
    const hit = d ? inWay(this.t, d.pts, d.half) : [],
      set = new Set(hit);
    for (const i of hit)
      if (this.up[i]) {
        const q = this.t.trees[i],
          n = nearest(d!.pts, q.x, q.y),
          a = this.tip.get(i);
        if (!a)
          this.tip.set(i, {
            a: 0,
            to: 1,
            dir: q.x < n.x ? -1 : 1,
            gone: false,
            at: this.time + this.rng.next() * 0.12,
          });
        else a.to = 1;
      }
    for (const [i, a] of this.tip) if (!a.gone && !set.has(i)) a.to = 0;
  }
  /** The player said yes: the trees come down for good and the run opens from the top. */
  openRun(r: Run): void {
    this.reveal.set(r.id, 0);
    this.seen.add(r.id);
    this.lastDraft = 'x';
    for (const i of inWay(this.t, r.pts, r.half)) {
      const q = this.t.trees[i];
      const a = this.tip.get(i);
      if (a) {
        a.gone = true;
        a.to = 1;
      } else if (this.up[i])
        this.tip.set(i, {
          a: 0,
          to: 1,
          dir: this.rng.chance(0.5) ? 1 : -1,
          gone: true,
          at: this.time + nearest(r.pts, q.x, q.y).i / r.pts.length,
        });
    }
  }
  /** A puff of snow where something lands. */
  puff(x: number, y: number, n = 10, r = 5): void {
    for (let i = 0; i < n; i++)
      this.puffs.push({
        x: x + this.rng.range(-r, r) * 1.6,
        y,
        z: this.rng.range(0, 4),
        vx: this.rng.range(-14, 14),
        vz: this.rng.range(6, 24),
        r: this.rng.range(r * 0.5, r),
        g: 26,
        t: 0,
        life: this.rng.range(0.5, 1),
        c: 0xf4f8ff,
        a: 0.75,
      });
  }
  pop(x: number, y: number, name: string): void {
    const p = this.paper(name);
    if (p && this.pops.length < 40) this.pops.push({ x, y, t: 0, pic: p, dx: this.rng.range(-3, 3) });
  }
  paper: (name: string) => Pic | undefined = () => undefined;

  // ---- One frame ----

  frame(dt: number, v: View): void {
    const { gl, hill, t, cam, sprites: S } = this;
    this.time += dt;
    const Z = cam.z * this.dpr * this.quality,
      cw = (gl.canvas as HTMLCanvasElement).width,
      ch = (gl.canvas as HTMLCanvasElement).height;
    if (this.ver !== hill.version || Math.abs(this.green - v.summer) > 0.02) {
      this.green = v.summer;
      this.build();
      this.stripAt = 0;
    }
    this.draftStrip(v.draft);
    let moving = false;
    for (const [id, f] of this.reveal)
      if (f < 1) {
        this.reveal.set(id, Math.min(1, f + dt * (v.calm ? 3 : 0.75)));
        moving = true;
      }
    this.stripAt -= dt;
    if (this.stripAt <= 0 || moving) {
      this.strips();
      this.stripAt = v.day ? 1.6 : 1e9;
    }
    if (this.fast !== hill.s.day) {
      this.fast = hill.s.day;
    }
    const m = (this.light = mood(v.tod, v.gloom, v.nature)),
      s = hill.s,
      open = s.parts < t.shape.parts.length ? t.edge[s.parts] : 0,
      cover = v.summer > 0 ? lerp(clamp(0.35 + s.cover / 46), 0.0, v.summer) : clamp(0.42 + s.cover / 62);
    const f: Frame = {
      cam: [cam.x, cam.y, (2 * Z) / cw, (-2 * Z) / ch],
      res: [cw, ch, 1 / Z],
      time: v.calm ? this.time * 0.3 : this.time,
      mist: open,
      light: m,
      ground: [cover, 0, 0, v.summer],
      slopes: v.slopes,
    };
    S.begin();
    const x0 = cam.x - this.w / 2 / cam.z - 60,
      x1 = cam.x + this.w / 2 / cam.z + 60,
      y0 = cam.y - this.h / 2 / cam.z - 70,
      y1 = cam.y + this.h / 2 / cam.z + 90,
      on = (x: number, py: number) => x > x0 && x < x1 && py > y0 && py < y1;
    this.dyn.length = 0;
    this.trees(dt, on);
    this.liftsNow(v, on);
    if (v.day) this.people(v, dt, on);
    this.nightWork(v, dt, on);
    this.puffing(dt, v, on);
    this.dyn.sort((a, b) => a.y - b.y);
    const { sdata, sbits, sy, stree, sn } = this;
    let di = 0;
    const dyn = this.dyn;
    void sbits;
    for (let i = 0; i < sn; i++) {
      while (di < dyn.length && dyn[di].y < sy[i]) dyn[di++].go();
      const o = i * FL,
        x = sdata[o],
        py = sdata[o + 1];
      if (x < x0 || x > x1 || py < y0 || py > y1 || S.n >= 8900 || (stree[i] >= 0 && this.tip.has(stree[i]))) continue;
      const q = S.n++ * FL;
      for (let j = 0; j < FL; j++) S.bits[q + j] = sbits[o + j];
    }
    while (di < dyn.length) dyn[di++].go();
    this.over(v, on);
    if (m.lamps > 0.25)
      for (const b of s.builds) {
        const py = t.sy(b.x, b.y),
          r = BUILDS[b.kind].size;
        if (on(b.x, py)) S.mark(6, b.x, py - r * 0.24, r * 2, r * 1.5, 0xffa040, 0.34 * (m.lamps - 0.25));
      }
    if (m.lamps > 0.03)
      for (const l of this.lamps) {
        const py = t.sy(l.x, l.y);
        if (l.x > x0 - 120 && l.x < x1 + 120 && py > y0 - 90 && py < y1 + 90)
          S.light(
            l.x,
            py,
            l.r,
            [1, 0.74, 0.4],
            l.k * m.lamps * (l.k > 1.2 ? 0.88 + 0.12 * Math.sin(this.time * 9 + l.x) : 1),
          );
      }
    this.world.printTracks(v.fall > 0 && v.day ? dt * 0.03 * v.fall : 0);
    S.upload();
    S.drawMask(f, this.world);
    gl.viewport(0, 0, cw, ch);
    this.world.drawSky(f, this.top);
    this.world.drawGround(f);
    S.draw(f, this.world);
    if (v.fall > 0) S.drawFall(f, this.world, v.few ? v.fall * 0.35 : v.fall, v.wind, this.dpr * this.quality);
  }
  private fast = 0;
  private trees(dt: number, on: (x: number, py: number) => boolean): void {
    const S = this.sprites,
      t = this.t;
    for (const [i, a] of this.tip) {
      if (this.time < a.at) {
        a.a = Math.max(a.a, 0);
      } else {
        const was = a.a;
        a.a = a.to ? Math.min(1, a.a + dt * (0.6 + a.a * 5.5)) : Math.max(0, a.a - dt * 3.4);
        if (was < 1 && a.a >= 1) {
          const q = t.trees[i];
          this.puff(q.x + a.dir * 16, q.y, 4, 5);
        }
      }
      if (!a.to && a.a <= 0) {
        this.tip.delete(i);
        continue;
      }
      if (a.gone && a.a >= 1 && this.time > a.at + 1.6) {
        this.tip.delete(i);
        this.puff(t.trees[i].x, t.trees[i].y, 3, 4);
        this.up[i] = false;
        this.ver = -1;
        continue;
      }
      const q = t.trees[i],
        py = t.sy(q.x, q.y);
      if (!on(q.x, py)) continue;
      const e = a.a * a.a * (3 - 2 * a.a),
        ease = a.to ? a.a * a.a : e;
      this.dyn.push({
        y: q.y,
        go: () =>
          S.push(this.pics[TREES[q.kind]], q.x, py, q.x, q.y, {
            scale: q.size,
            snow: this.capFor() * (1 - a.a),
            lean: q.lean,
            rot: -a.dir * ease * 1.45,
            alpha: a.gone ? 1 : 1 - 0.35 * ease,
          }),
      });
    }
  }
  private liftsNow(v: View, on: (x: number, py: number) => boolean): void {
    const S = this.sprites,
      t = this.t,
      P = this.pics;
    const draw = (l: Lift, alpha: number, run: ReturnType<Day['lifts']['get']> | null): void => {
      const c = alpha < 1 ? this.fresh(l) : this.cable(l),
        kind = l.kind,
        info = LIFTS[kind],
        paint = PAINTS[l.paint] ?? PAINTS[0];
      if (kind === 'carpet') {
        this.dyn.push({
          y: Math.max(l.a[1], l.b[1]) - 20,
          go: () => {
            S.line(l.a[0], t.sy(...l.a) - 2, l.b[0], t.sy(...l.b) - 2, 7, 0x3a4a6a, l.a[0], l.a[1], alpha);
            S.line(l.a[0] - 4, t.sy(...l.a) - 4, l.b[0] - 4, t.sy(...l.b) - 4, 1.4, paint, l.a[0], l.a[1], alpha);
            S.line(l.a[0] + 4, t.sy(...l.a) - 4, l.b[0] + 4, t.sy(...l.b) - 4, 1.4, paint, l.a[0], l.a[1], alpha);
          },
        });
      } else
        for (const side of [-1, 1])
          for (let i = 0; i < c.pts.length - 1; i++) {
            const a = c.pts[i],
              b = c.pts[i + 1],
              N = kind === 'rope' ? 1 : 4;
            for (let j = 0; j < N; j++) {
              const p = this.hangs(c, lerp(a.s, b.s, j / N), side),
                q = this.hangs(c, lerp(a.s, b.s, (j + 1) / N), side);
              if (!on(p[0], p[1]) && !on(q[0], q[1])) continue;
              this.dyn.push({
                y: Math.max(p[3], q[3]) + 3,
                go: () =>
                  S.line(
                    p[0],
                    p[1],
                    q[0],
                    q[1],
                    Math.max(kind === 'rope' ? 0.8 : 1.05, 0.9 / (this.cam.z * this.dpr)),
                    0x3a4264,
                    p[2],
                    p[3],
                    alpha * (this.cam.z < 0.5 ? 0.75 : 1),
                  ),
              });
            }
          }
      const len = Math.hypot(c.len, t.at(...l.b) - t.at(...l.a)),
        sp = run?.sp ?? info.speed * info.gap,
        d0 = run ? run.dist + run.v * (v.mix - 1) : 0,
        name = `car-${kind}-${c.yaw}`;
      if (!P[name]) {
        if (kind === 'carpet' && run) this.riders(run, c, len, v, on);
        return;
      }
      for (const side of kind === 'tram' ? [1, -1] : [1, -1])
        for (
          let p = kind === 'tram' ? (side > 0 ? this.tram(d0, len) : len - this.tram(d0, len)) : d0 % sp;
          p < len;
          p += kind === 'tram' ? 1e9 : sp
        ) {
          const f = clamp(side > 0 ? p / len : 1 - p / len),
            q = this.hangs(c, f, side);
          if (!on(q[0], q[1])) continue;
          this.dyn.push({
            y: q[3] + 2,
            go: () =>
              S.push(P[name], q[0], q[1], q[2], q[3], {
                c: paint,
                flip: c.flip,
                alpha,
                snow: 0,
                glow: 0.6,
                rot: v.wind * 0.03 * Math.sin(this.time * 1.7 + p),
              }),
          });
        }
      if (run) this.riders(run, c, len, v, on);
    };
    for (const l of this.hill.s.lifts) draw(l, 1, v.day?.lifts.get(l.id) ?? null);
    const g = v.ghost;
    if (g?.kind === 'lift' && g.a && g.lift) {
      const b = g.b ?? g.a,
        l: Lift = {
          id: -1,
          kind: g.lift,
          a: g.a,
          b,
          open: true,
          born: 0,
          paid: 0,
          paint: this.hill.s.flags.paint ?? 0,
        };
      if (g.b) draw(l, 0.75, null);
      const c = this.fresh(l),
        k: Look = { alpha: 0.8, c: PAINTS[l.paint], flip: c.flip, flash: g.ok ? 0 : 0.15 };
      for (const e of g.b ? [g.a, g.b] : [g.a])
        this.dyn.push({ y: e[1], go: () => S.push(P[`st-${g.lift}-${c.yaw}`], e[0], t.sy(...e), e[0], e[1], k) });
      if (g.b && POST[g.lift] !== undefined)
        for (const q of c.pts.slice(1, -1))
          this.dyn.push({
            y: q.y,
            go: () => S.push(P[`post-${POST[g.lift!]}-${c.yaw}`], q.x, t.sy(q.x, q.y), q.x, q.y, k),
          });
    }
    if (g?.kind === 'build' && g.at && g.build) {
      const p = P[`${g.build}1`],
        [x, y] = g.at;
      if (p)
        this.dyn.push({
          y: y + 4,
          go: () => S.push(p, x, t.sy(x, y), x, y, { alpha: 0.85, glow: 0.4, flash: g.ok ? 0 : 0.12, scale: BIG }),
        });
    }
  }
  private tram(d: number, len: number): number {
    const p = (d / len) % 2;
    return (p < 1 ? p : 2 - p) * len;
  }
  private fresh(l: Lift): Cable {
    this.cables.delete(-1);
    const c = this.cable(l);
    this.cables.delete(-1);
    return c;
  }
  /** People on a lift sit in their chairs, or stand and hold on. */
  private riders(
    run: NonNullable<ReturnType<Day['lifts']['get']>>,
    c: Cable,
    len: number,
    v: View,
    on: (x: number, py: number) => boolean,
  ): void {
    const S = this.sprites,
      t = this.t,
      kind = run.lift.kind,
      day = v.day!;
    for (const car of run.cars) {
      const p = car.p + run.v * (v.mix - 1),
        f = clamp(car.dir > 0 ? p / len : 1 - p / len),
        q = this.hangs(c, f, car.dir);
      if (kind === 'gondola' || kind === 'tram') {
        for (const id of car.who) {
          const k = day.skier(id);
          if (k) {
            k.vx = q[0];
            k.vy = q[1] + 18;
            k.seen = this.time;
          }
        }
        continue;
      }
      const drag = kind === 'rope' || kind === 'carpet' || kind === 'tbar';
      if (!on(q[0], q[1])) {
        for (const id of car.who) {
          const k = day.skier(id);
          if (k) {
            k.vx = q[0];
            k.vy = q[1];
            k.seen = this.time;
          }
        }
        continue;
      }
      car.who.forEach((id, i) => {
        const k = day.skier(id);
        if (!k) return;
        const off = (i - (car.who.length - 1) / 2) * (kind === 'tbar' ? 6.4 : 5.4),
          look = this.wear(k);
        if (drag) {
          const lane = kind === 'carpet' ? 0 : (LANE[kind] ?? 0) * (kind === 'rope' ? 1.7 : 1),
            gx = lerp(run.lift.a[0], run.lift.b[0], f),
            gy = lerp(run.lift.a[1], run.lift.b[1], f),
            x = gx + c.nx * lane,
            y = gy + c.ny * lane + 1,
            py = t.sy(x, y) - (kind === 'carpet' ? 3 : 0);
          const h = this.head8(
            Math.atan2(run.lift.b[0] - run.lift.a[0], (t.sy(...run.lift.b) - t.sy(...run.lift.a)) / 0.72),
          );
          k.vx = x + off;
          k.vy = py;
          k.seen = this.time;
          this.dyn.push({
            y: y + 0.5,
            go: () =>
              S.push(this.pics[`${this.tag(k)}-${kind === 'carpet' ? 'stand' : 'tow'}-${h}`], x + off, py, x, y, look),
          });
          return;
        }
        const x = q[0] + off * Math.cos(c.ang) * 0.98,
          py = q[1] + 20.4 + off * Math.sin(c.ang) * 0.4;
        k.vx = x;
        k.vy = py;
        k.seen = this.time;
        const yaw = clamp(Math.round(c.ang / 0.35) * -1 + 2, 0, 4);
        this.dyn.push({
          y: q[3] + 1.5,
          go: () => S.push(this.pics[`${k.board ? 'b' : 's'}-sit-${yaw}`], x, py, q[2], q[3], look),
        });
      });
    }
  }
  private head8(a: number): number {
    return ((Math.round((a / TAU) * 8) % 8) + 8) % 8;
  }
  private tag(k: Skier): string {
    return k.k === 'sightseer' ? 'p' : k.board ? 'b' : 's';
  }
  private looks = new Map<number, Look>();
  wear(k: Skier): Look {
    let l = this.looks.get(k.p.s);
    if (l) return l;
    if (this.looks.size > 3000) this.looks.clear();
    const r = new Rng(k.p.s ^ 0x77),
      f = this.dress4(k.regular);
    const suit = k.k === 'racer',
      drab = k.k === 'veteran' && !f,
      j =
        f?.coat ??
        (drab
          ? r.pick([0x7a6a4a, 0x5c6b4a, 0x8a5a44, 0x4a5a6b])
          : k.k === 'learner' && r.chance(0.6)
            ? r.pick([0xf5b63a, 0xf08a3c])
            : r.pick(JACKETS));
    l = {
      a: j,
      b: suit ? j : r.pick(PANTS),
      c: f?.color ?? r.pick(JACKETS),
      scale: (k.kid ? 0.74 : 1) * (k.regular === 'tall' ? 1.5 : 1),
    };
    this.looks.set(k.p.s, l);
    return l;
  }
  dress4: (id: string) => { coat: number; color: number } | null = () => null;
  private people(v: View, dt: number, on: (x: number, py: number) => boolean): void {
    const S = this.sprites,
      t = this.t,
      day = v.day!,
      mix_ = v.mix,
      W2 = this.world,
      P = this.pics;
    for (const l of day.lifts.values())
      l.queue.forEach((id, i) => {
        const k = day.skier(id)!;
        const row = Math.floor(i / 7),
          col = row % 2 ? 6 - (i % 7) : i % 7,
          side = l.lift.a[0] < W / 2 ? -1 : 1;
        k.qx = l.lift.a[0] + side * (col * 8.5 + 3) * (i < 2 ? 0.4 : 1);
        k.qy = l.lift.a[1] + 13 + row * 11 + (i % 2) * 2;
      });
    for (const k of day.sk) {
      if (k.st === 0 || k.st === DO.gone || k.st === DO.ride) continue;
      if (k.st === DO.inside) {
        k.seen = 0;
        continue;
      }
      const far = Math.abs(k.x - k.ox) + Math.abs(k.y - k.oy) > 40;
      let x = far ? k.x : lerp(k.ox, k.x, mix_),
        y = far ? k.y : lerp(k.oy, k.y, mix_);
      const skis = k.st === DO.ski || k.st === DO.race || k.st === DO.torch;
      if (k.st === DO.queue) {
        x = k.qx;
        y = k.qy;
      }
      // Walkers and queuers glide to where the rules put them, so nobody ever jumps.
      let py = t.sy(x, y);
      if (!skis && k.st !== DO.down && this.time - k.seen < 0.5) {
        const e = 1 - Math.exp(-dt * 9),
          dx = x - k.vx,
          dy = py - k.vy;
        if (Math.hypot(dx, dy) < 240) {
          x = k.vx + dx * e;
          py = k.vy + dy * e;
        }
      }
      const mx = x - k.vx,
        my = py - k.vy,
        was = this.time - k.seen < 0.5;
      k.vx = x;
      k.vy = py;
      k.seen = this.time;
      if (!on(x, py) && !skis) continue;
      const look = this.wear(k),
        tag = this.tag(k);
      let name = '';
      if (skis) {
        const dx = k.x - k.ox,
          dy = t.sy(k.x, k.y) - t.sy(k.ox, k.oy),
          a = Math.atan2(dx, dy / 0.7),
          wave = Math.sin(k.ph),
          turn = Math.abs(wave) < 0.32 ? 'glide' : wave > 0 ? 'right' : 'left';
        let da = a - k.face;
        while (da > Math.PI) da -= TAU;
        while (da < -Math.PI) da += TAU;
        k.face += da * (was ? Math.min(1, dt * 14) : 1);
        const h16 = ((Math.round((k.face / TAU) * 16) % 16) + 16) % 16,
          slow = k.p.sk < 0.75 && !k.board && k.v < 60;
        name = slow
          ? `s-plough-${this.head8(k.face)}`
          : (k.st === DO.race || (k.k === 'racer' && k.v > 122)) && !k.board && turn === 'glide'
            ? `s-tuck-${h16}`
            : `${k.board ? 'b' : 's'}-${turn}-${h16}`;
        if (was && Math.hypot(mx, my) < 60 && k.st !== DO.torch) {
          const nx = Math.cos(k.face),
            ox = far ? k.x : lerp(k.ox, k.x, mix_),
            oy = far ? k.y : lerp(k.oy, k.y, mix_);
          const lx = (k as { lx?: number }).lx,
            ly = (k as { ly?: number }).ly;
          if (lx !== undefined && Math.hypot(ox - lx, oy - ly!) < 30) {
            if (k.board) W2.track(lx, ly!, ox, oy, 1.5);
            else {
              W2.track(lx - nx * 1.7, ly!, ox - nx * 1.7, oy, 0.62);
              W2.track(lx + nx * 1.7, ly!, ox + nx * 1.7, oy, 0.62);
            }
          }
          (k as { lx?: number }).lx = ox;
          (k as { ly?: number }).ly = oy;
          if (Math.abs(wave) > 0.8 && k.v > 74 && !v.few && this.rng.chance(dt * 9))
            this.puffs.push({
              x: ox - Math.sin(k.face) * 3 + nx * wave * 6,
              y: oy,
              z: 1,
              vx: nx * wave * 26,
              vz: 11,
              r: this.rng.range(1.6, 3.4),
              g: 26,
              t: 0,
              life: 0.42,
              c: 0xffffff,
              a: 0.85,
            });
        } else {
          (k as { lx?: number }).lx = undefined;
        }
        if (!on(x, py)) continue;
        if (k.st === DO.torch) {
          S.light(x, py - 8, 62, [1, 0.6, 0.24], 1.3);
          const fx = x + 5,
            fy = py - 19;
          this.dyn.push({
            y: y + 0.1,
            go: () => {
              S.push(P[name] ?? P['s-glide-0'], x, py, x, y, look);
              S.mark(6, fx, fy, 22, 26, 0xffa040, 0.95);
              S.mark(6, fx, fy, 8, 11, 0xffffc0, 1);
            },
          });
          continue;
        }
      } else if (k.st === DO.down) name = `${k.board ? 'b' : 's'}-fall-${k.id % 4}`;
      else if (k.cheer > 0 && tag !== 'p') name = `${tag}-cheer-${k.id % 4}`;
      else {
        const sp = Math.hypot(mx, my) / Math.max(dt, 0.001),
          go = sp > 5;
        if (go) k.face = Math.atan2(mx, my / 0.7);
        else if (k.st === DO.queue) k.face = Math.PI;
        name = `${tag}-${go ? (Math.floor(this.time * Math.min(9, 3 + sp * 0.07) + k.id) % 2 ? 'walka' : 'walkb') : 'stand'}-${this.head8(k.face)}`;
      }
      const p = P[name];
      if (!p) continue;
      const bob = k.cheer > 0 && !skis ? Math.abs(Math.sin(this.time * 9 + k.id)) * 3 : 0;
      if (k.id === v.pick) this.dyn.push({ y: y - 0.2, go: () => S.mark(5, x, py, 26, 17, 0xf5c044, 1, 0, 0.35) });
      this.dyn.push({ y, go: () => S.push(p, x, py - bob, x, y, look) });
      if (k.bib && k.st === DO.race) this.dyn.push({ y: y + 0.1, go: () => S.mark(7, x, py - 10, 4, 4, 0xffffff, 1) });
    }
  }
  /** What the crew does after dark: guns blow, groomers crawl. */
  private nightWork(v: View, dt: number, on: (x: number, py: number) => boolean): void {
    if (!v.night) return;
    const S = this.sprites,
      t = this.t,
      h = this.hill;
    for (const id of v.night.guns) {
      const g = h.net.geo.get(id),
        r = h.run(id);
      if (!g || !r?.guns) continue;
      for (let s = 60, i = 0; s < g.len - 20; s += 150, i++) {
        const q = pointAt(g, s),
          sd = i % 2 ? r.half + 10 : -r.half - 10,
          x = q[0] - q[3] * sd,
          y = q[1] + q[2] * sd;
        if (on(x, t.sy(x, y)) && this.rng.chance(dt * (v.few ? 9 : 26)))
          this.puffs.push({
            x: x - Math.sign(sd) * -q[3] * 0,
            y,
            z: 13,
            vx: (q[0] - x) * 0.9 + this.rng.range(-8, 8),
            vz: this.rng.range(16, 30),
            r: this.rng.range(4, 9),
            g: 20,
            t: 0,
            life: this.rng.range(1.2, 2.1),
            c: 0xeaf4ff,
            a: 0.34,
          });
      }
    }
    v.night.groom.forEach((id, i) => {
      const g = h.net.geo.get(id);
      if (!g) return;
      const span = g.len * 2,
        p = (this.time * 46 + i * 170) % span,
        up = p > g.len,
        s = up ? span - p : p,
        q = pointAt(g, s),
        side = (up ? 1 : -1) * g.run.half * 0.4,
        x = q[0] - q[3] * side,
        y = q[1] + q[2] * side,
        q2 = pointAt(g, clamp(s + (up ? -8 : 8), 0, g.len)),
        a = Math.atan2(q2[0] - q[0], (t.sy(q2[0], q2[1]) - t.sy(q[0], q[1])) / 0.72),
        py = t.sy(x, y);
      if (!on(x, py)) return;
      S.light(x + Math.sin(a) * 26, py + Math.cos(a) * 18, 70, [1, 0.92, 0.7], 1.2);
      this.dyn.push({
        y,
        go: () =>
          S.push(this.pics[`groomer-${this.head8(Math.PI + a)}`] ?? this.pics['groomer-0'], x, py, x, y, {
            glow: 1,
            c: PAINTS[h.s.flags.paint ?? 0],
          }),
      });
    });
  }
  private puffing(dt: number, v: View, on: (x: number, py: number) => boolean): void {
    const S = this.sprites,
      t = this.t,
      P = this.puffs;
    if (!v.few && v.summer < 0.5)
      for (const q of this.smokes)
        if (on(q.x, q.py) && this.rng.chance(dt * 1.7))
          P.push({
            x: q.x,
            y: q.y + 6,
            z: (t.sy(q.x, q.y + 6) - q.py) / CP,
            vx: 4 + v.wind * 14,
            vz: 9,
            r: 2.6,
            g: -1,
            t: 0,
            life: 3,
            c: 0xdfe4ee,
            a: 0.34,
          });
    if (P.length > 420) P.splice(0, P.length - 420);
    let n = 0;
    for (const p of P) {
      p.t += dt;
      if (p.t > p.life) continue;
      p.x += p.vx * dt;
      p.z = p.g < 0 ? p.z + p.vz * dt : Math.max(0, p.z + p.vz * dt);
      p.vz -= p.g * dt * (p.g < 0 ? 0 : 1);
      P[n++] = p;
      const f = p.t / p.life,
        py = t.sy(p.x, p.y) - p.z * CP,
        hi = this.light.light;
      if (on(p.x, py)) {
        const r = p.r * (1 + f * 1.7) * 2,
          a = p.a * (1 - f) * Math.min(1, f * 8 + 0.3),
          L = this.light.mid,
          u = p.c === 0xdfe4ee ? 0.35 : 0.8,
          ch = (i: number) => Math.min(255, lerp(L[i], hi[i], u) * 255),
          c = (ch(0) << 16) | (ch(1) << 8) | ch(2);
        this.dyn.push({ y: p.y + 1, go: () => S.mark(4, p.x, py, r, r * 0.86, c, a, 0, 0.05) });
      }
    }
    P.length = n;
  }
  /** Rings, handles and rising numbers go on top of everything. */
  private over(v: View, on: (x: number, py: number) => boolean): void {
    const S = this.sprites,
      t = this.t,
      k = 1 / this.cam.z,
      beat = 0.5 + 0.5 * Math.sin(this.time * 4);
    for (const r of v.rings) {
      const py = t.sy(r.x, r.y);
      if (!on(r.x, py)) continue;
      const c = r.on > 1 ? 0x37b36a : r.on === 1 ? 0xf5c044 : 0xffffff,
        z = (r.on > 1 ? 46 : 38 + beat * 7) * k;
      S.mark(6, r.x, py, z * 1.9, z * 1.5, c, 0.3 + 0.18 * beat);
      S.mark(5, r.x, py, z, z * 0.72, c, 1, 0, 0.3);
      S.mark(4, r.x, py, 11 * k, 8 * k, 0xffffff, 0.95, 0, 0.7);
    }
    // A dotted path to follow, with a light running along it.
    v.hint.forEach((q, i) => {
      const py = t.sy(q[0], q[1]),
        go = (this.time * 7) % (v.hint.length + 8),
        near = Math.max(0, 1 - Math.abs(go - i) / 3);
      if (on(q[0], py)) {
        const w = (9 + near * 8) * k;
        S.mark(4, q[0], py, w + 5 * k, w * 0.8 + 5 * k, 0x26325a, 0.85, 0, 0.8);
        S.mark(4, q[0], py, w, w * 0.8, near > 0.1 ? 0xf5c044 : 0xffffff, 1, 0, 0.8);
      }
    });
    // A grip hangs below the point it moves, so a finger never covers what it is placing.
    for (const g of v.grips) {
      const py = t.sy(g.x, g.y),
        y = py + GRIP * k;
      S.line(g.x, py + 5 * k, g.x, y, 3.5 * k, 0x26325a, 0, 0);
      S.mark(4, g.x, y + 3 * k, 48 * k, 48 * k, 0x1a2344, 0.4, 0, 0.6);
      S.mark(4, g.x, y, 42 * k, 42 * k, 0x26325a, 1, 0, 0.93);
      S.mark(4, g.x, y, 35 * k, 35 * k, 0xf5c044, 1, 0, 0.93);
      S.mark(4, g.x - 5 * k, y - 7 * k, 13 * k, 9 * k, 0xffe9a8, 0.8, 0, 0.3);
      for (const d of [-1, 0, 1])
        S.line(g.x - 7 * k, y + d * 5 * k, g.x + 7 * k, y + d * 5 * k, 2.2 * k, 0x26325a, 0, 0);
    }
    let n = 0;
    for (const p of this.pops) {
      p.t += 1 / 60;
      if (p.t > 1.25) continue;
      this.pops[n++] = p;
      const f = p.t / 1.25,
        py = t.sy(p.x, p.y) - (20 + f * 30) * Math.max(1, k * 0.62),
        sc = Math.max(0.55, k * 0.7) * (f < 0.12 ? f / 0.12 : 1);
      if (on(p.x, py)) S.push(p.pic, p.x + p.dx, py, 0, 0, { scale: sc, alpha: f > 0.7 ? (1 - f) / 0.3 : 1 });
    }
    this.pops.length = n;
  }

  // ---- What is under a finger ----

  pick(sx: number, sy: number, v: View): { kind: 'skier' | 'build' | 'lift' | 'run'; id: number } | null {
    const [px, py] = this.toPic(sx, sy),
      r = 24 / this.cam.z,
      h = this.hill,
      t = this.t;
    if (v.day && this.cam.z > 0.4) {
      let best = 0,
        bd = r;
      for (const k of v.day.sk)
        if (k.st && k.st !== DO.gone && k.st !== DO.inside && this.time - k.seen < 0.4) {
          const d = Math.hypot(k.vx - px, k.vy - 9 - py);
          if (d < bd) {
            bd = d;
            best = k.id;
          }
        }
      if (best) return { kind: 'skier', id: best };
    }
    for (const b of h.s.builds.slice().sort((a, c) => c.y - a.y)) {
      const q = this.pics[`${b.kind}${b.level}`],
        p = { l: q.l * BIG, r: q.r * BIG, t: q.t * BIG, b: q.b * BIG },
        by = t.sy(b.x, b.y),
        pad = Math.max(0, 18 / this.cam.z - (p.r - p.l) / 2);
      if (px > b.x + p.l - pad && px < b.x + p.r + pad && py > by - p.t - pad && py < by - p.b + pad)
        return { kind: 'build', id: b.id };
    }
    let bl = 0,
      ld = r * 0.9;
    for (const l of h.s.lifts) {
      const c = this.cable(l);
      for (let i = 0; i < c.pts.length - 1; i++) {
        const a = c.pts[i],
          b = c.pts[i + 1],
          n = nearest(
            [
              [a.x, a.y * SP - a.z * CP],
              [b.x, b.y * SP - b.z * CP],
            ],
            px,
            py,
          );
        if (n.d < ld) {
          ld = n.d;
          bl = l.id;
        }
      }
      for (const e of [l.a, l.b]) {
        const d = Math.hypot(e[0] - px, t.sy(...e) - 10 - py) - 14;
        if (d < ld) {
          ld = d;
          bl = l.id;
        }
      }
    }
    if (bl) return { kind: 'lift', id: bl };
    let br = 0,
      rd = r * 0.8;
    for (const q of h.s.runs) {
      const g = this.t.ground(px, py),
        n = nearest(q.pts, px, g),
        d = Math.max(0, n.d - q.half);
      if (d < rd) {
        rd = d;
        br = q.id;
      }
    }
    return br ? { kind: 'run', id: br } : null;
  }
}
/** What time the sky shows at each moment of a day. */
export const skyAt = (t: number, evening: boolean, dark: boolean): number =>
  dark
    ? 0.985
    : t < OPEN
      ? lerp(0.05, 0.8, t / OPEN)
      : lerp(0.8, evening ? 1 : 0.9, clamp((t - OPEN) / (evening ? 220 : 360)));
export { HALVES };
