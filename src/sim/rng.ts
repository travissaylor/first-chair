/** A small seeded generator. The same seed always gives the same numbers, on every device. */
export class Rng {
  constructor(public s: number) {
    this.s = s >>> 0;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(a: readonly T[]): T {
    return a[this.int(a.length)];
  }
  /** Roughly bell shaped, centred on 0, almost always within 1. */
  bell(): number {
    return (this.next() + this.next() + this.next() - 1.5) / 1.5;
  }
  /** Picks an index in proportion to its weight. */
  weighted(w: readonly number[]): number {
    let t = 0;
    for (const x of w) t += Math.max(0, x);
    if (t <= 0) return -1;
    let r = this.next() * t;
    for (let i = 0; i < w.length; i++) {
      r -= Math.max(0, w[i]);
      if (r < 0) return i;
    }
    return w.length - 1;
  }
}
/** Mixes numbers into one seed. */
export function mix(...n: number[]): number {
  let h = 0x9e3779b9;
  for (const x of n) {
    h = Math.imul(h ^ (x | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}
const lat = (ix: number, iy: number, seed: number): number => {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
};
/** Smooth noise from -1 to 1. */
export function noise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
    v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = lat(ix, iy, seed),
    b = lat(ix + 1, iy, seed),
    c = lat(ix, iy + 1, seed),
    d = lat(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number, seed: number, oct = 4): number {
  let s = 0,
    a = 0.5,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, y, seed + i * 17);
    n += a;
    a *= 0.5;
    x *= 2.03;
    y *= 2.03;
  }
  return s / n;
}
