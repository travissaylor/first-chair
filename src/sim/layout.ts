import { BUILDS, LIFTS, gradeOf, type BuildKind, type LiftKind } from './catalog.ts';
import { W, clamp, type Pt, type Terrain } from './terrain.ts';

/** Snow on a run, one entry per stretch of about SECT units. Depths in centimetres, the rest from 0 to 1. */
export interface Snow {
  d: number[];
  f: number[];
  b: number[];
  i: number[];
  s: number[];
  g: number[];
}
export interface Run {
  id: number;
  name: string;
  pts: Pt[];
  half: number;
  guns: boolean;
  lamps: boolean;
  park: boolean;
  open: boolean;
  born: number;
  paid: number;
  snow: Snow;
}
export interface Lift {
  id: number;
  kind: LiftKind;
  a: Pt;
  b: Pt;
  open: boolean;
  born: number;
  paid: number;
  paint: number;
}
export interface Build {
  id: number;
  kind: BuildKind;
  x: number;
  y: number;
  level: number;
  opt: number;
  born: number;
  paid: number;
}
export interface Plan {
  runs: Run[];
  lifts: Lift[];
  builds: Build[];
}
export const SECT = 36,
  STEP = 12,
  HALVES = [15, 23, 33],
  BASE = 0;

const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const pathLen = (p: Pt[]): number => {
  let s = 0;
  for (let i = 1; i < p.length; i++) s += dist(p[i - 1], p[i]);
  return s;
};
/** Evens out a finger's path: equal steps, no jitter, always downhill. */
export function tidy(raw: Pt[], t: Terrain): Pt[] {
  if (raw.length < 2) return raw.slice();
  const total = pathLen(raw),
    n = Math.max(2, Math.round(total / STEP)),
    out: Pt[] = [raw[0]];
  let k = 1,
    along = 0;
  for (let i = 1; i < n; i++) {
    const want = (total * i) / n;
    while (k < raw.length - 1 && along + dist(raw[k - 1], raw[k]) < want) along += dist(raw[k - 1], raw[k++]);
    const d = dist(raw[k - 1], raw[k]) || 1,
      f = clamp((want - along) / d);
    out.push([raw[k - 1][0] + (raw[k][0] - raw[k - 1][0]) * f, raw[k - 1][1] + (raw[k][1] - raw[k - 1][1]) * f]);
  }
  out.push(raw[raw.length - 1]);
  for (let pass = 0; pass < 3; pass++)
    for (let i = 1; i < out.length - 1; i++) {
      const x = (out[i - 1][0] + out[i][0] * 2 + out[i + 1][0]) / 4,
        y = (out[i - 1][1] + out[i][1] * 2 + out[i + 1][1]) / 4;
      if (t.at(x, y) <= t.at(...out[i - 1]) + 0.4) out[i] = [x, y];
    }
  return out.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
}
export function nearest(p: Pt[], x: number, y: number): { d: number; i: number; s: number; x: number; y: number } {
  let best = { d: 1e9, i: 0, s: 0, x: 0, y: 0 },
    along = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1],
      [bx, by] = p[i],
      dx = bx - ax,
      dy = by - ay,
      L = Math.hypot(dx, dy) || 1,
      f = clamp(((x - ax) * dx + (y - ay) * dy) / (L * L)),
      qx = ax + dx * f,
      qy = ay + dy * f,
      d = Math.hypot(x - qx, y - qy);
    if (d < best.d) best = { d, i: i - 1 + f, s: along + L * f, x: qx, y: qy };
    along += L;
  }
  return best;
}
export interface Geo {
  run: Run;
  len: number;
  cum: number[];
  grade: number[];
  label: number;
  hard: number;
  drop: number;
}
export function geo(run: Run, t: Terrain): Geo {
  const p = run.pts,
    cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + dist(p[i - 1], p[i]));
  const len = cum[cum.length - 1],
    n = sections(len),
    grade: number[] = [];
  const g: Geo = { run, len, cum, grade, label: 0, hard: 0, drop: t.at(...p[0]) - t.at(...p[p.length - 1]) };
  for (let k = 0; k < n; k++) {
    const a = pointAt(g, (k * len) / n),
      b = pointAt(g, ((k + 1) * len) / n);
    grade.push(gradeOf(Math.max(0, t.at(a[0], a[1]) - t.at(b[0], b[1])) / (len / n)));
  }
  // A run is as hard as its hard parts, not its one worst metre.
  const s = grade.slice().sort((a, b) => a - b);
  g.hard = s[Math.min(n - 1, Math.floor(n * 0.82))];
  g.label = Math.min(3, Math.floor(g.hard));
  return g;
}
export const sections = (len: number): number => Math.max(2, Math.round(len / SECT));
export function pointAt(g: { run: { pts: Pt[] }; cum: number[] }, s: number): [number, number, number, number] {
  const c = g.cum,
    p = g.run.pts;
  let lo = 0,
    hi = c.length - 1;
  const v = clamp(s, 0, c[hi]);
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (c[m] <= v) lo = m;
    else hi = m;
  }
  const L = c[hi] - c[lo] || 1,
    f = (v - c[lo]) / L,
    dx = (p[hi][0] - p[lo][0]) / L,
    dy = (p[hi][1] - p[lo][1]) / L;
  return [p[lo][0] + dx * f * L, p[lo][1] + dy * f * L, dx, dy];
}
export function freshSnow(n: number, d: number): Snow {
  const a = (v: number) => Array.from({ length: n }, () => v);
  return { d: a(d), f: a(0), b: a(0), i: a(0), s: a(0), g: a(0) };
}

/** Where a run branches: at `s` a skier may switch to run `to` at `ts`, stop at hub `hub`, or visit building `b`. */
export interface Fork {
  s: number;
  to?: number;
  ts?: number;
  hub?: number;
  b?: number;
}
export interface Hub {
  id: number;
  x: number;
  y: number;
  up: Lift[];
  top: Lift[];
  starts: number[];
  builds: Build[];
}
export interface Leg {
  run: number;
  s0: number;
  s1: number;
}
export interface Route {
  id: number;
  from: number;
  to: number;
  legs: Leg[];
  len: number;
  hard: number;
  label: number;
  stops: { b: Build; leg: number; s: number }[];
}

/** How the lifts, runs and buildings join up. Worked out from where things stand, so nothing can disagree with the picture. */
export class Net {
  readonly geo = new Map<number, Geo>();
  readonly hubs: Hub[] = [];
  readonly forks = new Map<number, Fork[]>();
  readonly ends = new Map<number, { hub?: number; run?: number; s?: number }>();
  readonly begins = new Map<number, { hub?: number; run?: number; s?: number }>();
  readonly routes: Route[][] = [];
  readonly lift = new Map<number, { from: number; to: number; len: number }>();
  readonly home: number[] = [];
  readonly loose = new Set<number>();
  readonly baseY: number;
  constructor(
    readonly t: Terrain,
    readonly plan: Plan,
  ) {
    this.baseY = t.len - t.shape.base + 18;
    const base: Hub = { id: 0, x: W / 2, y: t.len - t.shape.base * 0.55, up: [], top: [], starts: [], builds: [] };
    this.hubs.push(base);
    const hubAt = (p: Pt): Hub => {
      if (p[1] > this.baseY) return base;
      let h = this.hubs.find(
        (q) => q.id && [...q.up.map((l) => l.a), ...q.top.map((l) => l.b)].some((r) => dist(r, p) < 105),
      );
      if (!h) this.hubs.push((h = { id: this.hubs.length, x: p[0], y: p[1], up: [], top: [], starts: [], builds: [] }));
      return h;
    };
    for (const l of plan.lifts) {
      const to = hubAt(l.b);
      to.top.push(l);
      this.lift.set(l.id, { from: -1, to: to.id, len: Math.hypot(dist(l.a, l.b), t.at(...l.a) - t.at(...l.b)) });
    }
    for (const l of plan.lifts) {
      const from = hubAt(l.a);
      from.up.push(l);
      this.lift.get(l.id)!.from = from.id;
    }
    for (const r of plan.runs) {
      this.geo.set(r.id, geo(r, t));
      this.forks.set(r.id, []);
    }
    for (const r of plan.runs) {
      const p0 = r.pts[0],
        p1 = r.pts[r.pts.length - 1],
        g = this.geo.get(r.id)!;
      const h = this.nearHub(p0, 78, true),
        f = this.nearRun(p0, r.id);
      if (h) {
        this.begins.set(r.id, { hub: h.id });
        h.starts.push(r.id);
      } else if (f) {
        this.begins.set(r.id, { run: f.id, s: f.s });
        this.forks.get(f.id)!.push({ s: f.s, to: r.id, ts: 0 });
      } else this.loose.add(r.id);
      const e = p1[1] > this.baseY - 14 ? base : this.nearHub(p1, 82, false),
        j = this.nearRun(p1, r.id);
      if (e) this.ends.set(r.id, { hub: e.id });
      else if (j) this.ends.set(r.id, { run: j.id, s: j.s });
      else this.loose.add(r.id);
      // Runs that cross let people change between them.
      for (const q of plan.runs)
        if (q.id > r.id) {
          const go = this.geo.get(q.id)!,
            x = cross(r.pts, q.pts);
          if (x) {
            const s0 = x[0] * (g.len / (r.pts.length - 1)),
              s1 = x[1] * (go.len / (q.pts.length - 1));
            if (s0 > 40 && s0 < g.len - 40 && s1 > 40 && s1 < go.len - 40) {
              this.forks.get(r.id)!.push({ s: s0, to: q.id, ts: s1 });
              this.forks.get(q.id)!.push({ s: s1, to: r.id, ts: s0 });
            }
          }
        }
      // A lift that starts beside a run can be reached from it.
      for (const q of this.hubs)
        if (q.id && q.up.length && this.ends.get(r.id)?.hub !== q.id && this.begins.get(r.id)?.hub !== q.id) {
          const n = Math.min(...q.up.map((l) => nearest(r.pts, ...l.a).d));
          if (n < 62) {
            const m = q.up.map((l) => nearest(r.pts, ...l.a)).sort((a, b) => a.d - b.d)[0];
            if (m.s > 30 && m.s < g.len - 20) this.forks.get(r.id)!.push({ s: m.s, hub: q.id });
          }
        }
    }
    for (const b of plan.builds) {
      if (b.y > this.baseY) {
        base.builds.push(b);
        continue;
      }
      const h = this.hubs
        .filter((q) => q.id)
        .map((q) => ({ q, d: Math.hypot(q.x - b.x, q.y - b.y) }))
        .sort((a, c) => a.d - c.d)[0];
      if (h && h.d < 130) {
        h.q.builds.push(b);
        continue;
      }
      let best: { id: number; s: number; d: number } | null = null;
      for (const r of plan.runs) {
        const n = nearest(r.pts, b.x, b.y);
        if (n.d < 95 && (!best || n.d < best.d)) best = { id: r.id, s: n.s, d: n.d };
      }
      if (best) this.forks.get(best.id)!.push({ s: best.s, b: b.id });
      else this.loose.add(b.id);
    }
    for (const f of this.forks.values()) f.sort((a, b) => a.s - b.s);
    for (const h of this.hubs) this.routes.push(this.explore(h));
    // The next hop toward home from every hub, so nobody is ever left up there.
    for (const h of this.hubs) this.home.push(h.id === 0 ? 0 : 99);
    for (let k = 0; k < this.hubs.length; k++)
      for (const h of this.hubs)
        for (const r of this.routes[h.id])
          if (r.to !== h.id) this.home[h.id] = Math.min(this.home[h.id], this.home[r.to] + 1);
    for (const l of plan.lifts)
      if (LIFTS[l.kind].foot) {
        const e = this.lift.get(l.id)!;
        this.home[e.to] = Math.min(this.home[e.to], this.home[e.from] + 1);
      }
  }
  nearHub(p: Pt, r: number, top: boolean): Hub | null {
    let best: Hub | null = null,
      bd = r;
    for (const h of this.hubs)
      for (const l of h.id === 0 ? h.top : [...h.top, ...h.up])
        for (const q of top ? (h.top.includes(l) ? [l.b] : [l.a]) : h.up.includes(l) ? [l.a] : [l.b]) {
          const d = dist(q, p);
          if (d < bd) {
            bd = d;
            best = h;
          }
        }
    return best;
  }
  nearRun(p: Pt, not: number): { id: number; s: number; d: number; x: number; y: number } | null {
    let best = null as { id: number; s: number; d: number; x: number; y: number } | null;
    for (const r of this.plan.runs)
      if (r.id !== not) {
        const n = nearest(r.pts, p[0], p[1]);
        if (n.d < r.half + 26 && (!best || n.d < best.d) && this.reaches(r, n.s))
          best = { id: r.id, s: n.s, d: n.d, x: n.x, y: n.y };
      }
    return best;
  }
  private reaches(r: Run, s: number): boolean {
    return s >= 0 && !!r;
  }
  /** A lift is worth running only if people can ski away from the top of it, or ride back down. */
  usable(l: Lift): boolean {
    const e = this.lift.get(l.id)!;
    return (
      this.home[e.to] < 99 && (this.routes[e.to].length > 0 || !!LIFTS[l.kind].foot || this.hubs[e.to].up.length > 0)
    );
  }
  private explore(h: Hub): Route[] {
    const out: Route[] = [];
    let left = 260;
    const walk = (run: number, s: number, legs: Leg[], used: Set<number>): void => {
      const g = this.geo.get(run)!;
      if (!g.run.open || left-- < 0) return;
      const done = (to: number, s1: number) => {
        const all = [...legs, { run, s0: s, s1 }],
          seen = out.length;
        if (all.length < 7) out.push(this.route(seen, h.id, to, all));
      };
      for (const f of this.forks.get(run)!)
        if (f.s > s + 18 && f.s < g.len - 8) {
          if (f.hub !== undefined) done(f.hub, f.s);
          else if (f.to !== undefined && !used.has(f.to) && legs.length < 5)
            walk(f.to, f.ts!, [...legs, { run, s0: s, s1: f.s }], new Set([...used, f.to]));
        }
      const e = this.ends.get(run);
      if (!e) return;
      if (e.hub !== undefined) done(e.hub, g.len);
      else if (!used.has(e.run!) && legs.length < 6)
        walk(e.run!, e.s!, [...legs, { run, s0: s, s1: g.len }], new Set([...used, e.run!]));
    };
    for (const id of h.starts) walk(id, 0, [], new Set([id]));
    if (out.length > 26) {
      // Keep a spread: the most different ways down, not twenty versions of one.
      const seen = new Map<string, number>(),
        keep = out
          .slice()
          .sort((a, b) => a.legs.length - b.legs.length)
          .filter((r) => {
            const k = r.legs
              .map((l) => l.run)
              .slice(0, 2)
              .join();
            const n = seen.get(k) ?? 0;
            seen.set(k, n + 1);
            return n < 3;
          })
          .slice(0, 26);
      out.length = 0;
      keep.forEach((r, i) => {
        r.id = i;
        out.push(r);
      });
    }
    return out;
  }
  private route(id: number, from: number, to: number, legs: Leg[]): Route {
    let len = 0,
      hard = 0;
    const stops: Route['stops'] = [];
    legs.forEach((l, i) => {
      const g = this.geo.get(l.run)!,
        n = g.grade.length,
        a = Math.floor((l.s0 / g.len) * n),
        b = Math.min(n, Math.ceil((l.s1 / g.len) * n));
      len += l.s1 - l.s0;
      const gs = g.grade.slice(a, b).sort((p, q) => p - q);
      hard = Math.max(hard, gs[Math.floor((gs.length - 1) * 0.85)] ?? 0);
      for (const f of this.forks.get(l.run)!)
        if (f.b !== undefined && f.s > l.s0 && f.s < l.s1) {
          const b2 = this.plan.builds.find((q) => q.id === f.b);
          if (b2) stops.push({ b: b2, leg: i, s: f.s });
        }
    });
    return { id, from, to, legs, len, hard, label: Math.min(3, Math.floor(hard)), stops };
  }
}
/** Where two paths first cross, as positions along each. */
function cross(a: Pt[], b: Pt[]): [number, number] | null {
  for (let i = 1; i < a.length; i++) {
    const [x1, y1] = a[i - 1],
      [x2, y2] = a[i];
    for (let j = 1; j < b.length; j++) {
      const [x3, y3] = b[j - 1],
        [x4, y4] = b[j];
      if (
        Math.max(x1, x2) < Math.min(x3, x4) ||
        Math.max(x3, x4) < Math.min(x1, x2) ||
        Math.max(y1, y2) < Math.min(y3, y4) ||
        Math.max(y3, y4) < Math.min(y1, y2)
      )
        continue;
      const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
      if (!d) continue;
      const u = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d,
        v = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) return [i - 1 + u, j - 1 + v];
    }
  }
  return null;
}
/** Trees that have to come down for a path this wide. */
export const inWay = (t: Terrain, p: Pt[], half: number): number[] => {
  const out: number[] = [];
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  for (const [x, y] of p) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const r = half + 7;
  t.trees.forEach((q, i) => {
    if (q.x > x0 - r && q.x < x1 + r && q.y > y0 - r && q.y < y1 + r && nearest(p, q.x, q.y).d < r) out.push(i);
  });
  return out;
};
/** Every tree still standing, given what has been built. */
export function standing(t: Terrain, plan: Plan): boolean[] {
  const up = t.trees.map(() => true);
  for (const r of plan.runs) for (const i of inWay(t, r.pts, r.half)) up[i] = false;
  for (const l of plan.lifts) {
    for (const i of inWay(t, [l.a, l.b], l.kind === 'tram' || l.kind === 'gondola' ? 6 : 11)) up[i] = false;
    for (const e of [l.a, l.b])
      t.trees.forEach((q, i) => {
        if (Math.hypot(q.x - e[0], (q.y - e[1]) * 1.2) < 36) up[i] = false;
      });
  }
  for (const b of plan.builds) {
    const r = BUILDS[b.kind].size * 0.62;
    t.trees.forEach((q, i) => {
      if (Math.abs(q.x - b.x) < r && q.y > b.y - r * 0.7 && q.y < b.y + r * 0.95) up[i] = false;
    });
  }
  return up;
}
