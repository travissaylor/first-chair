import {
  BUILDS,
  BUILD_KINDS,
  LIFTS,
  LIFT_KINDS,
  WEEK,
  eventOn,
  type BuildKind,
  type LiftKind,
} from '../../src/sim/catalog.ts';
import type { Why } from '../../src/sim/day.ts';
import { DO } from '../../src/sim/day.ts';
import { Game } from '../../src/sim/game.ts';
import { wayDown } from '../../src/sim/pathfind.ts';
import { CREW, ROLES } from '../../src/sim/people.ts';
import { Rng, mix } from '../../src/sim/rng.ts';
import type { Guess, Report } from '../../src/sim/state.ts';
import type { Pt } from '../../src/sim/terrain.ts';

export type Style = 'careless' | 'sensible' | 'expert' | 'repeater';
export interface Mark {
  min: number;
  day: number;
  text: string;
}
/** Seconds a person needs, on average, to watch, read and decide. */
const TIME = { day: 1 / 20 / 1.25, night: 22, run: 22, lift: 16, build: 11, small: 5 };

/** A computer player. It sees what a person sees and presses what a person could press. */
export class Player {
  secs = 0;
  marks: Mark[] = [];
  rows: {
    day: number;
    min: number;
    level: number;
    parts: number;
    cash: number;
    net: number;
    guests: number;
    joy: number;
    worth: number;
  }[] = [];
  private r: Rng;
  private plan: { price: number; groom: number[] } | null = null;
  private tried = new Map<string, number>();
  spent = 0;
  seen = new Set<string>();
  picks: number;
  keep: number;
  help: number;
  bias: Record<string, number> = {};
  constructor(
    readonly g: Game,
    readonly style: Style,
    seed: number,
  ) {
    this.r = new Rng(mix(seed, style.length, 5));
    const ex = style === 'expert';
    this.picks = ex ? 5 : 3;
    this.keep = ex ? 0.2 : 0.35;
    this.help = style === 'careless' ? 0.3 : style === 'repeater' ? 0.4 : ex ? 1 : 0.8;
    if (ex) this.bias = { lift: 0.5, school: 0.5 };
  }
  get h() {
    return this.g.hill;
  }
  get s() {
    return this.g.hill.s;
  }
  note(text: string): void {
    this.marks.push({ min: this.secs / 60, day: this.g.save.days, text });
  }
  private news(): void {
    for (const n of this.g.news.splice(0)) {
      if (n.kind === 'task') continue;
      // Every chapter of a regular's story is a new one, though the name on it is the same.
      const k = `${n.kind}:${n.kind === 'beat' ? n.text : (n.id ?? n.title)}`;
      if (!this.seen.has(k)) {
        this.seen.add(k);
        this.note(`${n.kind}: ${n.title}`);
      }
    }
  }

  // ---- Finding places ----

  /** Draws a run at about a wanted grade from the top of some lift, or from another run. */
  run(want: number, width = 1): boolean {
    const h = this.h,
      tops: Pt[] = h.s.lifts.filter((l) => l.open).map((l) => l.b),
      froms = tops
        .map((p) => ({ p, n: h.net.hubs.find((q) => q.top.some((l) => l.b === p))?.starts.length ?? 0, y: p[1] }))
        .sort((a, b) => a.n - b.n || a.y - b.y),
      top = this.style === 'careless' ? [this.r.pick(froms)] : froms.slice(0, 4);
    if (this.style !== 'careless')
      for (const f of h.s.runs.slice(-4)) top.push({ p: f.pts[Math.floor(f.pts.length * 0.3)], n: 3, y: 0 });
    for (const f of top) {
      if (!f) continue;
      const low = h.s.lifts.filter((l) => l.a[1] < h.net.baseY && l.a[1] > f.p[1] + 150).map((l) => l.a),
        p = wayDown(h, f.p, want, low, this.style === 'careless' ? 0.2 : 1.3);
      if (!p) continue;
      const q = h.quoteRun(p, width);
      if (!q.ok) {
        if (q.why === 'Not enough money yet') return false;
        continue;
      }
      h.addRun(p, width);
      this.secs += TIME.run;
      this.spent += q.cost;
      return true;
    }
    return false;
  }
  /** Builds the best lift that can be paid for, where it reaches the most. It can be told to end in a part of the hill or above. */
  lift(kinds?: LiftKind[], keep = 0, part = 0): boolean {
    const h = this.h,
      s = h.s,
      H = s.history.slice(-6),
      usual = H.reduce((a, b) => a + b.n, 0) / Math.max(1, H.length),
      list = (kinds ?? LIFT_KINDS)
        .filter(
          (k) => this.g.has(k) && (kinds || this.style === 'careless' || LIFTS[k].cost > Math.min(9000, usual * 0.6)),
        )
        .sort((a, b) => LIFTS[b].cost - LIFTS[a].cost);
    const topY = h.t.edge[s.parts] ?? 0;
    for (const k of list) {
      const i = LIFTS[k];
      if (i.cost + i.per * i.min > s.cash - keep) continue;
      const found: { a: Pt; b: Pt; v: number }[] = [];
      const bases: Pt[] = [];
      for (let x = 170; x <= 1050; x += 80) bases.push([x, h.net.baseY + 26]);
      for (const q of h.net.hubs)
        if (q.id)
          for (const [dx, dy] of [
            [70, 30],
            [-70, 30],
            [0, 70],
            [90, -10],
            [-90, -10],
          ])
            bases.push([q.x + dx, q.y + dy]);
      for (const r of s.runs) {
        const m = r.pts[Math.floor(r.pts.length / 2)];
        bases.push([m[0] + 50, m[1]], [m[0] - 50, m[1]]);
      }
      for (let n = 0; n < 220; n++) {
        const a = this.r.pick(bases),
          dy = this.r.range(i.min, i.max),
          b: Pt = [a[0] + this.r.range(-0.35, 0.35) * dy, Math.max(topY + 26, a[1] - dy)];
        if (part && h.t.part(...b) < part) continue;
        const q = h.quoteLift(k, a, b);
        if (!q.ok || q.cost > s.cash - keep) continue;
        const apart = Math.min(400, ...s.lifts.map((l) => Math.hypot(l.b[0] - b[0], l.b[1] - b[1]))),
          reach = h.t.part(...b),
          v =
            q.len / 300 +
            apart / 260 +
            reach * 0.8 +
            (a[1] > h.net.baseY ? 0.9 : 0) -
            (q.cost / Math.max(200, s.cash)) * 0.5;
        found.push({ a, b, v });
      }
      found.sort((a, b) => b.v - a.v);
      // Nobody with care puts a lift where there is no way down from the top.
      const best =
        this.style === 'careless' || this.style === 'repeater'
          ? found[0]
          : found.slice(0, 5).find((c) => [1.6, 2.4].some((w) => wayDown(h, c.b, w)));
      if (best) {
        h.addLift(k, best.a, best.b);
        this.secs += TIME.lift;
        const want = [0.7, 1.4, 2.2, 2.8, 3.2][h.t.part(...best.b)];
        if (!this.run(want) && !this.run(want + 0.5)) this.run(want - 0.6);
        return true;
      }
    }
    return false;
  }
  build(kind: BuildKind, keep = 0, high?: boolean): boolean {
    const h = this.h,
      i = BUILDS[kind];
    if (!this.g.has(kind) || h.buildCost(kind) > this.s.cash - keep) return false;
    const spots: Pt[] = [],
      up = i.where === 'hill' || (i.where === 'any' && (high ?? this.r.chance(0.5)));
    if (up) {
      for (const q of h.net.hubs)
        if (q.id)
          for (let a = 0; a < 10; a++) spots.push([q.x + Math.cos(a * 0.628) * 78, q.y + Math.sin(a * 0.628) * 62]);
      for (const r of h.s.runs)
        for (let k = 4; k < r.pts.length - 4; k += 5)
          for (const d of [-1, 1]) spots.push([r.pts[k][0] + d * (r.half + i.size * 0.42), r.pts[k][1]]);
    }
    if (!up || i.where === 'any')
      for (let x = 120; x <= 1080; x += 40) for (const y of [70, 120, 165, 30]) spots.push([x, h.t.len - y]);
    for (const p of spots) {
      const q = h.quoteBuild(kind, ...p);
      if (q.ok) {
        h.addBuild(kind, ...p);
        this.secs += TIME.build;
        return true;
      }
    }
    return false;
  }
  up(keep = 0, only?: BuildKind[]): boolean {
    const g = this.g;
    if (!g.has('up2')) return false;
    const b = this.s.builds
      .filter((x) => (!only || only.includes(x.kind)) && x.level < (g.has('up3') ? 3 : 2))
      .map((x) => ({ x, c: this.h.buildCost(x.kind, x.level + 1) }))
      .sort((a, b) => a.c - b.c)[0];
    if (!b || b.c > this.s.cash - keep) return false;
    this.h.upgrade(b.x.id);
    this.secs += TIME.small;
    return true;
  }
  /** Trades an old lift for a better one where that adds the most seats for the money. */
  swap(keep = 0): boolean {
    const g = this.g,
      rate = (k: LiftKind) => (LIFTS[k].seats / LIFTS[k].gap) * Math.sqrt(LIFTS[k].speed);
    let best: { id: number; kind: LiftKind; v: number } | null = null;
    for (const l of this.s.lifts)
      for (const o of g.swaps(l.id)) {
        if (o.why || o.cost > this.s.cash - keep) continue;
        const ways = this.h.net.hubs.find((q) => q.top.some((t) => t.id === l.id))?.starts.length ?? 0,
          v = ((rate(o.kind) - rate(l.kind)) * (1 + Math.min(4, ways))) / Math.sqrt(o.cost + 200);
        if (v > 0 && (!best || v > best.v)) best = { id: l.id, kind: o.kind, v };
      }
    if (!best || !g.swapLift(best.id, best.kind)) return false;
    this.secs += TIME.small * 2;
    return true;
  }
  private once(k: string, gap = 3): boolean {
    const d = this.tried.get(k) ?? -99;
    if (this.g.save.days - d < gap) return false;
    this.tried.set(k, this.g.save.days);
    return true;
  }

  // ---- The evening ----

  spend(): void {
    const g = this.g,
      s = this.s,
      h = this.h;
    if (!s.lifts.length) {
      this.lift(undefined, s.cash * 0.35);
    }
    if (!s.runs.length) {
      this.run(this.style === 'careless' ? 1.2 : 0.6);
    }
    const o = g.canOpen();
    if (o?.ok) {
      g.openPart();
      this.note(`opened ${o.name}`);
      this.secs += 20;
    }
    this.crew();
    if (this.style === 'careless') {
      for (let i = 0; i < 2; i++) {
        const x = this.r.next();
        if (x < 0.4) this.run(this.r.range(0.4, 2.6), this.r.int(2));
        else if (x < 0.55) this.lift([this.r.pick(LIFT_KINDS)]);
        else if (x < 0.9) this.build(this.r.pick(BUILD_KINDS));
        else this.up();
      }
      return;
    }
    if (this.style === 'repeater') {
      const n = s.runs.length + s.lifts.length + s.builds.length;
      for (let i = 0; i < 2; i++) {
        const k = (n + i) % 4;
        if (k === 0 || k === 2) this.run(0.9);
        else if (k === 1) this.build('cocoa') || this.build('waffle');
        else this.lift(['rope', 'tbar', 'double']);
      }
      return;
    }
    // Keep enough back for the way up once it is earned, but never stop improving.
    const part = g.canOpen(),
      ready = !!part && g.partDone(),
      floor = ready
        ? Math.max(Math.min(120, s.cash * 0.12), s.cash - Math.max(80, (s.last?.net ?? 0) * this.keep))
        : Math.min(120, s.cash * 0.12),
      r = s.last;
    const need = new Map<Why, number>();
    if (r) for (const [w, n] of r.bad) need.set(w as Why, n / Math.max(1, r.guests));
    const N = (w: Why) => need.get(w) ?? 0,
      has = (k: BuildKind) => !!h.has(k),
      can = (k: string) => g.has(k);
    const want: [number, string, () => boolean][] = [],
      add = (w0: number, id: string, f: () => boolean) => {
        const w = w0 * (this.bias[id] ?? 1);
        if (w > 0) want.push([w, id, f]);
      };
    const cap = h.room(),
      load = r ? (r.guests + r.turned) / Math.max(1, cap) : 0;
    add((r?.queue ?? 0) > 7 || load > 0.9 ? 3 + load : s.lifts.length < s.parts * 1.6 ? 0.9 : 0, 'lift', () =>
      this.lift(undefined, floor),
    );
    const ex = this.style === 'expert',
      wait = r?.queue ?? 0;
    if (wait > (ex ? 5 : 9)) add((ex ? 3.4 : 2.4) + wait / 10, 'swap', () => this.swap(floor));
    const top = Math.max(0, ...s.lifts.map((l) => h.t.part(...l.b))),
      // Past this many, one more line down only makes the hill harder to look after.
      plenty = s.runs.length > s.parts * (ex ? 4 : 8) + 4;
    if (top < s.parts - 1) add(4, 'reach', () => this.lift(undefined, floor * 0.6, ex ? 0 : s.parts - 1));
    const long = g.partDone() ? undefined : g.part.ask.find((a) => /metres long/.test(a.text)),
      short = long?.have(g);
    if (short && short[0] < short[1])
      add(2.8, 'long', () => {
        for (const l of s.lifts
          .slice()
          .sort((a, b) => a.b[1] - b.b[1])
          .slice(0, 3))
          for (const w of [0.9, 1.4, 0.6]) {
            const p = wayDown(h, l.b, w);
            if (p && h.quoteRun(p, 1).len >= short[1] && h.addRun(p, 1)) {
              this.secs += TIME.run;
              return true;
            }
          }
        return false;
      });
    const upper = g.partDone() ? undefined : g.part.ask.find((a) => /runs (from|that)/.test(a.text)),
      few = upper?.have(g);
    if (few && few[0] < few[1])
      add(3.2, 'upper', () => {
        const high = s.lifts.filter((l) => h.t.part(...l.b) >= s.parts - 1).map((l) => l.b);
        for (const b of high.sort(() => this.r.next() - 0.5))
          for (const w of [1.4, 2.2, 0.9, 2.9]) {
            const p = wayDown(h, b, w);
            if (p && h.addRun(p, 1)) {
              this.secs += TIME.run;
              return true;
            }
          }
        return false;
      });
    // The last thing the mountain asks for: one unbroken way from the very top to the village.
    if (s.parts === h.t.shape.parts.length && !g.topToBottom() && !g.partDone())
      add(5, 'join', () => {
        const high = s.lifts.map((l) => l.b).filter((b) => h.t.part(...b) >= s.parts - 1);
        for (const b of high)
          for (const w of [1.6, 2.2, 1.2]) {
            const p = wayDown(h, b, w);
            if (p && h.addRun(p, 1)) {
              this.secs += TIME.run * 2;
              return true;
            }
          }
        // No line works from up there, so try another lift to the top.
        return this.lift(undefined, floor, s.parts - 1);
      });
    const mixN = [0.7, 1.5, 2.4, 3.2],
      cnt = mixN.map((_, i) => s.runs.filter((x) => h.net.geo.get(x.id)!.label === i).length),
      least = [0, 1, 2, 3]
        .filter((i) => i <= s.parts)
        .sort((a, b) => cnt[a] * [1, 1, 1.3, 2.4][a] - cnt[b] * [1, 1, 1.3, 2.4][b])[0];
    add(
      plenty ? 0 : s.runs.length < 3 ? 6 : 1.1 + N('same') * 3 + N('crowd') * 3 - s.runs.length / (s.parts * 7),
      'run',
      () => this.run(mixN[least], can('wide') && least < 2 && s.cash > 600 ? 2 : 1),
    );
    if (!plenty) add(N('hard') * 4, 'easy', () => this.run(0.6));
    if (!plenty) add(N('dull') * 4, 'steep', () => this.run(2.2 + s.parts * 0.2) || this.run(1.6));
    add(N('stuck') * 5, 'easy2', () => this.run(0.7));
    const food = s.builds.reduce(
        (a, b) => a + (['cocoa', 'waffle', 'lodge'].includes(b.kind) ? (BUILDS[b.kind].serve ?? 0) * b.level : 0),
        0,
      ),
      crowd = r?.guests ?? 10;
    add(
      N('hungry') * 5 + N('full') * 4 + (food < crowd / 8 ? 1.7 : 0),
      'food',
      () =>
        this.build('lodge', floor) ||
        (h.s.builds.filter((b) => b.kind === 'waffle').length < 7 && this.build('waffle', floor, true)) ||
        (h.s.builds.filter((b) => b.kind === 'cocoa').length < 5 && this.build('cocoa', floor)) ||
        this.up(floor, ['lodge', 'waffle']),
    );
    add(
      N('cold') * 5,
      'warm',
      () =>
        (h.s.builds.filter((b) => b.kind === 'fire').length < (ex ? 9 : 5) && this.build('fire', floor, true)) ||
        this.build('waffle', floor, true),
    );
    if (N('kit') > 0 || !has('rental')) add(3, 'rental', () => this.build('rental', floor));
    if (!has('garage')) add(2.4 + N('ice') * 3 + N('rough') * 3, 'garage', () => this.build('garage', floor));
    if (!has('school')) add(2.4, 'school', () => this.build('school', floor));
    if (!has('pump')) add(1.8 + N('thin') * 4, 'pump', () => this.build('pump', floor));
    if (!has('patrol')) add(1.5, 'patrol', () => this.build('patrol', floor));
    const guns = s.runs.filter((x) => !x.guns).sort((a, b) => h.cond(a).depth - h.cond(b).depth)[0];
    if (has('pump') && guns) {
      const nGun = s.runs.length - s.runs.filter((x) => !x.guns).length;
      add(
        nGun < 3 ? 2.6 : N('thin') * 4 + (h.cond(guns).depth < 14 ? 1.4 : 0),
        'guns',
        () => h.gunCost(guns) < s.cash - floor && h.fit(guns.id, 'guns'),
      );
    }
    const dark = s.runs
      .filter((x) => !x.lamps && h.net.geo.get(x.id)!.hard < 2)
      .sort((a, b) => a.pts[0][1] - b.pts[0][1])[0];
    if (has('lamps') && dark && s.runs.filter((x) => x.lamps).length < 4)
      add(2.3, 'lamps', () => h.lampCost(dark) < s.cash - floor && h.fit(dark.id, 'lamps'));
    if (has('park') && !s.runs.some((x) => x.park) && s.runs.length > 4) {
      const p = s.runs.find((x) => {
        const l = h.net.geo.get(x.id)!.hard;
        return l > 1 && l < 2.4;
      });
      if (p) h.setPark(p.id);
    }
    for (const k of BUILD_KINDS) if (can(k) && !has(k)) add(1.6, `one-${k}`, () => this.build(k, floor));
    add(0.95 + (s.builds.filter((b) => b.level < 2).length > 6 ? 0.6 : 0), 'up', () => this.up(floor));
    for (const q of g.asks())
      if (/^Build|^A |^An |^Run/.test(q.text) && q.have < q.want) {
        const k = BUILD_KINDS.find((x) => q.text.toLowerCase().includes(BUILDS[x].name.toLowerCase())),
          l = LIFT_KINDS.find((x) => q.text.toLowerCase().includes(LIFTS[x].name.toLowerCase()));
        if (k && !has(k)) add(1.7, `ask-${k}`, () => this.build(k, floor));
        if (l && !s.lifts.some((x) => x.kind === l)) add(1.5, `ask-${l}`, () => this.lift([l], floor));
      }
    want.sort((a, b) => b[0] - a[0]);
    let done = 0;
    for (const [, id, f] of want) {
      if (done >= this.picks) break;
      if (s.cash < 60) break;
      if (this.once(id, id === 'run' ? 1 : 2) && f()) done++;
    }
  }
  private crew(): void {
    const g = this.g;
    if (this.style === 'repeater' && g.save.crew.length > 2) return;
    for (const c of CREW)
      if (
        !g.save.crew.some((x) => CREW.find((q) => q.id === x)!.role === c.role) &&
        Math.max(this.s.level, g.save.flags.known ?? 1) >= ROLES[c.role].at &&
        (this.s.last?.net ?? 0) > c.wage * 6 &&
        (this.style !== 'careless' || this.r.chance(0.2))
      ) {
        g.hire(c.id);
        this.secs += 12;
      }
  }
  tonight(): void {
    const g = this.g,
      h = this.h,
      s = this.s,
      guess = h.guess(1) ?? ({ sky: 'cloud', temp: -4, wind: 2, snow: 0, sure: 0.5 } as Guess);
    s.flags.guess = guess.snow;
    const fair = h.fairAll(s.day, guess);
    if (this.style === 'careless') {
      if (this.r.chance(0.3)) s.price = Math.max(1, Math.round(this.r.range(5, 14) * (1 + s.parts * 0.6)));
      if (g.weekDue()) g.setWeek(this.r.pick(g.weekChoices()).id);
      this.secs += TIME.night * 0.6;
      return;
    }
    if (this.style === 'repeater') {
      if (!this.plan || s.runs.length < 3)
        this.plan = { price: Math.round(fair), groom: s.runs.slice(0, 1).map((r) => r.id) };
      if (s.day % 7 === 1) this.plan.price = Math.max(this.plan.price, Math.round(fair * 0.8));
      s.price = this.plan.price;
      s.groom = this.plan.groom.filter((id) => h.run(id));
      s.snow = s.runs.filter((r) => r.guns).map((r) => r.id);
      if (g.weekDue()) g.setWeek('family');
      this.secs += TIME.night * 0.6;
      return;
    }
    const ex = this.style === 'expert';
    // When renown is all that is left to earn, an expert prices for happy people and not for money.
    const fame = ex && s.parts > 4 && g.part.ask.every((a) => /renown/.test(a.text) || a.have(g)[0] >= a.have(g)[1]);
    s.price = Math.max(1, Math.round(fair * (fame ? 0.75 : ex ? 0.9 : 0.95)));
    if (!g.hasCrew('groom')) {
      s.groom = g.pickGroom().filter((id) => !(guess.snow > 8 && h.net.geo.get(id)!.hard > 1.6));
    }
    if (!g.hasCrew('snow')) {
      const o = s.orders.snow;
      s.orders.snow = eventOn(s.day).id === 'open' || eventOn(s.day).id === 'slush' ? 'deep' : 'thin';
      s.snow = g.pickSnow(guess.temp, guess.snow, guess.sure);
      s.orders.snow = o;
    } else s.orders.snow = s.day < 6 || s.day > 17 ? 'deep' : 'thin';
    if (g.weekDue()) {
      const past = s.weekPast.slice(-2),
        storm = [1, 2, 3].some((a) => (h.guess(a)?.snow ?? 0) > 9),
        mix = h.crowdMix(),
        list = g.weekChoices().filter((w) => !past.includes(w.id)),
        val = (w: (typeof list)[number]) => {
          let v = 0;
          const K = ['learner', 'family', 'cruiser', 'racer', 'powder', 'park', 'veteran', 'sightseer'];
          K.forEach((k, i) => {
            v += mix[i] * ((WEEK[w.id].draw as Record<string, number>)[k] ?? 1);
          });
          if (w.id === 'powder') v *= storm ? 1.2 : 0.6;
          if (w.id === 'local') v *= s.season === 1 && s.day < 16 ? 1.15 : 0.75;
          if (w.id === 'rest') v *= 0.6;
          if (w.id === 'guns') v *= s.day < 3 ? 1.3 : 0.6;
          return v;
        };
      list.sort((a, b) => val(b) - val(a));
      g.setWeek((list[0] ?? g.weekChoices()[0]).id);
    }
    const opt = (k: BuildKind, id: string) => {
      for (const b of s.builds)
        if (b.kind === k)
          b.opt = Math.max(
            0,
            BUILDS[k].opts.findIndex((o) => o.id === id),
          );
    };
    opt('wax', guess.temp <= -6 ? 'cold' : guess.temp >= -2 ? 'warm' : 'any');
    opt('cocoa', this.r.chance(0.5) ? 'rich' : 'good');
    if (ex) {
      opt('garage', eventOn(s.day).id === 'race' ? 'firm' : 'silk');
      opt('rental', 'fancy');
      opt('cocoa', 'rich');
      opt('pump', s.day < 8 ? 'wet' : 'dry');
      const wk = s.week;
      opt(
        'waffle',
        wk === 'powder' || wk === 'local'
          ? 'cheese'
          : guess.temp < -7 || wk === 'family'
            ? 'berry'
            : (s.flags.wberry ?? 0) > 3
              ? 'sugar'
              : 'berry',
      );
      opt('lodge', h.crowdMix()[2] + h.crowdMix()[7] > 1.5 ? 'stew' : 'stew');
      opt('mast', 'near');
    }
    const e = eventOn(s.day).id,
      long = s.runs.filter((r) => !h.bare(r)).map((r) => ({ r, g: h.net.geo.get(r.id)! }));
    if (e === 'race') {
      const c =
        long
          .filter((x) => x.g.hard > 1.4 && x.g.hard < 3.3)
          .sort((a, b) => b.g.hard * 100 + b.g.len / 8 - a.g.hard * 100 - a.g.len / 8)[0] ?? long[0];
      if (c) {
        s.course = c.r.id;
        if (!s.groom.includes(c.r.id)) s.groom.unshift(c.r.id);
      }
    }
    if (e === 'parade') {
      const c = long.sort((a, b) => b.g.len - a.g.len)[0];
      if (c) {
        s.torch = c.r.id;
        if (!s.groom.includes(c.r.id)) s.groom.unshift(c.r.id);
      }
    }
    this.secs += TIME.night;
  }

  // ---- One day ----

  play(): Report | null {
    const g = this.g;
    if (this.s.summer) {
      const p = g.projects();
      if (this.style !== 'repeater' && p[0]) g.doProject(p[0].id);
      this.spend();
      this.spend();
      g.startSeason();
      this.secs += 40;
      this.news();
    }
    if (g.save.range.choose.length)
      g.learn(this.style === 'careless' ? g.save.range.choose[0] : g.save.range.choose[0]);
    if (
      g.save.range.open &&
      g.save.range.offers.length &&
      (!g.peak ? this.s.done.includes('part5') : this.s.stars > 0)
    ) {
      const o = g.save.range.offers[0];
      g.found(0);
      this.secs += 40;
      this.note(`founded ${o.name} (${o.twists})`);
    }
    if (g.save.letter) {
      this.note(`letter ${g.save.letter}`);
      this.secs += 14;
      g.answer(this.r.chance(0.5));
    }
    this.spend();
    this.news();
    if (g.ready()) {
      this.s.cash += 0;
      if (!this.run(0.8) && !this.run(1.4)) {
        this.s.day++;
        return null;
      }
    }
    if (g.partDone() && !g.canOpen()?.ok && this.s.cash < 200) void 0;
    if (g.save.phase === 'evening') this.tonight();
    if (!g.openDay()) return null;
    const d = g.day!,
      helper = this.help;
    let n = 0;
    while (!d.over) {
      d.step();
      if (d.t % 90 === 0 && n < 6 && this.r.chance(helper)) {
        const k = d.sk.find((x) => x.st === DO.down);
        if (k) {
          g.act('help', k.id);
          n++;
        } else if (n < 2 && g.save.sum.tapped < 40) {
          const w = d.sk.find((x) => x.st === DO.queue);
          if (w) {
            g.act('wave', w.id);
            n++;
          }
        }
      }
    }
    this.secs += d.t * TIME.day;
    const r = g.closeDay();
    this.secs += 10;
    g.save.secs = this.secs;
    for (const o of r.opened) {
      const k = `gift:${o}`;
      if (!this.seen.has(k) && !o.startsWith('fame')) {
        this.seen.add(k);
        this.note(`gift ${o}`);
      }
    }
    const e = eventOn(r.day).id;
    if (!this.seen.has(e)) {
      this.seen.add(e);
      this.note(`event ${e}`);
    }
    this.news();
    this.rows.push({
      day: g.save.days,
      min: this.secs / 60,
      level: this.s.level,
      parts: this.s.parts,
      cash: this.s.cash,
      net: r.net,
      guests: r.guests,
      joy: r.joy,
      worth: this.worth(),
    });
    return r;
  }
  /** What the hill is worth: money, everything standing on it, and the land that has been opened. */
  worth(): number {
    const s = this.s,
      land = Array.from({ length: s.parts - 1 }, (_, i) => this.g.partAt(i + 1).cost);
    return (
      s.cash - s.debt + [...land, ...[...s.runs, ...s.lifts, ...s.builds].map((x) => x.paid)].reduce((a, b) => a + b, 0)
    );
  }
}
