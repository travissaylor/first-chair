import type { Snow } from './layout.ts';
import type { HillState, Person } from './state.ts';

/** The short form of a mountain, for saving. */
export type Packed = Omit<HillState, 'pool' | 'runs'> & { pool: number[]; runs: unknown[] };
const r1 = (n: number): number => Math.round(n * 10),
  snowOut = (s: Snow): number[][] => [
    s.d.map((v) => Math.round(v * 10)),
    ...[s.f, s.b, s.i, s.s, s.g].map((a, i) =>
      a.every((v) => v < 0.005) ? [] : a.map((v) => Math.round(v * (i === 0 ? 10 : 100))),
    ),
  ],
  snowIn = (a: number[][]): Snow => {
    const n = a[0].length,
      f = (i: number, k: number) => (a[i]?.length === n ? a[i].map((v) => v / k) : Array.from({ length: n }, () => 0));
    return { d: f(0, 10), f: f(1, 10), b: f(2, 100), i: f(3, 100), s: f(4, 100), g: f(5, 100) };
  };
/** Skiers are kept as five whole numbers each. */
const poolOut = (p: Person[]): number[] =>
    p.flatMap((x) => [x.s, x.k, Math.round(x.sk * 1000), Math.round(x.lo * 100), x.v]),
  poolIn = (a: number[]): Person[] => {
    const out: Person[] = [];
    for (let i = 0; i + 4 < a.length; i += 5)
      out.push({ s: a[i], k: a[i + 1], sk: a[i + 2] / 1000, lo: a[i + 3] / 100, v: a[i + 4] });
    return out;
  };
export const hillOut = (h: HillState): Packed => ({
  ...h,
  pool: poolOut(h.pool),
  runs: h.runs.map((r) => ({ ...r, pts: r.pts.flatMap(([x, y]) => [r1(x), r1(y)]), snow: snowOut(r.snow) })),
});
export const hillIn = (h: Packed): HillState => ({
  ...h,
  pool: poolIn(h.pool),
  runs: h.runs.map((q) => {
    const r = q as HillState['runs'][number] & { pts: unknown; snow: unknown },
      p = r.pts as unknown as number[],
      pts: [number, number][] = [];
    for (let i = 0; i + 1 < p.length; i += 2) pts.push([p[i] / 10, p[i + 1] / 10]);
    return { ...r, pts, snow: snowIn(r.snow as unknown as number[][]) };
  }),
});
/** Rounds every number to what is written down, so a game that was saved and loaded goes on exactly like one that was not. */
export const settle = (s: HillState): void => {
  const t = hillIn(hillOut(s));
  s.pool = t.pool;
  s.runs.forEach((r, i) => {
    r.snow = t.runs[i].snow;
  });
};
