import {
  BUILDS,
  KIND,
  KINDS,
  LIFTS,
  SEASON,
  SKY,
  eventOn,
  type BuildKind,
  type Kind,
  type LiftKind,
} from './catalog.ts';
import {
  HALVES,
  Net,
  freshSnow,
  geo,
  inWay,
  pathLen,
  sections,
  tidy,
  type Build,
  type Geo,
  type Lift,
  type Run,
} from './layout.ts';
import { Rng, mix } from './rng.ts';
import {
  forecast,
  plain,
  seasonWeather,
  weekend,
  zero,
  type Guess,
  type HillState,
  type Mods,
  type Wx,
} from './state.ts';
import { W, clamp, smooth, type Pt, type Terrain } from './terrain.ts';
import { runName } from './words.ts';

export interface Quote {
  ok: boolean;
  why: string;
  cost: number;
  warn?: string;
}
export interface RunQuote extends Quote {
  pts: Pt[];
  label: number;
  hard: number;
  len: number;
  trees: number;
  from: string;
  to: string;
  g: Geo | null;
}
export const money = (n: number): number =>
  n < 100
    ? Math.round(n)
    : n < 1000
      ? Math.round(n / 5) * 5
      : n < 10000
        ? Math.round(n / 25) * 25
        : Math.round(n / 100) * 100;
export const PART_COST = [1, 3, 8, 19, 36, 40, 44];

/** One mountain: what stands on it, what the player has decided, and what each night does to the snow. */
export class Hill {
  net: Net;
  wx: Wx[];
  version = 0;
  constructor(
    readonly s: HillState,
    readonly t: Terrain,
    public mods: Mods = plain(),
  ) {
    this.net = new Net(t, s);
    this.wx = seasonWeather(s.seed, s.season, mods, s.peak === 0 && s.season === 1);
  }
  static start(peak: number, name: string, seed: number, cash: number): HillState {
    return {
      peak,
      name,
      seed,
      parts: 1,
      cash,
      debt: 0,
      day: 1,
      season: 1,
      days: 0,
      summer: false,
      hearts: 0,
      level: 1,
      runs: [],
      lifts: [],
      builds: [],
      next: 1,
      pool: [],
      price: 8,
      snow: [],
      groom: [],
      shut: [],
      week: '',
      weekPast: [],
      orders: { snow: 'hand', wait: true, groom: 'hand', leave: true, fare: 'hand', wind: 'safe' },
      crew: [],
      course: 0,
      torch: 0,
      cover: 24,
      opts: {},
      totals: zero(),
      last: null,
      history: [],
      flags: {},
      done: [],
      goals: [],
      stars: 0,
    };
  }
  /** Call after anything is built, moved, opened or closed. */
  rewire(): void {
    this.net = new Net(this.t, this.s);
    this.version++;
  }
  run(id: number): Run | undefined {
    return this.s.runs.find((r) => r.id === id);
  }
  lift(id: number): Lift | undefined {
    return this.s.lifts.find((r) => r.id === id);
  }
  build(id: number): Build | undefined {
    return this.s.builds.find((r) => r.id === id);
  }
  has(k: BuildKind): Build | undefined {
    return this.s.builds.find((b) => b.kind === k);
  }
  level(k: BuildKind): number {
    let n = 0;
    for (const b of this.s.builds) if (b.kind === k && b.level > n) n = b.level;
    return n;
  }
  opt(k: BuildKind): string {
    const b = this.has(k);
    return b ? BUILDS[k].opts[b.opt].id : '';
  }
  get today(): Wx {
    return this.wx[clamp(this.s.day - 1, 0, SEASON - 1)];
  }
  get eye(): number {
    const l = this.level('mast');
    return l ? 0.08 + l * 0.05 + (this.opt('mast') === 'near' ? 0.05 : -0.02) : 0;
  }
  get sight(): number {
    return this.level('mast') ? (this.opt('mast') === 'far' ? 5 : 3) : 2;
  }
  /** The guess at a day, `ahead` days from now. The night before, `ahead` is 1. */
  guess(ahead = 1): Guess | null {
    const d = this.s.day - 1 + ahead;
    return d <= SEASON ? forecast(this.wx[d - 1], this.s.seed, this.s.season, d, ahead, this.eye, this.mods) : null;
  }

  // ---- Prices before anything is spent ----

  opened(x: number, y: number): boolean {
    return this.t.part(x, y) < this.s.parts;
  }
  /** The good lines go first. Each one more of the same costs a little extra. */
  crowding(n: number, free: number, k = 0.14): number {
    return 1 + k * Math.max(0, n - free);
  }
  quoteRun(raw: Pt[], width: number, skipTidy = false): RunQuote {
    const t = this.t,
      half = HALVES[width],
      pts = skipTidy ? raw : tidy(raw, t),
      len = pathLen(pts),
      bad = (why: string): RunQuote => ({
        ok: false,
        why,
        cost: 0,
        pts,
        label: 0,
        hard: 0,
        len,
        trees: 0,
        from: '',
        to: '',
        g: null,
      });
    if (pts.length < 3) return bad('Keep going');
    const run: Run = {
        id: -1,
        name: '',
        pts,
        half,
        guns: false,
        lamps: false,
        park: false,
        open: true,
        born: 0,
        paid: 0,
        snow: freshSnow(2, 0),
      },
      g = geo(run, t),
      trees = inWay(t, pts, half).length,
      p0 = pts[0],
      p1 = pts[pts.length - 1];
    let part = 0,
      cost = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (x < 20 || x > W - 20) return { ...bad('That is outside your land'), g, label: g.label, hard: g.hard, trees };
      if (!this.opened(x, y)) return { ...bad('That part is not open yet'), g, label: g.label, hard: g.hard, trees };
      if (t.at(x, y) > t.at(...pts[i - 1]) + 1.4)
        return { ...bad('Runs only go down'), g, label: g.label, hard: g.hard, trees };
      const k = t.part(x, y);
      part = Math.max(part, k);
      cost += (len / (pts.length - 1)) * (half / 23) * 0.21 * PART_COST[k];
    }
    for (const b of this.s.builds)
      if (
        pts.some(
          (p) => Math.hypot(p[0] - b.x, p[1] - b.y) < half + BUILDS[b.kind].size * 0.3 && p[1] < this.net.baseY - 6,
        )
      )
        return {
          ...bad(`The ${BUILDS[b.kind].name.toLowerCase()} is in the way`),
          g,
          label: g.label,
          hard: g.hard,
          trees,
        };
    const h0 = this.net.nearHub(p0, 78, true),
      f0 = h0 ? null : this.net.nearRun(p0, -1),
      e = p1[1] > this.net.baseY - 14,
      h1 = e ? null : this.net.nearHub(p1, 82, false),
      j1 = e || h1 ? null : this.net.nearRun(p1, -1),
      name = (id: number) => this.run(id)?.name ?? '';
    cost = money(
      (cost + trees * 1.5 * PART_COST[part] * this.mods.trees) *
        this.crowding(this.s.runs.filter((r) => this.partOf(r) === part).length, 5) *
        this.mods.build *
        this.mods.run,
    );
    // Nobody is ever stuck: the first run costs no more than there is, and the valley lends a first rope tow.
    if (!this.s.runs.length) cost = Math.min(cost, Math.max(0, Math.floor(this.s.cash)));
    const all = {
        cost,
        pts,
        label: g.label,
        hard: g.hard,
        len,
        trees,
        g,
        from: h0 ? 'the lift' : f0 ? name(f0.id) : '',
        to: e ? 'the village' : h1 ? 'a lift' : j1 ? name(j1.id) : '',
      },
      stop = (why: string): RunQuote => ({ ok: false, why, ...all });
    if (this.mods.noTrees !== undefined && trees + this.s.totals.trees > this.mods.noTrees)
      return stop('Too many old trees in the way');
    if (!h0 && !f0) return stop('Start at the top of a lift, or on another run');
    if (len < 110) return stop('A little longer');
    if (g.grade.some((v, i) => v > 4.25 && g.grade[i] > 4.25)) return stop('That is a cliff');
    if (!all.to) return stop('Bring it to a lift, a run or the village');
    if (f0 && j1 && f0.id === j1.id && j1.s < f0.s + 30) return stop('Bring it out further down');
    if (this.s.cash < cost) return { ...stop('Not enough money yet') };
    return { ok: true, why: '', ...all };
  }
  quoteLift(kind: LiftKind, a: Pt, b: Pt): Quote & { len: number; rise: number } {
    const k = LIFTS[kind],
      len = Math.hypot(a[0] - b[0], a[1] - b[1]),
      rise = this.t.at(...b) - this.t.at(...a),
      part = Math.max(this.t.part(...a), this.t.part(...b)),
      cost =
        kind === 'rope' && !this.s.lifts.length
          ? 0
          : money(
              (k.cost + k.per * len) *
                this.crowding(this.s.lifts.filter((l) => l.kind === kind).length, 1, 0.45) *
                this.mods.lift *
                this.mods.build,
            ),
      all = { len, rise, cost },
      stop = (why: string) => ({ ok: false, why, ...all });
    if (!this.opened(...a) || !this.opened(...b)) return stop('That part is not open yet');
    void part;
    if (a[0] < 30 || a[0] > W - 30 || b[0] < 30 || b[0] > W - 30) return stop('That is outside your land');
    if (rise < 12) return stop('The top must be higher than the bottom');
    if (len < k.min) return stop('Too short');
    if (len > k.max) return stop(`Too far for a ${k.name.toLowerCase()}`);
    for (const l of this.s.lifts)
      if (Math.hypot(l.a[0] - a[0], l.a[1] - a[1]) < 26 || Math.hypot(l.b[0] - b[0], l.b[1] - b[1]) < 26)
        return stop('Too close to another lift');
    for (const l of this.s.builds) {
      const r = BUILDS[l.kind].size * 0.45 + 14;
      if (Math.hypot(l.x - a[0], l.y - a[1]) < r || Math.hypot(l.x - b[0], l.y - b[1]) < r)
        return stop('Something stands there already');
    }
    if (this.t.steep(...a) > 0.9 || this.t.steep(...b) > 0.95) return stop('Too steep for a station');
    const near =
      a[1] > this.net.baseY ||
      !!this.net.nearHub(a, 105, false) ||
      !!this.net.nearHub(a, 105, true) ||
      !!this.net.nearRun(a, -1);
    if (!near) return stop('People could not reach the bottom');
    if (this.s.cash < cost) return stop('Not enough money yet');
    return { ok: true, why: '', ...all };
  }
  buildCost(kind: BuildKind, level = 1): number {
    const n = this.s.builds.filter((b) => b.kind === kind).length;
    return money(BUILDS[kind].cost * [1, 2.4, 7][level - 1] * (level === 1 ? 1 + n * 0.5 : 1) * this.mods.build);
  }
  quoteBuild(kind: BuildKind, x: number, y: number): Quote & { view: number } {
    const k = BUILDS[kind],
      cost = this.buildCost(kind),
      view = this.view(x, y),
      stop = (why: string) => ({ ok: false, why, cost, view }),
      base = y > this.net.baseY - 20;
    if (x < 40 || x > W - 40 || y > this.t.len + 86) return stop('That is outside your land');
    if (!this.opened(x, y)) return stop('That part is not open yet');
    if (k.where === 'base' && !base) return stop('This belongs in the village');
    if (k.where === 'hill' && base) return stop('This belongs on the mountain');
    if (k.max && this.s.builds.filter((b) => b.kind === kind).length >= k.max)
      return stop(k.max === 1 ? 'You have one already' : 'You have enough of these');
    if (
      base &&
      this.mods.baseLots !== undefined &&
      this.s.builds.filter((b) => b.y > this.net.baseY - 20).length >= this.mods.baseLots
    )
      return stop('The village is full. Build on the mountain');
    if (this.t.steep(x, y) > 0.62) return stop('Too steep to build on');
    for (const b of this.s.builds)
      if (Math.hypot(b.x - x, (b.y - y) * 1.25) < (BUILDS[b.kind].size + k.size) * 0.46)
        return stop('Too close to its neighbour');
    for (const l of this.s.lifts)
      for (const e of [l.a, l.b])
        if (Math.hypot(e[0] - x, (e[1] - y) * 1.2) < k.size * 0.45 + 18) return stop('Too close to a lift');
    for (const r of this.s.runs)
      if (
        !base &&
        this.s.runs.length &&
        Math.min(...r.pts.map((p) => Math.hypot(p[0] - x, p[1] - y))) < r.half + k.size * 0.36
      )
        return stop('That would block a run');
    if (this.s.cash < cost) return stop('Not enough money yet');
    const far =
      !base &&
      !this.net.hubs.some((h) => h.id && Math.hypot(h.x - x, h.y - y) < 130) &&
      !this.s.runs.some((r) => r.pts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 90));
    if (far) return stop('Nobody would pass by here');
    return { ok: true, why: '', cost, view };
  }
  /** How good the view is from a spot, 0 to 1. */
  view(x: number, y: number): number {
    const t = this.t;
    return clamp(
      (t.at(x, y) / t.high) * 0.85 +
        0.3 * smooth(0, 60, t.at(x, y) - (t.at(x - 160, y + 60) + t.at(x + 160, y + 60)) / 2),
    );
  }

  // ---- Commands ----

  private pay(n: number): void {
    this.s.cash -= n;
  }
  /** Something bought since the last day of skiing can be handed back for all of its price. */
  fresh(o: { born: number }): boolean {
    return o.born === this.stamp;
  }
  get stamp(): number {
    return this.s.season * 100 + this.s.day;
  }
  addRun(raw: Pt[], width: number, skipTidy = false): Run | null {
    const q = this.quoteRun(raw, width, skipTidy);
    if (!q.ok) return null;
    const id = this.s.next++,
      seed = mix(this.s.seed, id, 9);
    const r: Run = {
      id,
      name: runName(
        q.label,
        this.s.runs.map((x) => x.name),
        seed,
      ),
      pts: q.pts,
      half: HALVES[width],
      guns: false,
      lamps: false,
      park: false,
      open: true,
      born: this.stamp,
      paid: q.cost,
      snow: freshSnow(sections(q.len), Math.max(6, this.s.cover * 0.9)),
    };
    this.pay(q.cost);
    this.s.runs.push(r);
    this.s.totals.trees += q.trees;
    this.rewire();
    return r;
  }
  addLift(kind: LiftKind, a: Pt, b: Pt): Lift | null {
    const q = this.quoteLift(kind, a, b);
    if (!q.ok) return null;
    const l: Lift = {
      id: this.s.next++,
      kind,
      a: [Math.round(a[0]), Math.round(a[1])],
      b: [Math.round(b[0]), Math.round(b[1])],
      open: true,
      born: this.stamp,
      paid: q.cost,
      paint: this.s.flags.paint ?? 0,
    };
    this.pay(q.cost);
    this.s.lifts.push(l);
    this.rewire();
    return l;
  }
  addBuild(kind: BuildKind, x: number, y: number): Build | null {
    const q = this.quoteBuild(kind, x, y);
    if (!q.ok) return null;
    const b: Build = {
      id: this.s.next++,
      kind,
      x: Math.round(x),
      y: Math.round(y),
      level: 1,
      opt: Math.min(BUILDS[kind].opts.length - 1, 0),
      born: this.stamp,
      paid: q.cost,
    };
    this.pay(q.cost);
    this.s.builds.push(b);
    this.rewire();
    return b;
  }
  upgrade(id: number): boolean {
    const b = this.build(id);
    if (!b || b.level >= 3) return false;
    const c = this.buildCost(b.kind, b.level + 1);
    if (this.s.cash < c) return false;
    this.pay(c);
    b.level++;
    b.paid += c;
    this.version++;
    return true;
  }
  gunCost(r: Run): number {
    return money(
      this.net.geo.get(r.id)!.len * 0.42 * (r.half / 23) * PART_COST[this.partOf(r)] ** 0.8 * this.mods.build,
    );
  }
  lampCost(r: Run): number {
    return money(this.net.geo.get(r.id)!.len * 1.9 * PART_COST[this.partOf(r)] ** 0.6 * this.mods.build);
  }
  partOf(r: Run): number {
    return this.t.part(...r.pts[0]);
  }
  fit(id: number, what: 'guns' | 'lamps'): boolean {
    const r = this.run(id);
    if (!r || r[what]) return false;
    const c = what === 'guns' ? this.gunCost(r) : this.lampCost(r);
    if (this.s.cash < c) return false;
    this.pay(c);
    r[what] = true;
    r.paid += c;
    this.version++;
    return true;
  }
  setPark(id: number): void {
    for (const r of this.s.runs) r.park = r.id === id && !r.park;
    this.version++;
  }
  refund(o: { born: number; paid: number }): number {
    return this.fresh(o) ? o.paid : money(o.paid * 0.4);
  }
  remove(id: number): boolean {
    const s = this.s,
      go = <T extends { id: number; born: number; paid: number }>(list: T[]): boolean => {
        const i = list.findIndex((o) => o.id === id);
        if (i < 0) return false;
        s.cash += this.refund(list[i]);
        list.splice(i, 1);
        return true;
      };
    const ok = go(s.runs) || go(s.lifts) || go(s.builds);
    if (ok) {
      s.snow = s.snow.filter((x) => x !== id);
      s.groom = s.groom.filter((x) => x !== id);
      s.shut = s.shut.filter((x) => x !== id);
      if (s.course === id) s.course = 0;
      if (s.torch === id) s.torch = 0;
      this.rewire();
    }
    return ok;
  }

  // ---- What the hill is worth to people ----

  /** Average condition of a run, in the words people use. */
  cond(r: Run): {
    depth: number;
    fresh: number;
    bumps: number;
    ice: number;
    slush: number;
    groomed: number;
    thin: number;
    word: string;
  } {
    const n = r.snow,
      k = n.d.length,
      avg = (a: number[]) => {
        let v = 0;
        for (const x of a) v += x;
        return v / k;
      },
      depth = avg(n.d),
      fresh = avg(n.f),
      bumps = avg(n.b),
      ice = avg(n.i),
      slush = avg(n.s),
      groomed = avg(n.g),
      thin = n.d.filter((d) => d < 9).length / k;
    const word =
      thin > 0.55
        ? 'Bare'
        : thin > 0.18
          ? 'Thin'
          : fresh > 9
            ? 'Deep powder'
            : slush > 0.5
              ? 'Slushy'
              : ice > 0.5
                ? 'Icy'
                : bumps > 0.5
                  ? 'Bumpy'
                  : fresh > 3
                    ? 'Fresh snow'
                    : groomed > 0.5
                      ? 'Smooth'
                      : 'Packed';
    return { depth, fresh, bumps, ice, slush, groomed, thin, word };
  }
  /** How well a run suits somebody, from 0 to 1. */
  suits(hard: number, sk: number): number {
    const d = hard - sk;
    return d > 0.35 ? clamp(1 - (d - 0.35) * 1.5) : d < -0.55 ? clamp(1 + (d + 0.55) * 0.62, 0.12) : 1;
  }
  /** What the hill offers a kind of person, before weather: a number that grows with every run, lift and comfort that suits them. */
  offer(k: Kind, sk?: number): number {
    const info = KIND[k],
      mid = sk ?? (info.skill[0] + info.skill[1]) / 2;
    if (k === 'sightseer') {
      const foot = this.s.lifts.filter((l) => LIFTS[l.kind].foot).length;
      return foot
        ? 2.2 +
            this.s.builds
              .filter((b) => b.y < this.net.baseY && (b.kind === 'lodge' || b.kind === 'view' || b.kind === 'waffle'))
              .reduce((a, b) => a + b.level * 0.45 + this.view(b.x, b.y) * 0.8, 0)
        : 0;
    }
    const v = this.s.runs
      .filter((r) => !this.net.loose.has(r.id) && r.open)
      .map((r) => {
        const g = this.net.geo.get(r.id)!;
        return {
          x: this.suits(g.hard, mid) * Math.pow(Math.min(1200, g.len) / 340, 0.55) * (r.park && k === 'park' ? 2 : 1),
          like: g.label * 8 + this.partOf(r),
        };
      })
      .sort((a, b) => b.x - a.x);
    let s = 0;
    const seen: Record<number, number> = {};
    // A run that skis like the last one, in the same place, adds little. A new kind of run or a new place adds a lot.
    v.forEach((q, i) => {
      const n = (seen[q.like] = (seen[q.like] ?? -1) + 1);
      s += q.x * Math.pow(0.8, i) * Math.pow(0.86, n);
    });
    let ride = 0,
      n = 0;
    for (const l of this.s.lifts) {
      ride += LIFTS[l.kind].comfort;
      n++;
    }
    return s * (1 + (n ? ride / n : 0) * 0.12);
  }
  comforts(k: Kind): number {
    let v = 0;
    const w: Partial<Record<BuildKind, number>> = {
        cocoa: 0.4,
        rental: k === 'learner' ? 1 : 0.2,
        school: k === 'learner' ? 1.2 : 0.2,
        waffle: 0.7,
        lodge: 1.6,
        fire: 0.4,
        garden: k === 'family' ? 1.8 : 0,
        view: 0.5,
        band: 0.8,
        inn: 1.4,
        sauna: 1,
        wax: k === 'racer' ? 1 : 0.2,
        race: k === 'racer' ? 1.6 : 0.2,
        park: k === 'park' ? 1.6 : 0,
      },
      seen: Partial<Record<BuildKind, number>> = {};
    for (const b of this.s.builds) {
      const c = (seen[b.kind] = (seen[b.kind] ?? 0) + 1);
      v += ((w[b.kind] ?? 0) * (1 + (b.level - 1) * 0.4)) / c;
    }
    return v;
  }
  /** Snow report as people hear it: how good the runs that suit them are today. */
  report(k: Kind, wx: Wx): number {
    let v = 0,
      w = 0;
    const L = KIND[k].likes,
      mid = (KIND[k].skill[0] + KIND[k].skill[1]) / 2;
    if (k === 'sightseer') return 1;
    for (const r of this.s.runs) {
      const g = this.net.geo.get(r.id)!,
        f = this.suits(g.hard, mid);
      if (f < 0.2 || this.s.shut.includes(r.id)) continue;
      const c = this.cond(r);
      v +=
        f *
        clamp(
          1 +
            0.12 * L.smooth * (c.groomed - 0.4) +
            0.028 * L.fresh * Math.min(20, c.fresh) +
            0.12 * L.bumps * c.bumps -
            c.thin * 0.7 -
            c.ice * 0.22 -
            c.slush * 0.12,
          0.1,
          1.5,
        );
      w += f;
    }
    return w ? (v / w) * (wx.sky === 'storm' && k !== 'powder' && k !== 'veteran' ? 0.8 : 1) : 0.3;
  }
  /** The price a kind of person would call fair on a day like this. */
  fair(k: Kind, day: number, wx: Wx): number {
    const e = eventOn(day).id,
      sky = {
        clear: 1.1,
        cloud: 1,
        snow: 1,
        storm: k === 'powder' ? 1.35 : 0.72,
        wind: 0.86,
        cold: 0.92,
        fog: 0.8,
        thaw: 0.78,
      }[wx.sky],
      ev = e === 'crush' ? 1.28 : e === 'open' ? 0.9 : e === 'parade' || e === 'race' ? 1.12 : e === 'slush' ? 0.9 : 1;
    return (
      (3 + 3.5 * this.offer(k) + 1.25 * this.comforts(k)) *
      KIND[k].purse *
      sky *
      ev *
      (weekend(day) ? 1.1 : 1) *
      (0.45 + 0.55 * this.report(k, wx)) *
      this.mods.fare
    );
  }
  /** One number for the price dial: what most of the likely crowd would call fair. */
  fairAll(day: number, wx: Wx): number {
    let v = 0,
      w = 0;
    const m = this.crowdMix();
    KINDS.forEach((k, i) => {
      if (m[i] > 0) {
        v += this.fair(k, day, wx) * m[i];
        w += m[i];
      }
    });
    return Math.max(3, w ? v / w : 6);
  }
  /** Who the hill appeals to right now, as shares. */
  crowdMix(): number[] {
    const base = {
      learner: 1.25,
      family: 1.15,
      cruiser: 0.8,
      racer: 0.5,
      powder: 0.45,
      park: 0.5,
      veteran: 0.4,
      sightseer: 0.55,
    };
    return KINDS.map((k) => {
      const o = this.offer(k);
      return base[k] * (o < 0.25 ? 0 : clamp(o / 1.6, 0.15, 1.6));
    });
  }

  /** Markers, ropes and people to look after a run, each day it exists. */
  upkeep(): number {
    let n = 0;
    for (const r of this.s.runs)
      if (r.open)
        n +=
          2 +
          this.net.geo.get(r.id)!.len * 0.012 * PART_COST[this.partOf(r)] ** 0.85 * (r.half / 23) * (r.lamps ? 1.3 : 1);
    return Math.round(n * this.mods.wages);
  }
  /** About how many people the lifts can carry in a day without long queues. */
  room(): number {
    let n = 0;
    for (const l of this.s.lifts) {
      if (!l.open || !this.net.usable(l)) continue;
      const L = LIFTS[l.kind],
        len = this.net.lift.get(l.id)!.len,
        lap = len / (L.speed * this.mods.speed) + (len * 1.15) / 84 + 5;
      n += ((52 * L.seats * this.mods.queue) / L.gap) * Math.min(1, lap / 46);
    }
    return n;
  }

  // ---- The night ----

  gunRoom(): number {
    const l = this.level('pump');
    return l ? [0, 620, 1500, 3600][l] : 0;
  }
  groomRoom(): number {
    const l = this.level('garage');
    return [1, 3, 6, 11][l] + this.mods.groom;
  }
  /** Cold enough for the guns? They want at least two below, or a little less with the best pump. */
  gunCold(temp: number): number {
    const warmest = this.level('pump') >= 3 ? 0 : -2;
    return temp > warmest ? 0 : clamp((warmest - temp + 2) / 9, 0.22, 1);
  }
  nightCost(ids: number[]): number {
    let c = 0;
    for (const id of ids) {
      const r = this.run(id);
      if (r) c += this.net.geo.get(id)!.len * (r.half / 23) * 0.085 * Math.pow(PART_COST[this.partOf(r)], 0.75);
    }
    return money(c * this.mods.guns);
  }
  groomCost(ids: number[]): number {
    let c = 0;
    for (const id of ids) {
      const r = this.run(id);
      if (r) c += 4 + this.net.geo.get(id)!.len * 0.012 * PART_COST[this.partOf(r)];
    }
    return this.level('garage') ? money(c) : 0;
  }
  /** Colder the higher you go. */
  tempAt(y: number, temp: number): number {
    return temp - (this.t.at(W / 2, y) / 100) * 0.55;
  }
  /** What happens between closing time and the first lift: snowfall, guns, the groomers, frost. Returns what it cost and what came of it. */
  night(): { cost: number; made: number; groomed: number; warm: boolean; fell: number } {
    const s = this.s,
      wx = this.today,
      prev = this.wx[Math.max(0, s.day - 2)],
      frost = Math.min(wx.temp, prev.temp) - 4,
      soft = this.opt('pump') === 'dry',
      G = this.opt('garage'),
      out = { cost: 0, made: 0, groomed: 0, warm: false, fell: wx.snow };
    let room = this.gunRoom();
    const guns: number[] = [];
    for (const id of s.snow) {
      const r = this.run(id);
      if (r?.guns && room >= this.net.geo.get(id)!.len * 0.75) {
        room -= this.net.geo.get(id)!.len;
        guns.push(id);
      }
    }
    const cold = this.gunCold(frost + 2);
    if (guns.length && !cold) out.warm = true;
    else if (guns.length) {
      out.cost += this.nightCost(guns);
      s.totals.guns += guns.length;
    }
    const groom = s.groom.slice(0, this.groomRoom()).filter((id) => this.run(id));
    out.cost += this.groomCost(groom);
    out.groomed = groom.length;
    const rest = this.weekMod('rest');
    for (const r of s.runs) {
      const g = this.net.geo.get(r.id)!,
        n = r.snow,
        k = n.d.length,
        on = guns.includes(r.id) && cold > 0,
        gr = groom.includes(r.id),
        winch = this.level('garage') >= 3 || g.hard < 3.05;
      for (let i = 0; i < k; i++) {
        const q = r.pts[Math.min(r.pts.length - 1, Math.round(((i + 0.5) / k) * (r.pts.length - 1)))],
          high = this.t.at(...q) / this.t.high,
          T = this.tempAt(q[1], frost),
          fall = wx.snow * (0.75 + 0.5 * high);
        if (T < 0) {
          n.i[i] = clamp(n.i[i] + n.s[i] * 0.85 * (r.half > 20 ? 1 : 0.9));
          n.s[i] = 0;
        } else n.s[i] = clamp(n.s[i] + 0.1);
        if (fall > 0) {
          n.d[i] += fall * 0.62;
          n.f[i] = Math.min(45, n.f[i] * 0.7 + fall);
          n.i[i] *= Math.exp(-fall / 9);
          n.b[i] *= Math.exp(-fall / 22);
          n.g[i] *= Math.exp(-fall / 4);
        } else n.f[i] *= 0.72;
        if (on) {
          n.d[i] += (soft ? 11 : 17) * cold;
          n.i[i] = clamp(n.i[i] * 0.4 + (soft ? 0 : 0.16));
          n.b[i] = clamp(n.b[i] + 0.1);
          out.made += 1;
        }
        if (gr && winch) {
          n.d[i] += n.f[i] * 0.12;
          n.f[i] *= 0.12;
          n.b[i] = 0;
          n.i[i] = clamp(n.i[i] * 0.35 + (G === 'firm' ? 0.12 : 0));
          n.g[i] = 1;
        } else n.g[i] *= 0.45;
        n.d[i] = Math.max(0, n.d[i] - 0.6 - Math.max(0, T) * 0.9 + rest * 1.2);
      }
    }
    s.cover = clamp(s.cover * 0.985 + wx.snow * 0.62 - Math.max(0, wx.temp) * 1.6, 0, 160);
    if (wx.sky === 'storm') s.totals.storms++;
    this.version++;
    return out;
  }
  weekMod(k: 'rest'): number {
    return this.s.week === 'rest' && k === 'rest' ? 0.5 : 0;
  }
  /** A slope loaded with new snow stays shut until patrol says so. Never any danger: only a closed run and a decision. */
  loaded(r: Run): boolean {
    const g = this.net.geo.get(r.id)!;
    return g.hard > 2.3 && this.cond(r).fresh > 17 && this.partOf(r) >= 2;
  }
  /** Bare runs shut themselves. */
  bare(r: Run): boolean {
    return this.cond(r).thin > 0.6;
  }
  stopped(l: Lift, wind: number): boolean {
    return wind > LIFTS[l.kind].wind + (this.s.orders.wind === 'brave' ? 1.2 : 0);
  }
  seedFor(k: number): number {
    return mix(this.s.seed, this.s.season, this.s.day, k);
  }
  rng(k: number): Rng {
    return new Rng(this.seedFor(k));
  }
  gloom(): number {
    return SKY[this.today.sky].gloom;
  }
}
