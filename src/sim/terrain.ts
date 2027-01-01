import { Rng, fbm, mix, noise } from './rng.ts';

/**
 * The mountain is a real height field seen by a camera that never turns. Plan coordinates run x to the right and
 * y down the hill toward the viewer. On screen, x stays x and the picture height is `y * SP - h * CP`.
 */
export const PITCH = 0.63,
  SP = Math.sin(PITCH),
  CP = Math.cos(PITCH);
export const W = 1200,
  SIDE = 700,
  FRONT = 520,
  CELL = 10;
export type Pt = [number, number];
export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export interface Shape {
  seed: number;
  /** One entry per part, from the bottom up: how long it is on the map and how steep on average. */
  parts: { name: string; len: number; slope: number }[];
  base: number; // depth of the flat ground at the foot
  gully: number; // how strongly ribs and gullies push a path sideways
  rough: number;
  peak: number; // how sharply the top narrows: 0 is a plateau, 1 a horn
  lean: number; // sideways drift of the summit
  treeline: number; // 0 to 1 of the way up
  forest: number; // 0 to 1
  cliffs: { x: number; y: number; w: number; drop: number; tilt?: number }[]; // y counts up from the foot
  bowls: { x: number; y: number; r: number; deep: number }[];
  knolls: { x: number; y: number; r: number; high: number }[];
  sun: number; // -1 faces away from the sun all day, 1 faces it
}
export interface Tree {
  x: number;
  y: number;
  h: number;
  size: number;
  kind: number;
  lean: number;
}

export class Terrain {
  readonly len: number;
  readonly high: number;
  readonly cols: number;
  readonly rows: number;
  readonly x0 = -SIDE;
  readonly h: Float32Array;
  /** Plan y where each part starts, from the bottom up. `edge[0]` is the foot of the first part. */
  readonly edge: number[] = [];
  readonly trees: Tree[] = [];
  readonly wob: number;
  constructor(readonly shape: Shape) {
    const s = shape;
    this.wob = s.seed % 6;
    let y = s.base;
    const starts: number[] = [];
    for (const p of s.parts) {
      starts.push(y);
      y += p.len;
    }
    this.len = y;
    for (const p of starts) this.edge.push(this.len - p);
    this.edge.push(0);
    this.cols = Math.round((W + 2 * SIDE) / CELL) + 1;
    this.rows = Math.round((this.len + FRONT) / CELL) + 1;
    // Height along the middle, by adding up the slope.
    const n = Math.ceil(this.len / 5) + 1,
      mid = new Float32Array(n);
    let h = 0;
    for (let i = 1; i < n; i++) {
      const up = i * 5;
      let slope = 0.02;
      for (let k = 0; k < s.parts.length; k++) {
        const a = starts[k],
          b = a + s.parts[k].len;
        slope += (s.parts[k].slope - (k ? s.parts[k - 1].slope : 0.02)) * smooth(a - 45, a + 45, up);
        void b;
      }
      // Pitches and benches: a real hill never falls evenly.
      const wave = up < s.base ? 0 : 1 + 0.42 * noise(up / 110, 3.7, s.seed) + 0.2 * noise(up / 47, 9.1, s.seed + 5);
      h += 5 * (up < s.base ? 0.02 : slope * wave);
      mid[i] = h;
    }
    this.high = h;
    const alt = (up: number): number => {
      const t = clamp(up / 5, 0, n - 1.001),
        i = t | 0;
      return mid[i] + (mid[i + 1] - mid[i]) * (t - i);
    };
    this.h = new Float32Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const x = this.x0 + c * CELL,
          py = r * CELL,
          up = this.len - py,
          t = clamp(up / this.len);
        let z = up > 0 ? alt(up) : up * 0.03;
        const cx = W / 2 + s.lean * t * 300 + 50 * noise(t * 2.2, 0.5, s.seed + 31) * smooth(0.1, 0.4, t),
          half = lerp(1050, lerp(760, 300, s.peak), smooth(0.05, 1, t)),
          u = Math.abs(x - cx) / half,
          slope = smooth(s.base * 0.7, s.base + 260, up);
        // The flanks fall away, more so near the top, which gives the mountain its outline against the sky.
        const crag = 1 + 0.5 * smooth(0.55, 0.95, t) * fbm(x / 130, py / 300, s.seed + 13, 3);
        z -=
          z *
          (0.88 * (1 - 1 / (1 + Math.pow(u * crag, lerp(2.6, 1.45, smooth(0.45, 1, t) * s.peak))))) *
          smooth(0.02, 0.75, t);
        // Ribs and gullies run down the hill.
        const rib = 1 - Math.abs(noise(x / 210 + 0.6 * noise(py / 330, 2, s.seed + 3), py / 1150, s.seed + 11)) * 2;
        z += slope * s.gully * (rib * 20 * (0.55 + t) + 26 * noise(x / 430, py / 520, s.seed + 21));
        z += slope * s.rough * (7 * noise(x / 92, py / 105, s.seed + 41) + 2.6 * fbm(x / 34, py / 34, s.seed + 51, 3));
        z +=
          slope *
          smooth(0.6, 0.98, t) *
          s.peak *
          30 *
          (0.5 - Math.abs(noise(x / 74 + py / 400, py / 260, s.seed + 15))) *
          smooth(0.12, 0.5, u);
        for (const b of s.bowls) {
          const d = Math.hypot(x - b.x, (up - b.y) * 1.1) / b.r;
          if (d < 1.35)
            z -= b.deep * (1 - smooth(0.1, 1, d)) - b.deep * 0.16 * smooth(0.75, 1, d) * (1 - smooth(1, 1.35, d));
        }
        for (const k of s.knolls) {
          const d = Math.hypot(x - k.x, up - k.y) / k.r;
          if (d < 1) z += k.high * (1 - smooth(0, 1, d));
        }
        for (const k of s.cliffs) {
          const dx = (x - k.x) / k.w;
          if (Math.abs(dx) > 1.1) continue;
          const line =
              up -
              k.y -
              (k.tilt ?? 0) * (x - k.x) -
              34 * noise(x / 74, k.y, s.seed + 61) -
              12 * noise(x / 19, k.y, s.seed + 62),
            fade = (1 - smooth(0.4, 1.05, Math.abs(dx))) * (0.62 + 0.5 * noise(x / 46, k.y, s.seed + 63)),
            hold = 150;
          // A sudden drop, given back gently above it, so the ground stays level with its neighbours.
          z +=
            k.drop * fade * smooth(-9, 9, line) * (1 - smooth(16, hold, line)) -
            k.drop * 0.25 * fade * smooth(-70, -8, line) * (1 - smooth(-8, 9, line));
        }
        this.h[r * this.cols + c] = z;
      }
    // Nothing may hide behind a rise, or a finger could not reach it.
    const most = (CELL * SP - 1.6) / CP;
    for (let r = this.rows - 2; r >= 0; r--)
      for (let c = 0; c < this.cols; c++) {
        const i = r * this.cols + c,
          below = this.h[i + this.cols];
        if (this.h[i] < below - most) this.h[i] = below - most;
      }
    this.plant();
  }
  at(x: number, y: number): number {
    const gx = clamp((x - this.x0) / CELL, 0, this.cols - 1.001),
      gy = clamp(y / CELL, 0, this.rows - 1.001),
      c = gx | 0,
      r = gy | 0,
      fx = gx - c,
      fy = gy - r,
      i = r * this.cols + c,
      h = this.h;
    const a = h[i],
      b = h[i + 1],
      d = h[i + this.cols],
      e = h[i + this.cols + 1];
    return a + (b - a) * fx + (d - a) * fy + (a - b - d + e) * fx * fy;
  }
  /** Downhill direction and steepness, measured over a skier's width of ground. */
  grad(x: number, y: number): [number, number] {
    return [(this.at(x + 8, y) - this.at(x - 8, y)) / 16, (this.at(x, y + 8) - this.at(x, y - 8)) / 16];
  }
  steep(x: number, y: number): number {
    const [a, b] = this.grad(x, y);
    return Math.hypot(a, b);
  }
  /** Height in the picture. */
  sy(x: number, y: number): number {
    return y * SP - this.at(x, y) * CP;
  }
  /** The ground under a point in the picture. */
  ground(x: number, sy: number): number {
    let lo = 0,
      hi = (this.rows - 1) * CELL;
    if (sy <= this.sy(x, 0)) return 0;
    for (let i = 0; i < 22; i++) {
      const m = (lo + hi) / 2;
      if (this.sy(x, m) < sy) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  }
  /** Which part of the mountain a point is in, counting from 0 at the bottom. The village counts as part 0. */
  part(x: number, y: number): number {
    const w = y + 34 * Math.sin(x / 130 + this.wob) + 20 * Math.sin(x / 57);
    for (let k = this.shape.parts.length - 1; k > 0; k--) if (w < this.edge[k]) return k;
    return 0;
  }
  /** How much sun the ground gets, from -1 in the shade to 1. The sun crosses the sky from left to right, a little toward the viewer. */
  sunny(x: number, y: number): number {
    const [gx, gy] = this.grad(x, y),
      n = Math.hypot(gx, gy, 1);
    return clamp(
      ((gx * 0.7 - 0.45 * gy) / n) * -1.6 +
        this.shape.sun * 0.6 -
        0.2 +
        0.35 * noise(x / 260, y / 330, this.shape.seed + 71),
      -1,
      1,
    );
  }
  private plant(): void {
    const s = this.shape,
      rng = new Rng(mix(s.seed, 77)),
      gap = 22,
      foot = this.len - s.base;
    for (let gy = 12; gy < this.len + FRONT - 20; gy += gap * 0.9)
      for (let gx = -SIDE + 10; gx < W + SIDE - 10; gx += gap) {
        const x = gx + rng.range(-10, 10),
          y = gy + rng.range(-9, 9),
          a = rng.next(),
          b = rng.next(),
          c = rng.next(),
          t = 1 - y / this.len,
          inside = x > -20 && x < W + 20;
        const st = this.steep(x, y);
        if (st > 0.95) continue;
        const line = s.treeline + 0.09 * noise(x / 150, y / 170, s.seed + 81) + (inside ? 0 : 0.06);
        let d = s.forest * (1 - smooth(line - 0.13, line, t));
        d *= smooth(-0.62, -0.02, noise(x / 170, y / 210, s.seed + 91) + (inside ? 0 : 0.3));
        if (inside && y > foot - 40)
          d *= y > this.len + 60 ? smooth(this.len + 60, this.len + 190, y) : 0.05; // the village green
        else if (inside && y > foot - s.parts[0].len)
          d *=
            lerp(0.55, 0.28, smooth(foot - s.parts[0].len, foot, y)) *
            (0.55 + 0.9 * smooth(130, 480, Math.abs(x - W / 2))); // the nursery slope is mostly meadow
        if (a > d) continue;
        const small = smooth(line - 0.3, line, t);
        this.trees.push({
          x,
          y,
          h: this.at(x, y),
          size: (0.72 + 0.5 * b) * (1 - 0.42 * small),
          kind: c < 0.1 ? 4 : c < 0.16 ? 5 : ((c * 97) | 0) % 4,
          lean: (rng.next() - 0.5) * 0.09,
        });
      }
  }
}
