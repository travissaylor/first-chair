import { BUILDS, KIND, KINDS, LIFTS, SKY, WEEK, eventOn, type BuildKind, type Kind } from './catalog.ts';
import type { Hill } from './hill.ts';
import { pointAt, type Build, type Fork, type Geo, type Lift, type Route, type Run } from './layout.ts';
import { Rng } from './rng.ts';
import { pull, type Person, type Report, type Wx } from './state.ts';
import { W, clamp } from './terrain.ts';

export const HZ = 20,
  DT = 1 / HZ,
  OPEN = 1300,
  EVENING = 560,
  LATEST = 640;
/** What a skier is doing. */
export const DO = { walk: 1, queue: 2, ride: 3, ski: 4, down: 5, inside: 6, gone: 7, race: 8, torch: 9 } as const;
export const WHY = {
  joyrun: ['A great run', 'That run was exactly right.'],
  fresh: ['Fresh snow', 'Nobody had touched it yet!'],
  silk: ['Smooth runs', 'Like skiing on velvet.'],
  view: ['The view', 'You can see three countries from up there.'],
  food: ['Good food', 'I am moving in with that waffle.'],
  warm: ['Warming up', 'I can feel my toes again.'],
  lesson: ['Lessons', 'I can stop now. On purpose!'],
  comfy: ['Comfy lifts', 'That lift has better seats than my car.'],
  cheap: ['Fair prices', 'I would have paid more than that.'],
  music: ['Music', 'My boots will not stop tapping.'],
  night: ['Skiing at night', 'The lamps make it look like a dream.'],
  help: ['Kind patrol', 'They had me back up in no time.'],
  park: ['The park', 'Did you SEE that?'],
  event: ['The big day', 'I will tell people about this.'],
  bumps: ['Good bumps', 'My knees are singing.'],
  wax: ['Quick skis', 'Whoever waxed these is a genius.'],
  tow: ['Tiring lifts', 'My arms are longer than they were this morning.'],
  queue: ['Long queues', 'I have been in this line since I was young.'],
  cold: ['Cold', 'I cannot feel my nose.'],
  hungry: ['Nowhere to eat', 'I would ski anywhere for a sandwich.'],
  hard: ['Runs too hard', 'That was a cliff with a name on it.'],
  dull: ['Runs too easy', 'My grandmother would yawn. She does.'],
  ice: ['Ice', 'It was like skiing on a plate.'],
  thin: ['Thin snow', 'I hit a rock. The rock won.'],
  rough: ['Rough runs', 'My teeth are still rattling.'],
  slush: ['Slush', 'I am more swimming than skiing.'],
  dear: ['The price', 'For that money I expected a horse.'],
  crowd: ['Crowded runs', 'It is like the bus, but faster.'],
  fall: ['Falling over', 'The mountain came up very fast.'],
  kit: ['No skis to borrow', 'I came all this way with no skis.'],
  stuck: ['Nothing to ski', 'There is nowhere here for me to go.'],
  full: ['Full kitchens', 'No tables. Not one.'],
  shut: ['Lifts stopped', 'They stopped the lift. I am a flag now.'],
  same: ['Same run again', 'I know every bump on this run by name.'],
  wrongwax: ['Slow skis', 'These skis are glued to the snow.'],
} as const;
export type Why = keyof typeof WHY;
export const GOOD: Why[] = [
  'joyrun',
  'fresh',
  'silk',
  'view',
  'food',
  'warm',
  'lesson',
  'comfy',
  'cheap',
  'music',
  'night',
  'help',
  'park',
  'event',
  'bumps',
  'wax',
];
const NC = KINDS.length * 9,
  cls = (k: number, sk: number): number => k * 9 + Math.min(8, Math.floor(sk * 2));

export class Skier {
  st: number = DO.walk;
  x = 0;
  y = 0;
  tx = 0;
  ty = 0;
  then = 0;
  arg = 0;
  hub = 0;
  lift = 0;
  route: Route | null = null;
  leg = 0;
  s = 0;
  v = 0;
  ph = 0;
  lane = 0;
  t = 0;
  joy = 57;
  cold = 8;
  hunger = 10;
  tired = 0;
  laps = 0;
  spent = 0;
  wait = 0;
  leave = OPEN;
  home = false;
  inside = 0;
  board = false;
  kid = false;
  grew = 0;
  hist: number[] = [];
  why = new Map<Why, number>();
  say: Why = 'joyrun';
  sayAt = 0;
  dir = 1;
  seat = 0;
  hard = 0;
  fell = 0;
  cheer = 0;
  stop: Build | null = null;
  stopS = 0;
  first = true;
  k: Kind;
  readonly turn: number;
  torch = false;
  ox = 0;
  oy = 0;
  /** Where the picture last drew them. */ vx = 0;
  vy = 0;
  seen = 0;
  qx = 0;
  qy = 0;
  face = 0;
  regular = '';
  bib = 0;
  sec = -1;
  constructor(
    readonly id: number,
    readonly p: Person,
    readonly fresh: boolean,
  ) {
    this.k = KINDS[p.k];
    const r = new Rng(p.s ^ 0x51ab);
    this.lane = r.range(-1, 1);
    this.board =
      r.chance(this.k === 'park' ? 0.7 : this.k === 'powder' ? 0.3 : this.k === 'learner' ? 0.14 : 0.08) &&
      this.k !== 'sightseer';
    this.ph = r.range(0, 6.28);
    this.turn = (this.k === 'racer' ? 34 : this.k === 'learner' ? 13 : 20) * r.range(0.85, 1.2);
  }
}
export interface Car {
  p: number;
  who: number[];
  dir: number;
}
export interface LiftRun {
  lift: Lift;
  len: number;
  from: number;
  to: number;
  queue: number[];
  downQ: number[];
  cars: Car[];
  next: number;
  held: boolean;
  rides: number;
  on: boolean;
  dist: number;
  sp: number;
  v: number;
}
export interface Input {
  t: number;
  a: string;
  v: number;
}
export interface Race {
  run: number;
  who: number[];
  next: number;
  times: { id: number; time: number; name: string }[];
  go: number;
  over: boolean;
  mark: number;
}

/** One day of skiing. The same hill, seed and inputs always give the same day, however fast it is played. */
export class Day {
  t = 0;
  readonly sk: Skier[] = [];
  readonly lifts = new Map<number, LiftRun>();
  readonly wx: Wx;
  readonly rng: Rng;
  over = false;
  readonly inputs: Input[] = [];
  readonly log: { t: number; id: string; x: number; y: number; v?: number }[] = [];
  tickets = 0;
  food = 0;
  other = 0;
  whys: Partial<Record<Why, { n: number; v: number }>> = {};
  falls = 0;
  rides = 0;
  longest = 0;
  turned = 0;
  served = 0;
  meals = 0;
  lessons = 0;
  newcomers = 0;
  grew = 0;
  wind: number;
  passes = new Map<number, number>();
  runJoy = new Map<number, number>();
  arrivals: { t: number; k: Skier }[] = [];
  ai = 0;
  load = new Map<number, number>();
  lessonsLeft = 0;
  race: Race | null = null;
  parade: { run: number; n: number; out: number; mark: number } | null = null;
  shutLoaded = new Set<number>();
  private rung = false;
  readonly evening: boolean;
  end = OPEN;
  queueWait = 0;
  queueN = 0;
  bonus = 0;
  helped = 0;
  private U = new Float32Array(0);
  private V = new Float32Array(0);
  private q = new Map<number, Float32Array>();
  private present = new Set<number>();
  private byId = new Map<number, Skier>();
  private lit = false;
  private builds = new Map<number, Build>();
  private geoOf: Map<number, Geo>;
  private worked = 1;
  constructor(
    readonly h: Hill,
    readonly parts: { regulars?: { id: string; p: Person }[] } = {},
  ) {
    const s = h.s;
    this.wx = h.today;
    this.wind = this.wx.wind;
    this.rng = h.rng(1);
    this.geoOf = h.net.geo;
    for (const b of s.builds) {
      this.builds.set(b.id, b);
      this.load.set(b.id, 0);
    }
    for (const l of s.lifts) {
      const e = h.net.lift.get(l.id)!;
      this.lifts.set(l.id, {
        lift: l,
        len: e.len,
        from: e.from,
        to: e.to,
        queue: [],
        downQ: [],
        cars: [],
        next: 0,
        held: false,
        rides: 0,
        on: l.open && h.net.usable(l),
        dist: 0,
        sp: (LIFTS[l.kind].speed * LIFTS[l.kind].gap * h.mods.speed) / h.mods.queue,
        v: 0,
      });
    }
    for (const r of s.runs) if (h.loaded(r)) this.shutLoaded.add(r.id);
    const lampOpt = h.opt('lamps');
    this.evening =
      !!h.has('lamps') &&
      lampOpt !== 'never' &&
      (lampOpt === 'every' || [5, 6, 0].includes(s.day % 7)) &&
      s.runs.some((r) => r.lamps) &&
      !h.mods.dark;
    if (h.mods.dark) this.lit = true;
    this.end = this.evening ? OPEN + EVENING : OPEN;
    this.lessonsLeft =
      (BUILDS.school.serve ?? 0) *
      s.builds.filter((b) => b.kind === 'school').reduce((a, b) => a + [0, 1, 2, 3.4][b.level], 0);
    this.invite();
    this.think();
    this.setRace();
  }
  get done(): boolean {
    return this.over;
  }
  skier(id: number): Skier | undefined {
    return this.byId.get(id);
  }

  // ---- Who comes ----

  private invite(): void {
    const { h, rng } = this,
      s = h.s,
      m = h.mods,
      day = s.day,
      wx = this.wx,
      wk = WEEK[s.week],
      lvl = s.level,
      rows: { p: Person; fresh: boolean; inn: boolean; who?: string }[] = [];
    const keen = KINDS.map((k) => {
      const o = h.offer(k),
        fair = h.fair(k, day, wx) / (wk?.price ?? 1) ** 0,
        r = (s.price * (wk?.price ?? 1)) / fair,
        price = r < 0.55 ? 1.2 : r < 1 ? 1.2 - (r - 0.55) * 0.378 : Math.max(0.02, 1.03 - (r - 1) * 1.55);
      return o < 0.2
        ? 0
        : pull(k, day, wx, s.week, s.weekPast, m) * price * clamp(0.35 + 0.65 * h.report(k, wx), 0.2, 1.25);
    });
    for (const p of s.pool)
      if (rng.next() < (0.01 + 0.145 * p.lo) * keen[p.k]) rows.push({ p, fresh: false, inn: false });
    // Strangers hear about the place from friends, from posters and from the bus.
    const mixOf = h.crowdMix(),
      tot = mixOf.reduce((a, b) => a + b, 0) || 1,
      bus = h.has('bus'),
      busOpt = h.opt('bus'),
      reach = (13 + 2.05 * Math.pow(lvl, 1.02)) * m.reach * (1 + (bus ? 0.12 + bus.level * 0.12 : 0)),
      band = h.opt('band'),
      inn = h.opt('inn');
    KINDS.forEach((k, i) => {
      let n = reach * (mixOf[i] / tot) * keen[i];
      if (busOpt === 'school' && (k === 'learner' || k === 'park')) n *= 1.5;
      if (busOpt === 'station' && (k === 'cruiser' || k === 'sightseer')) n *= 1.6;
      if (
        (band === 'brass' && (k === 'family' || k === 'veteran')) ||
        (band === 'fiddle' && (k === 'cruiser' || k === 'sightseer')) ||
        (band === 'loud' && (k === 'park' || k === 'powder'))
      )
        n *= 1.3;
      const whole = Math.floor(n + rng.next()),
        info = KIND[k];
      for (let q = 0; q < whole; q++)
        rows.push({
          p: {
            s: rng.int(2 ** 31),
            k: i,
            sk: k === 'sightseer' ? 0 : Math.round(rng.range(...info.skill) * 100) / 100,
            lo: 0.12,
            v: 0,
          },
          fresh: true,
          inn: false,
        });
    });
    if (inn) {
      const cap =
        h.s.builds.filter((b) => b.kind === 'inn').reduce((a, b) => a + [0, 14, 26, 42][b.level], 0) *
        (inn === 'bunk' ? 1.4 : inn === 'grand' ? 0.55 : 1);
      let left = Math.min(cap, rows.length * 0.3);
      for (const r of rows)
        if (left > 0 && (inn === 'bunk' ? r.p.k === 5 || r.p.k === 4 : r.p.k !== 0) && rng.chance(0.6)) {
          r.inn = true;
          left--;
        }
    }
    // When the lifts cannot carry everyone, some see the queue from the road and turn round.
    const easy = h.room(),
      cap = Math.min(
        420 * m.crowdCap,
        Math.round(rows.length > easy ? easy + (rows.length - easy) * 0.4 : rows.length),
      );
    for (let i = rows.length - 1; i > 0; i--) {
      const j = rng.int(i + 1);
      [rows[i], rows[j]] = [rows[j], rows[i]];
    }
    if (rows.length > cap) {
      this.turned = rows.length - cap;
      rows.length = cap;
    }
    for (const q of this.parts.regulars ?? []) rows.unshift({ p: q.p, who: q.id, fresh: false, inn: false });
    let id = 1;
    const boat = m.boats;
    for (const r of rows) {
      const k = new Skier(id++, r.p, r.fresh);
      k.regular = r.who ?? '';
      const early = k.k === 'racer' || k.k === 'powder' ? 0.6 : k.k === 'park' ? 1.35 : 1,
        at = r.inn
          ? rng.range(0, 50)
          : boat
            ? Math.floor(rng.next() * 3) * 230 + rng.range(10, 60)
            : clamp((10 + 240 * Math.abs(rng.bell()) + rng.range(0, 110)) * early, 4, 520);
      k.leave =
        OPEN -
        (k.k === 'learner'
          ? rng.range(80, 420)
          : k.k === 'family'
            ? rng.range(40, 360)
            : k.k === 'sightseer'
              ? rng.range(200, 560)
              : rng.range(-40, 260));
      k.x = W / 2 + rng.range(-60, 60) - 150;
      k.y = h.t.len + 104 + rng.range(-6, 10);
      if (r.inn) k.spent = -1;
      this.byId.set(k.id, k);
      this.sk.push(k);
      this.arrivals.push({ t: Math.floor(at), k });
      if (r.fresh) this.newcomers++;
      this.present.add(cls(r.p.k, r.p.sk));
      if (k.k === 'family') k.kid = rng.chance(0.55);
    }
    this.arrivals.sort((a, b) => a.t - b.t || a.k.id - b.k.id);
    // On the very first morning somebody is already waiting at the door.
    if (!s.days && !s.peak && this.arrivals.length) {
      const early = this.arrivals[0].t - 2;
      for (const a of this.arrivals.slice(0, 5)) {
        a.t = Math.max(2, a.t - early);
        a.k.x += 90;
      }
    }
    for (const a of this.arrivals) a.k.st = 0;
    const open = s.lifts.some((l) => this.lifts.get(l.id)!.on);
    if (!open) for (const a of this.arrivals) a.k.leave = 0;
  }

  // ---- What people think each way down is worth ----

  private runQ(r: Run): Float32Array {
    const c = this.h.cond(r),
      out = new Float32Array(KINDS.length),
      g = this.geoOf.get(r.id)!,
      busy = (this.passes.get(r.id) ?? 0) / Math.max(1, this.t / 100) / (r.half * g.len * 0.00042),
      view = this.h.view(r.pts[0][0], r.pts[0][1]),
      fin = this.h.opt('garage');
    KINDS.forEach((k, i) => {
      const L = KIND[k].likes;
      let v =
        L.smooth * (c.groomed * 2.4 - 0.7) +
        L.fresh * Math.min(3.4, c.fresh * 0.15) +
        L.bumps * c.bumps * 2.6 -
        c.ice * 3.4 * (k === 'racer' ? 0.35 : 1) -
        c.slush * 1.8 -
        c.thin * 7.5 +
        L.view * view * (this.wx.sky === 'fog' || this.wx.sky === 'storm' ? 0 : 2.2) -
        L.crowd * clamp(busy - 0.55, 0, 2) * 2.2;
      if (c.groomed > 0.4)
        v +=
          fin === 'silk' && (k === 'family' || k === 'cruiser')
            ? 0.7
            : fin === 'firm'
              ? k === 'racer'
                ? 1.2
                : k === 'learner'
                  ? -0.6
                  : 0
              : fin === 'roll' && (k === 'park' || k === 'family')
                ? 0.8
                : 0;
      if (r.park)
        v +=
          k === 'park'
            ? 5 + this.h.level('park')
            : k === 'family' && this.h.opt('park') === 'small'
              ? 1
              : k === 'racer' || k === 'learner' || k === 'cruiser'
                ? -3
                : 0;
      if (this.lit && r.lamps) v += 1.4;
      out[i] = v;
    });
    return out;
  }
  private fit(hard: number, sk: number): number {
    const d = hard - sk;
    return d > 0.3
      ? 2.6 - Math.pow(d - 0.3, 1.15) * 11
      : d < -0.75
        ? 2.6 - (-d - 0.75) * 3.6
        : 2.6 + (d > -0.4 ? 0.8 : 0);
  }
  /** Looks over the whole hill again: which routes and lifts suit which skiers just now. */
  private think(): void {
    const net = this.h.net,
      H = net.hubs.length,
      R = 26;
    for (const r of this.h.s.runs) this.q.set(r.id, this.runQ(r));
    this.U = new Float32Array(H * R * NC).fill(-99);
    this.V = new Float32Array(H * NC).fill(-99);
    const open = (r: Route) => r.legs.every((l) => this.runOpen(l.run));
    for (const c of this.present) {
      const k = Math.floor(c / 9),
        sk = ((c % 9) + 0.5) / 2,
        info = KIND[KINDS[k]];
      for (let h = 0; h < H; h++) {
        let best = -99;
        for (const r of net.routes[h]) {
          if (r.id >= R || !open(r)) continue;
          let v = 0;
          for (const l of r.legs) v += this.q.get(l.run)![k] * (l.s1 - l.s0);
          v = v / r.len + this.fit(r.hard, sk) + Math.min(2.4, r.len / 330) * (KINDS[k] === 'cruiser' ? 1.4 : 1);
          this.U[(h * R + r.id) * NC + c] = v;
          if (v > best) best = v;
        }
        this.V[h * NC + c] = best;
      }
      for (let it = 0; it < 3; it++)
        for (const l of this.lifts.values())
          if (l.on && !l.held) {
            const L = LIFTS[l.lift.kind],
              v =
                this.V[l.to * NC + c] * 0.94 +
                L.comfort * 0.8 -
                this.waitFor(l) * 0.1 * info.fuss -
                (sk < L.skill ? 2 : 0);
            if (v > this.V[l.from * NC + c]) this.V[l.from * NC + c] = v;
          }
    }
  }
  waitFor(l: LiftRun): number {
    const L = LIFTS[l.lift.kind];
    return (l.queue.length / L.seats) * L.gap;
  }
  runOpen(id: number): boolean {
    const r = this.h.run(id);
    return (
      !!r &&
      r.open &&
      !this.h.s.shut.includes(id) &&
      !this.shutLoaded.has(id) &&
      !this.h.bare(r) &&
      (!this.lit || r.lamps) &&
      !(this.race && !this.race.over && this.t >= this.race.go - 60 && this.race.run === id)
    );
  }

  // ---- Feelings ----

  feel(k: Skier, why: Why, v: number): void {
    k.joy = clamp(k.joy + v, 0, 100);
    k.why.set(why, (k.why.get(why) ?? 0) + v);
    const w = (this.whys[why] ??= { n: 0, v: 0 });
    w.n++;
    w.v += v;
    if (Math.abs(v) >= 1.2) {
      k.say = why;
      k.sayAt = this.t;
    }
    if (v > 5) k.cheer = 26;
  }
  private take(k: Skier, n: number, what: 'tickets' | 'food' | 'other'): void {
    this[what] += n;
    if (k.spent < 0) k.spent = 0;
    k.spent += n;
    this.h.s.cash += n;
  }

  // ---- Choosing ----

  private go(k: Skier, x: number, y: number, then: number, arg = 0): void {
    k.st = DO.walk;
    k.tx = x;
    k.ty = y;
    k.then = then;
    k.arg = arg;
  }
  private shops(hub: number, need: 'food' | 'warm'): Build[] {
    const ok = need === 'food' ? ['waffle', 'lodge', 'cocoa'] : ['lodge', 'fire', 'cocoa', 'waffle', 'garden'];
    return this.h.net.hubs[hub].builds.filter((b) => ok.includes(b.kind));
  }
  private room(b: Build): boolean {
    const s = BUILDS[b.kind].serve ?? 0;
    return (this.load.get(b.id) ?? 0) < s * [0, 1, 2, 3][b.level] * 1.5;
  }
  private enter(k: Skier, b: Build): void {
    this.go(k, b.x + this.rng.range(-8, 8), b.y + 12, 3, b.id);
  }
  private decide(k: Skier): void {
    const { rng } = this,
      net = this.h.net,
      hub = k.hub,
      c = cls(k.p.k, k.p.sk),
      info = KIND[k.k];
    k.route = null;
    k.stop = null;
    k.sec = -1;
    if (!k.home && (this.t >= Math.min(k.leave, this.end) || k.joy < 9 || k.tired > 100))
      k.home = !(
        this.evening &&
        !this.lit &&
        k.joy > 55 &&
        this.t >= OPEN &&
        (k.k === 'park' || k.k === 'veteran' || rng.chance(0.4))
      );
    if (this.t >= this.end) k.home = true;
    if (k.home) return this.goHome(k);
    if (k.first) {
      k.first = false;
      if (this.firstThing(k)) return;
    }
    if (k.hunger > 58 || k.cold > 62) {
      const b = this.shops(hub, k.hunger > 58 ? 'food' : 'warm').filter((q) => this.room(q));
      if (b.length) return this.enter(k, rng.pick(b));
    }
    if (k.k === 'sightseer') {
      const spots = net.hubs[hub].builds.filter(
        (b) =>
          ['view', 'lodge', 'waffle', 'fire', 'cocoa', 'band'].includes(b.kind) &&
          !k.hist.includes(-b.id) &&
          (b.kind === 'view' || b.kind === 'band' || this.room(b)),
      );
      if (spots.length && rng.chance(0.85)) {
        const b = rng.pick(spots);
        k.hist.push(-b.id);
        return this.enter(k, b);
      }
    }
    const opts: { w: number; r?: Route; l?: LiftRun; down?: boolean }[] = [];
    if (k.k !== 'sightseer')
      for (const r of net.routes[hub]) {
        const u = this.U[(hub * 26 + r.id) * NC + c];
        if (u < -90) continue;
        let n = 0;
        for (const q of k.hist) if (q === r.legs[0].run) n++;
        opts.push({ w: u - Math.min(3, n) * 1.1, r });
      }
    for (const l of this.lifts.values())
      if (l.from === hub && l.on) {
        const L = LIFTS[l.lift.kind];
        if (k.k === 'sightseer') {
          if (L.foot && !k.hist.includes(l.lift.id + 5000)) opts.push({ w: 6 - this.waitFor(l) * 0.1, l });
          continue;
        }
        if (l.held) continue;
        const v = this.V[l.to * NC + c];
        if (v < -90) continue;
        opts.push({
          w:
            v * 0.94 +
            L.comfort * 0.8 -
            this.waitFor(l) * 0.12 * info.fuss -
            (k.p.sk < L.skill ? 2.5 : 0) +
            (k.hist.includes(l.lift.id + 5000) ? 0 : 0.8),
          l,
        });
      }
    // Somebody who has got in over their head can ride a cabin down.
    const best = opts.length ? Math.max(...opts.map((o) => o.w)) : -99;
    if (best < -3)
      for (const l of this.lifts.values())
        if (l.to === hub && l.on && LIFTS[l.lift.kind].foot && !l.held) opts.push({ w: 0, l, down: true });
    if (!opts.length) {
      if (hub === 0) {
        this.feel(k, [...this.lifts.values()].some((l) => l.from === 0 && l.held) ? 'shut' : 'stuck', -3.5);
        k.t = 0;
        const near = this.shops(0, 'warm').filter((b) => this.room(b));
        if (near.length && rng.chance(0.5)) return this.enter(k, rng.pick(near));
        if (k.joy < 34) {
          k.home = true;
          return this.goHome(k);
        }
        return this.go(k, W / 2 + rng.range(-150, 150), this.h.t.len - 40 - rng.range(0, 90), 1);
      }
      return this.goHome(k);
    }
    if (hub === 0 && best < -4) {
      this.feel(k, 'stuck', -5);
      if (k.joy < 40) {
        k.home = true;
        return this.goHome(k);
      }
    }
    const T = 1.15;
    let pickI = 0,
      tot = 0;
    const w = opts.map((o) => Math.exp((o.w - best) / T));
    for (const x of w) tot += x;
    let a = rng.next() * tot;
    for (let i = 0; i < w.length; i++) {
      a -= w[i];
      if (a <= 0) {
        pickI = i;
        break;
      }
    }
    const o = opts[pickI];
    if (o.r) this.setOff(k, o.r);
    else if (o.down) {
      k.dir = -1;
      this.go(k, o.l!.lift.b[0], o.l!.lift.b[1], 4, o.l!.lift.id);
    } else {
      k.dir = 1;
      this.join(k, o.l!);
    }
  }
  private join(k: Skier, l: LiftRun): void {
    this.go(k, l.lift.a[0] + this.rng.range(-10, 10), l.lift.a[1] + 14, 2, l.lift.id);
    k.hist.push(l.lift.id + 5000);
    if (k.hist.length > 26) k.hist.splice(0, 6);
  }
  private setOff(k: Skier, r: Route): void {
    k.route = r;
    k.leg = 0;
    k.st = DO.ski;
    k.s = r.legs[0].s0;
    k.v = 18;
    k.sec = -1;
    k.hist.push(r.legs[0].run);
    k.hard = r.hard;
    k.fell = 0;
    k.stop = null;
    if (r.stops.length && !k.home) {
      const want = k.hunger > 38 || k.cold > 40 || k.k === 'cruiser';
      if (want) {
        const q = r.stops.filter(
          (x) =>
            (x.b.kind === 'view' ||
              x.b.kind === 'fire' ||
              x.b.kind === 'cocoa' ||
              x.b.kind === 'waffle' ||
              x.b.kind === 'lodge') &&
            this.room(x.b),
        );
        if (q.length) {
          const x = this.rng.pick(q);
          k.stop = x.b;
          k.stopS = x.leg * 1e5 + x.s;
        }
      }
    }
  }
  private goHome(k: Skier): void {
    const net = this.h.net;
    if (k.hub === 0) {
      if (this.wx.temp < 0 && k.joy > 40 && !k.torch) {
        const sauna = this.h.has('sauna');
        if (
          sauna &&
          this.room(sauna) &&
          !k.hist.includes(-sauna.id) &&
          (this.h.opt('sauna') === 'warm' || k.k === 'veteran' || k.k === 'racer') &&
          this.rng.chance(0.5)
        ) {
          k.hist.push(-sauna.id);
          return this.enter(k, sauna);
        }
      }
      return this.go(k, W / 2 - 150 + this.rng.range(-60, 60), this.h.t.len + 112, 9);
    }
    const foot = [...this.lifts.values()].find((l) => l.to === k.hub && LIFTS[l.lift.kind].foot && l.on && !l.held);
    if (foot && (k.k === 'sightseer' || k.tired > 90)) {
      k.dir = -1;
      return this.go(k, foot.lift.b[0], foot.lift.b[1], 4, foot.lift.id);
    }
    const ways = net.routes[k.hub].filter((r) => net.home[r.to] < net.home[k.hub]);
    if (ways.length && k.k !== 'sightseer') {
      const open = ways.filter((r) => r.legs.every((l) => !this.shutLoaded.has(l.run))),
        list = open.length ? open : ways;
      list.sort((a, b) => Math.max(0, a.hard - k.p.sk) - Math.max(0, b.hard - k.p.sk) || a.id - b.id);
      return this.setOff(k, list[0]);
    }
    if (foot) {
      k.dir = -1;
      return this.go(k, foot.lift.b[0], foot.lift.b[1], 4, foot.lift.id);
    }
    this.go(k, W / 2, this.h.t.len - 60, 9);
  }
  /** Tickets, skis and lessons, before the first ride. Returns true when they are busy with one of them. */
  private firstThing(k: Skier): boolean {
    const { h, rng } = this,
      s = h.s,
      wk = WEEK[s.week]?.price ?? 1,
      fair = h.fair(k.k, s.day, this.wx),
      paid = Math.max(1, Math.round(s.price * wk));
    this.take(k, paid, 'tickets');
    this.log.push({ t: this.t, id: 'ticket', x: k.x, y: k.y, v: paid });
    const r = paid / fair;
    if (r > 1.08) this.feel(k, 'dear', -Math.min(16, (r - 1.02) * 24));
    else if (r < 0.84) this.feel(k, 'cheap', Math.min(6, (0.9 - r) * 14));
    if (h.has('band')) this.feel(k, 'music', 1.2 + h.level('band') * 0.4);
    const e = eventOn(s.day).id;
    if (e === 'party' || e === 'parade') this.feel(k, 'event', 2);
    const wax = h.has('wax'),
      T = this.wx.temp;
    if (wax && k.k !== 'sightseer') {
      const o = h.opt('wax'),
        wide = h.level('wax') >= 3 ? 2 : 0,
        hit =
          o === 'any'
            ? 0.45
            : o === 'cold'
              ? T <= -6 + wide
                ? 1
                : T > -2
                  ? -1
                  : 0.2
              : T >= -2 - wide
                ? 1
                : T < -6
                  ? -1
                  : 0.2;
      if (hit > 0) this.feel(k, 'wax', hit * (k.k === 'racer' ? 3.2 : 1.8));
      else this.feel(k, 'wrongwax', hit * 2);
      this.worked = 1 + hit * 0.07;
    }
    if (k.k === 'sightseer') return false;
    const needs =
      rng.next() <
        {
          learner: 0.92,
          family: 0.5,
          cruiser: 0.12,
          racer: 0.02,
          powder: 0.1,
          park: 0.25,
          veteran: 0.01,
          sightseer: 0,
        }[k.k] && k.p.v < 14;
    if (needs) {
      const b = h.net.hubs[0].builds.filter((q) => q.kind === 'rental');
      if (b.length) {
        const q = rng.pick(b);
        k.first = false;
        k.arg = 0;
        this.enter(k, q);
        return true;
      }
      this.feel(k, 'kit', k.k === 'learner' ? -6 : -4);
    }
    return this.lesson(k);
  }
  private lesson(k: Skier): boolean {
    const b = this.h.net.hubs[0].builds.find((q) => q.kind === 'school');
    if (!b || this.lessonsLeft < 1 || k.hist.includes(-b.id)) return false;
    const o = BUILDS.school.opts[b.opt].id,
      sk = k.p.sk,
      ok = o === 'first' ? sk < 0.95 : o === 'turns' ? sk >= 0.55 && sk < 1.9 : sk >= 1.5 && sk < 3;
    if (!ok || !this.rng.chance(o === 'first' ? 0.8 : 0.45)) return false;
    this.lessonsLeft--;
    k.hist.push(-b.id);
    this.enter(k, b);
    return true;
  }

  // ---- Inside ----

  private arriveInside(k: Skier, b: Build): void {
    const { rng } = this,
      food = b.kind === 'cocoa' || b.kind === 'waffle' || b.kind === 'lodge';
    if (food && !this.room(b)) {
      this.feel(k, 'full', -1.6);
      k.hunger = Math.min(k.hunger, 50);
      k.cold = Math.min(k.cold, 55);
      return this.back(k, b);
    }
    k.st = DO.inside;
    k.inside = b.id;
    this.load.set(b.id, (this.load.get(b.id) ?? 0) + 1);
    const o = BUILDS[b.kind].opts[b.opt].id;
    k.x = b.x;
    k.y = b.y;
    const T: Partial<Record<BuildKind, number>> = {
      cocoa: 2.6,
      waffle: 3.4,
      lodge: o === 'soup' ? 4 : o === 'stew' ? 6 : 8.5,
      fire: 3.2,
      rental: 1.8,
      school: 7,
      view: 2.4,
      sauna: 4,
      garden: 6,
      band: 3,
    };
    k.t = this.t + Math.round((T[b.kind] ?? 2) * HZ * rng.range(0.8, 1.25));
  }
  private leaveInside(k: Skier): void {
    const { h } = this,
      b = this.builds.get(k.inside);
    this.load.set(k.inside, Math.max(0, (this.load.get(k.inside) ?? 1) - 1));
    k.inside = 0;
    if (!b) {
      k.hub = 0;
      return this.decide(k);
    }
    const o = BUILDS[b.kind].opts[b.opt].id,
      info = KIND[k.k],
      lift = 1 + (h.s.parts - 1) * 0.32,
      high = b.y < h.net.baseY ? 1.3 : 1,
      warm = (n: number) => {
        if (k.cold > 45) this.feel(k, 'warm', 2.2);
        k.cold = Math.max(0, k.cold - n * h.mods.warm);
      };
    const eat = (price: number, joy: number, fill: number) => {
      const n = Math.max(1, Math.round(price * lift * high * info.purse * h.mods.food));
      this.take(k, n, 'food');
      this.meals++;
      k.hunger = Math.max(0, k.hunger - fill);
      this.feel(k, 'food', joy * (info.eats > 1.3 ? 1.25 : 1));
      this.log.push({ t: this.t, id: 'food', x: b.x, y: b.y, v: n });
    };
    switch (b.kind) {
      case 'cocoa':
        eat(o === 'thin' ? 2.4 : o === 'good' ? 2.6 : 2.1, o === 'thin' ? 0.8 : o === 'good' ? 2 : 3.8, 26);
        warm(b.level >= 3 ? 90 : 45);
        h.s.totals.cups++;
        break;
      case 'waffle': {
        const love =
            o === 'sugar'
              ? 1
              : o === 'berry'
                ? (k.k === 'family' || k.k === 'cruiser' ? 1.7 : 0.8) + (this.wx.temp < -7 ? 0.5 : 0)
                : k.k === 'veteran' || k.k === 'powder'
                  ? 2
                  : 0.8,
          tired = clamp(1 - (h.s.flags[`w${o}`] ?? 0) * 0.13, 0.4, 1);
        eat(5 * (0.7 + 0.3 * love), 3 * love * tired, 48);
        warm(b.level >= 3 ? 60 : 30);
        break;
      }
      case 'lodge':
        eat(
          o === 'soup' ? 7.5 : o === 'stew' ? 12 : 21 * (k.k === 'cruiser' || k.k === 'sightseer' ? 1.3 : 0.7),
          o === 'soup' ? 2 : o === 'stew' ? 3.4 : k.k === 'cruiser' || k.k === 'sightseer' ? 5.5 : 1,
          80,
        );
        warm(100);
        k.tired = Math.max(0, k.tired - 25);
        break;
      case 'fire':
        warm(o === 'quiet' ? 55 : 45);
        this.feel(
          k,
          'warm',
          (o === 'quiet'
            ? k.k === 'veteran' || k.k === 'cruiser'
              ? 3
              : 1
            : k.k === 'family' || k.k === 'park'
              ? 3
              : 1) +
            b.level * 0.4,
        );
        break;
      case 'rental': {
        const n = Math.round(
          (o === 'fancy' ? 8 : o === 'lively' ? 5 : 4) * lift * (o === 'fancy' && k.p.sk < 1 ? 0.7 : 1),
        );
        this.take(k, n, 'other');
        if (b.level >= 3) {
          this.feel(k, 'warm', 1.5);
          k.cold = 0;
        }
        k.hist.push(o === 'soft' ? -9001 : o === 'lively' ? -9002 : -9003);
        if (o === 'fancy') this.feel(k, k.p.sk > 1 ? 'wax' : 'dear', k.p.sk > 1 ? 3 : -1.5);
        k.hub = 0;
        if (this.lesson(k)) return;
        break;
      }
      case 'school': {
        const n = Math.round(7 * lift * (h.s.week === 'learn' ? 0.5 : 1));
        this.take(k, n, 'other');
        this.lessons++;
        h.s.totals.lessons++;
        const g = 0.3 * (b.level >= 3 ? 1.4 : 1) * h.mods.learn;
        k.p.sk = Math.round((k.p.sk + g) * 100) / 100;
        k.grew += g;
        this.present.add(cls(k.p.k, k.p.sk));
        this.feel(k, 'lesson', 6);
        break;
      }
      case 'view':
        if (this.wx.sky !== 'fog' && this.wx.sky !== 'storm') {
          this.feel(k, 'view', 1.5 + this.h.view(b.x, b.y) * 6 * (this.wx.sky === 'clear' ? 1.2 : 0.7) + b.level * 0.5);
          if (o === 'scope') this.take(k, Math.round(1 * lift), 'other');
          else if (this.rng.chance(0.08)) h.s.flags.photos = (h.s.flags.photos ?? 0) + 1;
        }
        break;
      case 'sauna':
        this.take(k, Math.round(5 * lift), 'other');
        this.feel(k, 'warm', o === 'warm' ? 4 : 7);
        break;
      case 'garden':
        this.feel(k, 'event', 3);
        break;
      case 'band':
        this.feel(k, 'music', 3);
        break;
      default:
    }
    this.back(k, b);
  }
  /** Out of the door and on with whatever they were doing. */
  private back(k: Skier, b: Build): void {
    if (k.route && k.stop) {
      k.st = DO.ski;
      k.stop = null;
      k.v = 12;
      k.sec = -1;
      const g = this.geoOf.get(k.route.legs[k.leg].run)!,
        q = pointAt(g, k.s);
      k.x = q[0];
      k.y = q[1];
      return;
    }
    const hub = this.h.net.hubs.find((q) => q.builds.includes(b));
    k.hub = hub?.id ?? 0;
    k.x = b.x;
    k.y = b.y + 10;
    this.decide(k);
  }

  // ---- The clock ----

  step(): void {
    if (this.over) return;
    const h = this.h,
      s = h.s;
    this.t++;
    const t = this.t;
    for (const k of this.sk) {
      k.ox = k.x;
      k.oy = k.y;
    }
    while (this.ai < this.arrivals.length && this.arrivals[this.ai].t <= t) {
      const k = this.arrivals[this.ai++].k;
      k.hub = 0;
      this.go(k, W / 2 + this.rng.range(-130, 130), h.t.len - 30 - this.rng.range(0, 60), 1);
      this.log.push({ t, id: 'arrive', x: k.x, y: k.y });
    }
    if (t % 20 === 0) {
      const gust = Math.sin(t / 190 + s.day * 2.3) * 0.8 + Math.sin(t / 71 + s.day) * 0.5;
      this.wind = clamp(this.wx.wind + gust * (this.wx.wind > 4 ? 1.1 : 0.4), 0, 10);
      for (const l of this.lifts.values()) {
        const was = l.held;
        l.held = h.stopped(l.lift, this.wind);
        if (was !== l.held)
          this.log.push({ t, id: l.held ? 'held' : 'freed', x: l.lift.a[0], y: l.lift.a[1], v: l.lift.id });
      }
    }
    if (t % 100 === 0) {
      this.sun();
      this.think();
      const patrol = h.has('patrol');
      if (this.shutLoaded.size && patrol && t >= (h.opt('patrol') === 'bold' ? 150 : 520)) {
        for (const id of this.shutLoaded) {
          const r = h.run(id);
          if (r && h.opt('patrol') === 'bold') r.snow.f = r.snow.f.map((f) => f * 0.55);
          this.log.push({ t, id: 'cleared', x: r?.pts[0][0] ?? 0, y: r?.pts[0][1] ?? 0, v: id });
        }
        this.shutLoaded.clear();
        this.think();
      }
    }
    if (this.evening && t === OPEN) {
      this.lit = true;
      this.think();
      this.log.push({ t, id: 'lamps', x: 0, y: 0 });
    }
    if (this.race) this.runRace();
    if (this.parade) this.runParade();
    for (const l of this.lifts.values()) this.turn(l);
    let left = this.arrivals.length - this.ai;
    for (const k of this.sk) {
      if (k.st === DO.gone || k.st === 0) continue;
      left++;
      this.move(k);
    }
    if (t === this.end && s.torch && eventOn(s.day).id === 'parade') this.startParade();
    if ((t > this.end && !left && !this.parade) || t > this.end + LATEST) this.finish();
  }
  private sun(): void {
    const h = this.h,
      noon = Math.sin(clamp(this.t / OPEN) * Math.PI),
      T = this.wx.temp + noon * 3;
    for (const r of h.s.runs) {
      const n = r.snow,
        k = n.d.length;
      for (let i = 0; i < k; i++) {
        const q = r.pts[Math.min(r.pts.length - 1, Math.round(((i + 0.5) / k) * (r.pts.length - 1)))],
          sun = clamp(h.t.sunny(q[0], q[1]) + h.mods.sun, -1, 1.4),
          warm = h.tempAt(q[1], T) + (this.wx.sky === 'clear' ? 3.4 : this.wx.sky === 'thaw' ? 2 : 0) * (0.5 + sun);
        if (warm > 0) {
          n.s[i] = clamp(n.s[i] + warm * 0.0072);
          n.d[i] = Math.max(0, n.d[i] - warm * 0.05);
          n.i[i] = clamp(n.i[i] - warm * 0.02);
          n.f[i] *= 0.965;
        }
      }
    }
  }
  /** The summit bell greets the first chair of the day to reach the top. If nobody has gone that high after a while, the highest lift in use will do. */
  private ring(l: LiftRun): void {
    const late = this.t > OPEN * 0.3;
    for (const q of this.lifts.values()) if (q.on && (!late || q.rides) && q.lift.b[1] < l.lift.b[1]) return;
    this.rung = true;
    this.log.push({ t: this.t, id: 'bell', x: l.lift.b[0], y: l.lift.b[1] });
    for (const k of this.sk)
      if (k.st && k.st !== DO.gone) {
        k.joy = clamp(k.joy + 3, 0, 100);
        k.cheer = 30;
      }
  }
  private turn(l: LiftRun): void {
    const L = LIFTS[l.lift.kind],
      v = l.on ? L.speed * DT * this.h.mods.speed * (l.held ? 0.12 : 1) : 0,
      was = Math.floor(l.dist / l.sp);
    l.v = v;
    l.dist += v;
    const p0 = l.dist % l.sp;
    for (let i = l.cars.length - 1; i >= 0; i--) {
      const c = l.cars[i];
      c.p += v;
      if (c.p >= l.len) {
        l.cars.splice(i, 1);
        const end = c.dir > 0 ? l.lift.b : l.lift.a;
        if (c.dir > 0 && this.h.mods.bell && !this.rung) this.ring(l);
        for (const id of c.who) {
          const k = this.byId.get(id)!;
          k.x = end[0] + this.rng.range(-6, 6);
          k.y = end[1] + (c.dir > 0 ? -4 : 16);
          k.hub = c.dir > 0 ? l.to : l.from;
          k.wait = 0;
          this.feel(k, L.comfort >= 0 ? 'comfy' : 'tow', L.comfort * (L.comfort >= 0 ? 0.55 : 0.5));
          if (c.dir > 0 && KIND[k.k].likes.view > 0.9 && L.foot)
            this.feel(k, 'view', this.wx.sky === 'clear' ? 3 : 0.5);
          this.decide(k);
        }
      }
    }
    if (!l.on || l.held || Math.floor(l.dist / l.sp) === was) return;
    const late = this.t > this.end - 50;
    if (l.queue.length && !late) {
      const who = l.queue.splice(0, L.seats);
      l.cars.push({ p: p0, who, dir: 1 });
      who.forEach((id, i) => {
        const k = this.byId.get(id)!;
        k.st = DO.ride;
        k.lift = l.lift.id;
        k.seat = i;
        k.dir = 1;
        this.queueWait += k.wait * DT;
        this.queueN++;
        if (k.wait > 110) this.feel(k, 'queue', -Math.min(6.5, (k.wait * DT - 5) * 0.2 * KIND[k.k].fuss));
      });
      l.rides += who.length;
      this.rides += who.length;
    } else if (l.queue.length && late) {
      for (const id of l.queue.splice(0)) {
        const k = this.byId.get(id)!;
        k.home = true;
        k.hub = l.from;
        this.decide(k);
      }
    }
    if (L.foot && l.downQ.length) {
      const who = l.downQ.splice(0, L.seats);
      l.cars.push({ p: p0, who, dir: -1 });
      who.forEach((id, i) => {
        const k = this.byId.get(id)!;
        k.st = DO.ride;
        k.lift = l.lift.id;
        k.seat = i;
        k.dir = -1;
      });
    }
  }
  private move(k: Skier): void {
    const T = this.wx.temp,
      info = KIND[k.k];
    if (k.cheer > 0) k.cheer--;
    if (k.st !== DO.inside) {
      k.cold += DT * info.chill * clamp(-(T - 3) / 9, 0.05, 2.2) * 1.35;
      k.hunger += DT * 1.15 * Math.sqrt(info.eats);
      if (k.cold > 82) {
        this.feel(k, 'cold', -3.4);
        k.cold = 55;
      }
      if (k.hunger > 90) {
        this.feel(k, 'hungry', -3.2);
        k.hunger = 62;
      }
    }
    switch (k.st) {
      case DO.walk: {
        const dx = k.tx - k.x,
          dy = k.ty - k.y,
          d = Math.hypot(dx, dy),
          v = (k.kid ? 56 : 64) * DT;
        if (d <= v) {
          k.x = k.tx;
          k.y = k.ty;
          this.landed(k);
        } else {
          k.x += (dx / d) * v;
          k.y += (dy / d) * v;
        }
        break;
      }
      case DO.queue: {
        k.wait++;
        const l = this.lifts.get(k.lift)!;
        if (k.wait > 20 * 42 && k.joy < 30) {
          l.queue.splice(l.queue.indexOf(k.id), 1);
          this.feel(k, 'queue', -6);
          k.home = true;
          k.hub = l.from;
          this.decide(k);
        } else if (l.held && k.wait > 160 && k.wait % 80 === 0) {
          this.feel(k, 'shut', -2.4);
          if (k.wait > 420) {
            l.queue.splice(l.queue.indexOf(k.id), 1);
            k.hub = l.from;
            k.wait = 0;
            this.decide(k);
          }
        }
        break;
      }
      case DO.ski:
        this.ski(k);
        break;
      case DO.down:
        if (this.t >= k.t) {
          k.st = DO.ski;
          k.v = 10;
        }
        break;
      case DO.inside:
        if (this.t >= k.t) this.leaveInside(k);
        break;
      default:
    }
  }
  private landed(k: Skier): void {
    if (k.then === 1) return this.decide(k);
    if (k.then === 9) {
      k.st = DO.gone;
      return this.say(k);
    }
    if (k.then === 2) {
      const l = this.lifts.get(k.arg)!;
      if (!l.on) return this.decide(k);
      k.st = DO.queue;
      k.lift = k.arg;
      k.wait = 0;
      l.queue.push(k.id);
      this.longest = Math.max(this.longest, l.queue.length);
      return;
    }
    if (k.then === 4) {
      const l = this.lifts.get(k.arg)!;
      k.st = DO.queue;
      k.lift = k.arg;
      k.wait = 0;
      l.downQ.push(k.id);
      return;
    }
    const b = this.builds.get(k.arg);
    if (b) this.arriveInside(k, b);
    else this.decide(k);
  }
  private ski(k: Skier): void {
    const leg = k.route!.legs[k.leg],
      g = this.geoOf.get(leg.run)!,
      r = g.run,
      n = r.snow,
      N = n.d.length,
      i = Math.min(N - 1, Math.floor((k.s / g.len) * N)),
      steep = g.grade[i],
      over = steep - k.p.sk,
      info = KIND[k.k];
    const want =
      info.pace *
      (0.72 + 0.17 * Math.min(3.4, steep)) *
      (over > 0.3 ? Math.max(0.45, 1 - over * 0.32) : 1) *
      (1 - n.s[i] * 0.28) *
      (n.f[i] > 12 && k.k !== 'powder' && k.k !== 'veteran' ? 0.82 : 1) *
      (1 + n.g[i] * 0.06) *
      (1 - n.b[i] * 0.14) *
      (0.86 + k.p.sk * 0.07) *
      this.worked;
    k.v += (want - k.v) * 0.09;
    k.s += k.v * DT;
    k.ph += (k.v * DT) / k.turn;
    const q = pointAt(g, k.s),
      wide = Math.max(3, r.half - 7),
      swing = Math.min(wide * 0.55, k.turn * (k.k === 'racer' ? 0.3 : k.k === 'learner' ? 0.72 : 0.48)),
      off = k.lane * (wide - swing) + Math.sin(k.ph) * swing;
    k.x = q[0] - q[3] * off;
    k.y = q[1] + q[2] * off;
    if (i !== k.sec) {
      k.sec = i;
      this.passes.set(r.id, (this.passes.get(r.id) ?? 0) + 1 / N);
      const wear = (0.03 + 0.012 * steep) * (23 / r.half) * (1 - n.g[i] * 0.25) * (this.h.weekMod('rest') ? 0.6 : 1);
      n.d[i] = Math.max(0, n.d[i] - wear);
      n.b[i] = clamp(n.b[i] + 0.0032 * Math.max(0.15, steep - 0.6) * (23 / r.half));
      n.f[i] *= 0.982;
      n.g[i] *= 0.9955;
      if (T0(this.wx.temp) && n.f[i] < 2) n.i[i] = clamp(n.i[i] + 0.0009 * (1 + steep));
      k.tired += 0.16 + Math.max(0, steep) * 0.09;
      const soft = k.hist.includes(-9001) ? 0.6 : k.hist.includes(-9002) ? 1.25 : 1,
        p =
          (0.0035 +
            0.05 * Math.pow(Math.max(0, over), 1.5) +
            n.i[i] * 0.022 * clamp(1.4 - k.p.sk * 0.3, 0.2, 1.4) +
            (n.d[i] < 7 ? 0.03 : 0) +
            n.b[i] * 0.012 * clamp(1.6 - k.p.sk * 0.5, 0.1, 1.6)) *
          soft *
          this.h.mods.falls;
      if (this.rng.next() < p && k.fell < 3 && !k.torch) {
        const help = this.h.level('patrol');
        k.st = DO.down;
        k.fell++;
        k.t = this.t + Math.round((help ? 2.4 - help * 0.35 : 4.2) * HZ * this.rng.range(0.7, 1.3));
        k.v = 0;
        this.falls++;
        this.h.s.totals.falls++;
        if (help >= 3) this.feel(k, 'help', 1);
        else this.feel(k, 'fall', help ? -0.9 : -1.8);
        this.log.push({ t: this.t, id: 'fall', x: k.x, y: k.y, v: k.id });
        return;
      }
    }
    if (k.stop && k.leg * 1e5 + k.s >= k.stopS) {
      const b = k.stop;
      if (b.kind === 'view' || this.room(b)) return this.arriveInside(k, b);
      k.stop = null;
    }
    if (k.s >= leg.s1 - 0.5) {
      k.leg++;
      if (k.leg >= k.route!.legs.length) return this.finishRun(k);
      const nx = k.route!.legs[k.leg];
      k.s = nx.s0;
      k.sec = -1;
    }
  }
  private finishRun(k: Skier): void {
    const r = k.route!,
      h = this.h;
    k.laps++;
    h.s.totals.runs++;
    let u = 0,
      i0 = 0;
    for (const l of r.legs) {
      const q = this.q.get(l.run);
      if (q) u += q[k.p.k] * (l.s1 - l.s0);
      i0 += l.s1 - l.s0;
    }
    u = u / i0;
    const c = h.cond(h.run(r.legs[0].run)!),
      d = r.hard - k.p.sk;
    let same = 0;
    for (const q of k.hist) if (q === r.legs[0].run) same++;
    const fit = this.fit(r.hard, k.p.sk);
    if (!k.torch) {
      if (d > 0.75) this.feel(k, 'hard', -Math.min(9, (d - 0.5) * 7));
      else if (d < -1) this.feel(k, 'dull', -Math.min(4, (-d - 0.85) * 2.6));
      else
        this.feel(
          k,
          r.legs.some((l) => h.run(l.run)?.park) && k.k === 'park' ? 'park' : this.lit ? 'night' : 'joyrun',
          (1.5 + fit * 0.62 + Math.min(1.8, r.len / 520)) * (same > 2 ? 0.45 : 1),
        );
      if (c.fresh > 5 && KIND[k.k].likes.fresh > 0.5)
        this.feel(k, 'fresh', Math.min(4.6, c.fresh * 0.2) * Math.min(2, KIND[k.k].likes.fresh) * 0.6);
      if (c.groomed > 0.45 && KIND[k.k].likes.smooth > 0.7) this.feel(k, 'silk', 1.3 * KIND[k.k].likes.smooth);
      if (c.bumps > 0.3)
        this.feel(k, KIND[k.k].likes.bumps > 0.4 ? 'bumps' : 'rough', KIND[k.k].likes.bumps * c.bumps * 2.4);
      if (c.ice > 0.3) this.feel(k, 'ice', -c.ice * (k.k === 'racer' ? 0.6 : 3.2));
      if (c.thin > 0.12) this.feel(k, 'thin', -c.thin * 6 - 0.8);
      if (c.slush > 0.35) this.feel(k, 'slush', -c.slush * 2.2);
      const busy =
        (this.passes.get(r.legs[0].run) ?? 0) /
        Math.max(1, this.t / 100) /
        ((h.run(r.legs[0].run)?.half ?? 23) * r.len * 0.00042);
      if (busy > 0.75) this.feel(k, 'crowd', -Math.min(3.6, (busy - 0.6) * 2 * KIND[k.k].likes.crowd));
      if (same > 3) this.feel(k, 'same', -Math.min(2.4, (same - 3) * 0.6));
      this.runJoy.set(r.legs[0].run, (this.runJoy.get(r.legs[0].run) ?? 0) + 1);
      if (d > -0.45 && d < 0.95 && k.fell < 2) {
        const g = 0.017 * (k.p.sk < 1 ? 1.35 : 1) * (k.hist.includes(-9002) ? 1.35 : 1) * h.mods.learn;
        k.p.sk = Math.round((k.p.sk + g) * 1000) / 1000;
        k.grew += g;
        this.present.add(cls(k.p.k, k.p.sk));
      }
    } else {
      k.st = DO.gone;
      return;
    }
    k.hub = r.to;
    k.route = null;
    this.decide(k);
  }
  /** Somebody goes home and tells the valley how it was. */
  private say(k: Skier): void {
    const s = this.h.s,
      p = k.p;
    p.v++;
    const wk = WEEK[s.week];
    p.lo =
      Math.round(
        clamp(
          p.lo + ((k.joy - 58) / 100) * 0.5 * this.h.mods.love + (wk?.love && k.joy > 50 ? wk.love * 0.1 : 0),
          0,
          1,
        ) * 100,
      ) / 100;
    if (k.fresh && k.joy > 50) {
      s.pool.push(p);
    }
    if (k.grew > 0.2) this.grew++;
    this.log.push({ t: this.t, id: 'home', x: k.x, y: k.y, v: Math.round(k.joy) });
  }

  // ---- Race day and the parade ----

  private setRace(): void {
    const h = this.h,
      s = h.s,
      r = h.run(s.course);
    if (eventOn(s.day).id !== 'race' || !r || !this.runOpen(r.id)) return;
    const o = h.opt('race') || 'open',
      pool = this.sk
        .filter(
          (k) =>
            k.k !== 'sightseer' &&
            k.k !== 'learner' &&
            (o === 'open' || k.k === 'racer' || k.k === 'veteran' || k.p.sk > (o === 'cup' ? 2.4 : 1.8)),
        )
        .sort((a, b) => b.p.sk - a.p.sk || a.id - b.id)
        .slice(0, 12);
    if (pool.length < 3) return;
    const c = h.cond(r),
      g = this.geoOf.get(r.id)!;
    const mark =
      clamp(
        38 +
          c.groomed * 24 +
          Math.min(12, g.hard * 5) +
          (h.opt('garage') === 'firm' ? 9 : 0) -
          c.slush * 34 -
          c.thin * 40 -
          c.bumps * 24 -
          Math.min(18, c.fresh * 0.9) +
          Math.min(9, g.len / 90) +
          h.level('race') * 4,
        5,
        100,
      ) * (o === 'cup' && c.groomed < 0.5 ? 0.75 : 1);
    this.race = {
      run: r.id,
      who: pool.map((k) => k.id),
      next: 0,
      times: [],
      go: 480,
      over: false,
      mark: Math.round(mark),
    };
    pool.forEach((k, i) => {
      k.bib = i + 1;
    });
  }
  private runRace(): void {
    const R = this.race!;
    if (R.over || this.t < R.go) return;
    const g = this.geoOf.get(R.run)!;
    const n = this.t - R.go;
    if (n % 34 === 0 && R.next < R.who.length) {
      const k = this.byId.get(R.who[R.next++])!;
      if (k.st !== 0 && k.st !== DO.gone) {
        for (const l of this.lifts.values()) {
          const q = l.queue.indexOf(k.id);
          if (q >= 0) l.queue.splice(q, 1);
          const d = l.downQ.indexOf(k.id);
          if (d >= 0) l.downQ.splice(d, 1);
          for (const c of l.cars) {
            const w = c.who.indexOf(k.id);
            if (w >= 0) c.who.splice(w, 1);
          }
        }
        if (k.st === DO.inside) {
          this.load.set(k.inside, Math.max(0, (this.load.get(k.inside) ?? 1) - 1));
          k.inside = 0;
        }
        k.st = DO.race;
        k.s = 0;
        k.v = 60;
        k.t = this.t;
        k.route = null;
        this.log.push({ t: this.t, id: 'gate', x: g.run.pts[0][0], y: g.run.pts[0][1], v: k.id });
      }
    }
    let out = 0;
    for (const id of R.who) {
      const k = this.byId.get(id)!;
      if (k.st !== DO.race) continue;
      out++;
      k.v += (105 + k.p.sk * 16 + this.rng.range(-14, 14) - k.v) * 0.05;
      k.s += k.v * DT;
      k.ph += (k.v * DT) / 26;
      const q = pointAt(g, k.s),
        off = Math.sin(k.ph) * Math.min(12, g.run.half * 0.5);
      k.x = q[0] - q[3] * off;
      k.y = q[1] + q[2] * off;
      if (k.s >= g.len) {
        const time = (this.t - k.t) * DT * 4.1 + this.rng.range(-0.3, 0.3);
        R.times.push({ id, time: Math.round(time * 100) / 100, name: k.regular });
        k.cheer = 60;
        this.feel(k, 'event', 9);
        this.log.push({ t: this.t, id: 'finish', x: k.x, y: k.y, v: k.id });
        const e = this.h.net.ends.get(R.run);
        k.hub = e?.hub ?? 0;
        this.decide(k);
      }
    }
    if (R.next >= R.who.length && !out) {
      R.over = true;
      R.times.sort((a, b) => a.time - b.time);
      const o = this.h.opt('race') || 'open',
        crowd = this.arrivals.length,
        pay = Math.round(
          crowd *
            (o === 'cup' ? 9 : o === 'club' ? 5.5 : 3.4) *
            (R.mark / 70) ** 1.6 *
            (1 + (this.h.s.parts - 1) * 0.35),
        );
      this.h.s.cash += pay;
      this.other += pay;
      this.h.s.totals.races++;
      this.bonus += R.mark * 1.1;
      for (const k of this.sk) if (k.st && k.st !== DO.gone) this.feel(k, 'event', R.mark > 60 ? 4 : 1);
      this.log.push({ t: this.t, id: 'raceover', x: 0, y: 0, v: R.mark });
    }
  }
  private startParade(): void {
    const h = this.h,
      r = h.run(h.s.torch);
    if (!r || h.bare(r)) return;
    const g = this.geoOf.get(r.id)!,
      c = h.cond(r),
      happy = this.sk.filter((k) => k.joy > 45 && k.k !== 'sightseer').length,
      n = Math.round(clamp(happy * 0.35, 8, 64)),
      mark = Math.round(
        clamp(
          22 + Math.min(40, g.len / 18) + c.groomed * 16 + n * 0.35 - c.thin * 30 - c.ice * 10 - c.bumps * 12,
          5,
          100,
        ),
      );
    this.parade = { run: r.id, n, out: 0, mark };
    this.log.push({ t: this.t, id: 'torches', x: r.pts[0][0], y: r.pts[0][1], v: n });
  }
  private runParade(): void {
    const P = this.parade!,
      g = this.geoOf.get(P.run)!;
    if (P.out < P.n && (this.t - this.end) % 9 === 0) {
      const id = 100000 + P.out,
        k = new Skier(id, { s: 7000 + P.out * 31, k: 2, sk: 3, lo: 0, v: 0 }, false);
      k.torch = true;
      k.st = DO.torch;
      k.board = false;
      k.lane = ((P.out % 2) - 0.5) * 0.8;
      this.byId.set(id, k);
      this.sk.push(k);
      P.out++;
    }
    let left = 0;
    for (const k of this.sk)
      if (k.st === DO.torch) {
        left++;
        k.v += (58 - k.v) * 0.08;
        k.s += k.v * DT;
        k.ph += (k.v * DT) / 24;
        const q = pointAt(g, k.s),
          off = Math.sin(k.s / 46) * g.run.half * 0.55 + k.lane * 5;
        k.x = q[0] - q[3] * off;
        k.y = q[1] + q[2] * off;
        if (k.s >= g.len) k.st = DO.gone;
      }
    if (P.out >= P.n && !left) {
      const pay = Math.round(this.arrivals.length * 2.2 * (P.mark / 60) * (1 + (this.h.s.parts - 1) * 0.35));
      this.h.s.cash += pay;
      this.other += pay;
      this.bonus += P.mark * 1.2;
      this.log.push({ t: this.t, id: 'paradeover', x: 0, y: 0, v: P.mark });
      this.h.s.flags.parades = (this.h.s.flags.parades ?? 0) + 1;
      this.h.s.flags.paradeBest = Math.max(this.h.s.flags.paradeBest ?? 0, P.mark);
      this.parade = null;
    }
  }

  // ---- Stepping in ----

  /** Things the player does during the day. They are kept in a list, so a saved day replays exactly. */
  act(a: string, v = 0): boolean {
    let ok = false;
    const h = this.h;
    if (a === 'help') {
      const k = this.byId.get(v);
      if (k && k.st === DO.down && !k.torch) {
        k.t = Math.min(k.t, this.t + 4);
        this.feel(k, 'help', 3);
        this.helped++;
        h.s.totals.saved++;
        ok = true;
      }
    }
    if (a === 'treat') {
      const l = this.lifts.get(v),
        n = l?.queue.length ?? 0,
        c = Math.round(n * 0.8 * (1 + (h.s.parts - 1) * 0.4));
      if (l && n && h.s.cash >= c && !this.inputs.some((i) => i.a === 'treat' && i.v === v && this.t - i.t < 300)) {
        h.s.cash -= c;
        this.other -= c;
        for (const id of l.queue) {
          const k = this.byId.get(id)!;
          k.wait = Math.max(0, k.wait - 200);
          k.cold = Math.max(0, k.cold - 30);
          this.feel(k, 'warm', 2.2);
        }
        ok = true;
      }
    }
    if (a === 'shut' || a === 'open') {
      const i = h.s.shut.indexOf(v);
      if (a === 'shut' && i < 0 && h.run(v)) {
        h.s.shut.push(v);
        ok = true;
      }
      if (a === 'open' && i >= 0) {
        h.s.shut.splice(i, 1);
        ok = true;
      }
      if (ok) this.think();
    }
    if (a === 'wave') {
      const k = this.byId.get(v);
      if (k && !k.hist.includes(-9100)) {
        k.hist.push(-9100);
        k.cheer = 30;
        k.joy = clamp(k.joy + 1, 0, 100);
        ok = true;
      }
      h.s.totals.tapped++;
    }
    if (ok || a === 'wave') this.inputs.push({ t: this.t, a, v });
    return ok;
  }

  /** Closing time: the last people leave and the books are made up. */
  private finish(): void {
    this.over = true;
    for (const k of this.sk)
      if (k.st !== DO.gone && !k.torch) {
        k.st = DO.gone;
        this.say(k);
      }
  }
  crowd(): number {
    let n = 0;
    for (const k of this.sk) if (k.st && k.st !== DO.gone) n++;
    return n;
  }
  /** The books for the day. Wages, power and the night's work come off here. */
  settle(nightCost: number): Report {
    const h = this.h,
      s = h.s,
      m = h.mods,
      guests = this.arrivals.length,
      joy = guests ? this.arrivals.reduce((a, b) => a + b.k.joy, 0) / guests : 0;
    const by = KINDS.map(() => 0);
    for (const a of this.arrivals) by[a.k.p.k] += clamp((a.k.joy - 55) / 7, 0, 5.5);
    // Word travels in circles: a hill that pleases all sorts of people is talked about in more places.
    const hearts = Math.round((by.reduce((a, b) => a + Math.pow(b, 0.8) * 1.3, 0) + this.bonus) * m.hearts);
    const lift = [...this.lifts.values()].filter((l) => l.on),
      hours = this.evening ? 1.35 : 1,
      wages =
        money0(
          (lift.reduce((a, l) => a + LIFTS[l.lift.kind].crew * 4, 0) +
            s.builds.reduce((a, b) => a + BUILDS[b.kind].run * (1 + (b.level - 1) * 0.6), 0)) *
            hours *
            m.wages,
        ) + h.upkeep(),
      power = money0(lift.reduce((a, l) => a + LIFTS[l.lift.kind].run, 0) * hours);
    s.cash -= wages + power;
    const list = (good: boolean): [string, number][] =>
      (Object.entries(this.whys) as [Why, { n: number; v: number }][])
        .filter(([k, w]) => GOOD.includes(k) === good && Math.abs(w.v) > 1)
        .sort((a, b) => Math.abs(b[1].v) - Math.abs(a[1].v))
        .slice(0, 3)
        .map(([k, w]) => [k, w.n]);
    let busiest = '',
      bn = 0;
    for (const [id, n] of this.passes)
      if (n > bn) {
        bn = n;
        busiest = h.run(id)?.name ?? '';
      }
    const T = s.totals;
    T.guests += guests;
    T.days++;
    T.joy += joy * guests;
    T.rides += this.rides;
    T.meals += this.meals;
    T.money += this.tickets + this.food + this.other;
    T.grew += this.grew;
    if (guests > T.best) {
      T.best = guests;
      T.bestDay = s.season * 100 + s.day;
    }
    if (this.evening) T.night++;
    return {
      day: s.day,
      season: s.season,
      guests,
      joy: Math.round(joy),
      hearts,
      tickets: this.tickets,
      food: this.food,
      other: this.other,
      wages,
      power,
      snow: nightCost,
      net: this.tickets + this.food + this.other - wages - power - nightCost,
      good: list(true),
      bad: list(false),
      tip: '',
      mix: KINDS.map((_, i) => this.arrivals.reduce((a, b) => a + (b.k.p.k === i ? 1 : 0), 0)),
      grew: this.grew,
      newcomers: this.newcomers,
      falls: this.falls,
      level: s.level,
      opened: [],
      notes: [],
      wx: this.wx,
      price: s.price,
      rides: this.rides,
      queue: this.queueN ? Math.round((this.queueWait / this.queueN) * 10) / 10 : 0,
      busiest,
      turned: this.turned,
      night: this.evening,
    };
  }
}
const T0 = (t: number): boolean => t < -4,
  money0 = (n: number): number => Math.round(n);
export type { Fork };
export { SKY };
