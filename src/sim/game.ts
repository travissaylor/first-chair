import {
  BUILDS,
  EVENTS,
  KINDS,
  LIFTS,
  LIFT_KINDS,
  SEASON,
  WEEK,
  WEEKS,
  eventOn,
  type BuildKind,
  type Kind,
  type LiftKind,
} from './catalog.ts';
import { Day, OPEN, type Input } from './day.ts';
import { FEATS } from './feats.ts';
import { Hill, money } from './hill.ts';
import { nextFind } from './finds.ts';
import { LETTER, LETTERS, type Fx } from './letters.ts';
import { HOME } from './peaks.ts';
import { CREW, CREW_BY, REG, REGULARS, ROLES, rankOf, type Role } from './people.ts';
import { FIRST, PARTS, TASK, TASKS, TOP, giftsAt, heartsFor, levelOf, type Part, type Task } from './progress.ts';
import { PERK, PERKS, TWIST, offers, shapeOf, type Offer } from './range.ts';
import { settle } from './pack.ts';
import { Rng, mix } from './rng.ts';
import { plain, zero, type HillState, type Mods, type Person, type Report, type Totals } from './state.ts';
import { Terrain } from './terrain.ts';
import { tipFor } from './tips.ts';
import { num } from './words.ts';

export interface RegState {
  beat: number;
  met: number;
  since: number;
  p: Person;
  came: number;
}
export interface Save {
  v: 1;
  seed: number;
  hills: HillState[];
  at: number;
  days: number;
  secs: number;
  phase: 'evening' | 'day' | 'summer';
  flags: Record<string, number>;
  sum: Totals;
  feats: Record<string, number>;
  crew: string[];
  crewDays: Record<string, number>;
  reg: Record<string, RegState>;
  task: Task | null;
  tasksDone: number;
  range: { open: boolean; n: number; offers: Offer[]; peaks: Offer[]; perks: Record<string, number>; choose: string[] };
  live: { inputs: Input[]; t: number } | null;
  paint: number[];
  tips: string[];
  seen: Record<string, number>;
  report: Report | null;
  /** What has happened and has not been read yet. */
  news?: News[];
  letter: string;
  letters: Record<string, number>;
  spells: { fx: Fx; until: number; from: string }[];
}
export interface News {
  kind: 'find' | 'star' | 'level' | 'part' | 'beat' | 'meet' | 'feat' | 'task' | 'season' | 'bank' | 'peak' | 'race';
  title: string;
  text: string;
  icon: string;
  who?: string;
  gift?: string;
  id?: string;
}
export interface Goal {
  tier: 'near' | 'mid' | 'dream';
  icon: string;
  text: string;
  have: number;
  want: number;
  line?: string;
  who?: string;
  go?: string;
  day?: boolean;
}
export interface Project {
  id: string;
  name: string;
  icon: string;
  line: string;
  mod: (m: Mods) => void;
}
/** One big job each summer. They last as long as the mountain does. */
export const PROJECTS: Project[] = [
  {
    id: 'drain',
    name: 'Dig ditches',
    icon: 'thaw',
    line: 'Melt runs off to the side. Spring lasts longer.',
    mod: (m) => {
      m.sun -= 0.35;
    },
  },
  {
    id: 'fence',
    name: 'Snow fences',
    icon: 'snowing',
    line: 'They catch what the wind brings. A fifth more snow stays.',
    mod: (m) => {
      m.snowfall *= 1.2;
    },
  },
  {
    id: 'fest',
    name: 'A summer fair',
    icon: 'party',
    line: 'Pies, goats and a raffle. A tenth more strangers all year.',
    mod: (m) => {
      m.reach *= 1.1;
    },
  },
  {
    id: 'oil',
    name: 'Overhaul the lifts',
    icon: 'gear',
    line: 'Every lift runs 6% faster.',
    mod: (m) => {
      m.speed *= 1.06;
    },
  },
  {
    id: 'herbs',
    name: 'A kitchen garden',
    icon: 'food',
    line: 'Everything on the menu earns 10% more.',
    mod: (m) => {
      m.food *= 1.1;
    },
  },
  {
    id: 'smooth',
    name: 'Move the boulders',
    icon: 'run',
    line: 'A sixth fewer falls, everywhere.',
    mod: (m) => {
      m.falls *= 0.84;
    },
  },
  {
    id: 'rail',
    name: 'Better waiting lines',
    icon: 'queue',
    line: 'Chairs come round 8% more often.',
    mod: (m) => {
      m.queue *= 1.08;
    },
  },
  {
    id: 'bed',
    name: 'Plant wild grass',
    icon: 'tree',
    line: 'Snow lies better on grass. Everyone loves the flowers. A tenth more hearts.',
    mod: (m) => {
      m.hearts *= 1.1;
    },
  },
];
export const PROJECT = Object.fromEntries(PROJECTS.map((p) => [p.id, p])) as Record<string, Project>;

/** The whole journey: every mountain, everyone who works or skis there, and what comes next. */
export class Game {
  hill!: Hill;
  day: Day | null = null;
  news: News[] = [];
  night: ReturnType<Hill['night']> | null = null;
  private snap = '';
  private lands = new Map<number, Terrain>();
  constructor(readonly save: Save) {
    this.news = save.news?.slice() ?? [];
    this.go(save.at);
    if (save.phase === 'day' && save.live) this.resume();
    else if (save.phase === 'day') save.phase = 'evening';
    this.tally();
    if (!save.task) this.nextTask();
  }
  static fresh(seed: number): Game {
    const s = Hill.start(0, 'First Chair', mix(seed, 1) % 1e6, 150),
      save: Save = {
        v: 1,
        seed,
        hills: [s],
        at: 0,
        days: 0,
        secs: 0,
        phase: 'evening',
        flags: {},
        sum: zero(),
        feats: {},
        crew: [],
        crewDays: {},
        reg: {},
        task: null,
        tasksDone: 0,
        range: { open: false, n: 0, offers: [], peaks: [], perks: {}, choose: [] },
        live: null,
        paint: [0],
        tips: [],
        seen: {},
        report: null,
        letter: '',
        letters: {},
        spells: [],
      };
    const t = new Terrain(HOME),
      a: [number, number] = [596, t.len - 214],
      b: [number, number] = [604, t.edge[0] - 316];
    s.lifts.push({ id: 1, kind: 'rope', a, b, open: true, born: 0, paid: 240, paint: 0 });
    s.builds.push({ id: 2, kind: 'cocoa', x: 730, y: t.len - 128, level: 1, opt: 1, born: 0, paid: 160 });
    s.next = 3;
    return new Game(save);
  }

  // ---- Where we are ----

  land(i: number): Terrain {
    let t = this.lands.get(i);
    if (!t) {
      const o = this.save.hills[i].peak ? this.save.range.peaks[this.save.hills[i].peak - 1] : null;
      t = new Terrain(o ? shapeOf(o) : HOME);
      if (this.lands.size > 2) this.lands.clear();
      this.lands.set(i, t);
    }
    return t;
  }
  go(i: number): void {
    this.save.at = i;
    this.hill = new Hill(this.save.hills[i], this.land(i), this.mods(this.save.hills[i]));
    this.save.report = this.save.hills[i].last;
  }
  get peak(): Offer | null {
    return this.hill.s.peak ? this.save.range.peaks[this.hill.s.peak - 1] : null;
  }
  has(id: string): boolean {
    return Math.max(this.hill.s.level, this.save.flags.known ?? 1) >= levelOf(id);
  }
  levels(): number {
    return this.hill.s.builds.reduce((a, b) => a + b.level - 1, 0);
  }
  /** How many people you can keep on. */
  places(): number {
    let n = 0;
    for (const r of Object.values(ROLES)) if (Math.max(this.hill.s.level, this.save.flags.known ?? 1) >= r.at) n++;
    return n;
  }
  mods(s: HillState): Mods {
    const m = plain(),
      o = s.peak ? this.save.range.peaks[s.peak - 1] : null,
      l = Math.max(s.level, this.save.flags.known ?? 1);
    if (o) for (const t of o.twists) TWIST[t]?.mod(m);
    for (const [id, n] of Object.entries(this.save.range.perks)) PERK[id]?.mod(m, n);
    for (const id of this.save.crew)
      CREW_BY[id]?.mod(m, Math.min(rankOf(this.save.crewDays[id] ?? 0), l >= levelOf('crew3') ? 3 : 2));
    for (const p of PROJECTS) if (s.flags[`p:${p.id}`]) p.mod(m);
    if (l >= levelOf('posters')) m.reach *= 1.12;
    if (l >= levelOf('film')) m.reach *= 1.14;
    if (l >= levelOf('bell')) m.bell = true;
    if (l >= levelOf('book')) m.reach *= 1.1;
    if (l >= levelOf('star40')) m.hearts *= 1.08;
    if (s.summer) {
      m.build *= 0.8;
    }
    for (const p of this.save.spells) this.spell(m, p.fx);
    return m;
  }
  private spell(m: Mods, f: Fx): void {
    m.reach *= f.reach ?? 1;
    m.learn *= f.learn ?? 1;
    m.love *= f.love ?? 1;
    m.falls *= f.falls ?? 1;
    m.guns *= f.guns ?? 1;
    m.fare *= f.fare ?? 1;
    m.speed *= f.speed ?? 1;
    if (f.draw) {
      m.draw = { ...m.draw };
      for (const [k, v] of Object.entries(f.draw) as [Kind, number][]) m.draw[k] = (m.draw[k] ?? 1) * v;
    }
  }
  /** Rules may have changed: somebody was hired, or a perk was learned. */
  refresh(): void {
    this.hill.mods = this.mods(this.hill.s);
    this.hill.version++;
  }
  tally(): void {
    const t = zero();
    for (const h of this.save.hills)
      for (const k of Object.keys(t) as (keyof Totals)[])
        t[k] = k === 'best' ? Math.max(t.best, h.totals.best) : k === 'bestDay' ? 0 : t[k] + h.totals[k];
    this.save.sum = t;
  }
  topToBottom(): boolean {
    const n = this.hill.net,
      top = this.hill.t.shape.parts.length - 1,
      seen = new Set<number>(),
      go = (h: number): boolean => {
        if (h === 0) return true;
        if (seen.has(h)) return false;
        seen.add(h);
        return n.routes[h].some((r) => go(r.to));
      };
    return n.hubs.some(
      (h) => h.id > 0 && h.top.some((l) => this.hill.t.part(...l.b) >= top) && (seen.clear(), go(h.id)),
    );
  }
  get part(): Part {
    return this.partAt(this.hill.s.parts - 1);
  }
  partAt(i: number): Part {
    if (!this.hill.s.peak) return PARTS[i];
    const o = this.peak!,
      far = o.twists.includes('far') ? 0.5 : 1,
      n = Math.round((60 + 55 * i) * far);
    return {
      cost: [0, 1800, 7500, 22000, 60000][i],
      ask: [
        { text: `Welcome ${n} people in one day`, have: (g) => [g.hill.s.totals.best, n] },
        { text: `Have ${3 + i * 2} runs`, have: (g) => [g.hill.s.runs.length, 3 + i * 2] },
      ],
      done: `${this.hill.t.shape.parts[i].name} is busy from first light.`,
      gift: [500, 1500, 4000, 9000, 20000][i],
    };
  }
  partDone(): boolean {
    return this.hill.s.done.includes(`part${this.hill.s.parts}`);
  }
  /** The way up can be bought once this part has found its feet. */
  canOpen(): { ok: boolean; cost: number; why: string; name: string } | null {
    const s = this.hill.s,
      next = this.hill.t.shape.parts[s.parts];
    if (!next) return null;
    const cost = money(this.partAt(s.parts).cost * (s.summer ? 0.85 : 1));
    return {
      ok: this.partDone() && s.cash >= cost,
      cost,
      name: next.name,
      why: !this.partDone() ? 'Finish what this part asks first' : s.cash < cost ? 'Not enough money yet' : '',
    };
  }
  openPart(): boolean {
    const o = this.canOpen();
    if (!o?.ok) return false;
    const s = this.hill.s;
    s.cash -= o.cost;
    s.parts++;
    this.hill.rewire();
    this.check(null);
    return true;
  }
  stars(): { text: string; have: number; want: number }[] {
    const o = this.peak;
    if (!o) return [];
    const all = this.hill.t.shape.parts.length,
      far = o.twists.includes('far') ? 0.5 : 1,
      n = Math.round((150 + 18 * Math.min(10, o.n)) * far),
      t = o.twists.map((id) => {
        const [a, b] = TWIST[id].star.have(this);
        return { text: TWIST[id].star.text, have: a, want: b };
      });
    return [
      ...t,
      { text: `Open all ${all} parts`, have: this.hill.s.parts, want: all },
      { text: `Welcome ${n} people in one day`, have: this.hill.s.totals.best, want: n },
    ];
  }

  // ---- The night before ----

  hasCrew(role: Role): boolean {
    return this.save.crew.some((c) => CREW_BY[c]?.role === role);
  }
  /** Whoever works here follows their standing orders. Anything without somebody to do it stays as it was. */
  autoPlan(): void {
    const h = this.hill,
      s = h.s,
      g = h.guess(1);
    s.snow = s.snow.filter((id) => h.run(id)?.guns);
    s.groom = s.groom.filter((id) => h.run(id));
    if (this.hasCrew('groom') && s.orders.groom !== 'hand') s.groom = this.pickGroom();
    if (this.hasCrew('snow') && s.orders.snow !== 'hand')
      s.snow = this.pickSnow(g ? g.temp : -5, g ? g.snow : 0, g?.sure ?? 0.5);
    if (this.hasCrew('tickets') && s.orders.fare !== 'hand' && g)
      s.price = Math.max(
        1,
        Math.round(h.fairAll(s.day, g) * { fair: 0.98, dear: 1.15, cheap: 0.72, hand: 1 }[s.orders.fare]),
      );
    const o = h.has('waffle');
    if (this.hasCrew('kitchen') && o) {
      const k = BUILDS.waffle.opts[o.opt].id;
      if ((s.flags[`w${k}`] ?? 0) >= 3) for (const b of s.builds) if (b.kind === 'waffle') b.opt = (b.opt + 1) % 3;
    }
  }
  pickGroom(): number[] {
    const h = this.hill,
      s = h.s,
      o = s.orders,
      list = s.runs.filter((r) => r.open && !(o.leave && h.net.geo.get(r.id)!.hard > 2 && h.cond(r).fresh > 8)),
      val = (r: (typeof list)[number]) => {
        const g = h.net.geo.get(r.id)!,
          c = h.cond(r);
        return (
          (o.groom === 'easy'
            ? (2.2 - g.hard) * 2
            : o.groom === 'steep'
              ? g.hard > 1.8 && g.hard < 3.4
                ? 2.4
                : 0
              : o.groom === 'worn'
                ? c.bumps * 3 + c.ice * 3
                : 1.2) +
          c.ice * 1.4 +
          c.bumps * (o.groom === 'busy' ? 1.6 : 0.5) +
          (1 - c.groomed) * 0.5
        );
      };
    return list
      .sort((a, b) => val(b) - val(a) || a.id - b.id)
      .slice(0, h.groomRoom())
      .map((r) => r.id);
  }
  pickSnow(temp: number, fall: number, sure: number): number[] {
    const h = this.hill,
      s = h.s,
      o = s.orders;
    if (!h.level('pump') || (o.wait && fall > 12 && sure > 0.55)) return [];
    if (!h.gunCold(Math.min(temp, h.wx[Math.max(0, s.day - 2)].temp) - 2) || (o.snow === 'cold' && temp > -7))
      return [];
    const goal = o.snow === 'deep' ? 60 : o.snow === 'cold' ? 46 : 26;
    let room = h.gunRoom();
    return s.runs
      .filter((r) => r.guns && r.open && h.cond(r).depth < goal)
      .sort((a, b) => h.cond(a).depth - h.cond(b).depth || a.id - b.id)
      .filter((r) => {
        const L = h.net.geo.get(r.id)!.len;
        if (room < L * 0.75) return false;
        room -= L;
        return true;
      })
      .map((r) => r.id);
  }
  /** What tonight's choices will cost. */
  tonight(): number {
    return (
      this.hill.nightCost(this.hill.s.snow) + this.hill.groomCost(this.hill.s.groom.slice(0, this.hill.groomRoom()))
    );
  }
  weekDue(): boolean {
    return this.has('week') && this.hill.s.day % 7 === 1 && this.hill.s.flags.weekAsked !== this.hill.stamp;
  }
  weekChoices(): typeof WEEKS {
    return WEEKS.filter(
      (w) =>
        (w.from ?? 0) < this.hill.s.parts &&
        (w.id !== 'jam' || this.hill.has('park')) &&
        (w.id !== 'guns' || this.hill.has('pump')) &&
        (w.id !== 'learn' || this.hill.has('school')),
    );
  }
  setWeek(id: string): void {
    const s = this.hill.s;
    s.week = id;
    s.weekPast.push(id);
    if (s.weekPast.length > 6) s.weekPast.shift();
    s.flags.weekAsked = this.hill.stamp;
    this.applyWeek();
  }
  private applyWeek(): void {
    this.refresh();
    const w = WEEK[this.hill.s.week];
    if (w?.snow) this.hill.mods.guns *= w.snow;
    if (w?.groom) this.hill.mods.groom += w.groom;
  }
  ready(): string {
    const h = this.hill;
    if (h.s.summer) return '';
    if (!h.s.runs.length) return 'Draw a run first';
    if (!h.s.lifts.some((l) => l.open && h.net.usable(l))) return 'No lift has a run to come down';
    return '';
  }

  // ---- The day ----

  openDay(): boolean {
    if (this.day || this.ready()) return false;
    this.tidy();
    this.snap = this.shot();
    this.save.phase = 'day';
    this.save.live = { inputs: [], t: 0 };
    this.begin();
    return true;
  }
  private begin(): void {
    this.applyWeek();
    this.night = this.hill.night();
    this.hill.s.cash -= this.night.cost;
    this.day = new Day(this.hill, { regulars: this.visitors() });
    this.hill.version++;
  }
  private visitors(): { id: string; p: Person }[] {
    const r = this.hill.rng(5);
    return REGULARS.filter((x) => this.save.reg[x.id] && r.next() < (this.hill.s.peak ? 0.35 : 0.72)).map((x) => ({
      id: x.id,
      p: this.save.reg[x.id].p,
    }));
  }
  act(a: string, v = 0): boolean {
    if (!this.day) return false;
    const ok = this.day.act(a, v);
    this.tally();
    return ok;
  }
  private shot(): string {
    return JSON.stringify({ hill: this.hill.s, reg: this.save.reg });
  }
  /** Plays a saved day again up to where it stopped. */
  private resume(): void {
    const live = this.save.live!;
    this.snap = this.shot();
    const inputs = live.inputs.slice(),
      T = live.t;
    this.begin();
    let i = 0;
    while (this.day!.t < T && !this.day!.over) {
      while (i < inputs.length && inputs[i].t <= this.day!.t) {
        this.day!.act(inputs[i].a, inputs[i].v);
        i++;
      }
      this.day!.step();
    }
    while (i < inputs.length) {
      this.day!.act(inputs[i].a, inputs[i].v);
      i++;
    }
  }
  /** Snow, pools and history are kept from growing without end. */
  private tidy(): void {
    const s = this.hill.s;
    if (s.pool.length > 1000) {
      s.pool.sort((a, b) => b.lo - a.lo || a.s - b.s);
      s.pool.length = 1000;
    }
    if (s.history.length > 60) s.history.splice(0, s.history.length - 60);
    s.cash = Math.round(s.cash);
    settle(s);
  }
  /** The books are closed, the valley talks, and everything that was earned arrives. */
  closeDay(): Report {
    const d = this.day!,
      h = this.hill,
      s = h.s,
      F = this.save.flags,
      hf = s.flags,
      r = d.settle(this.night?.cost ?? 0),
      wx = r.wx,
      top = (o: Record<string, number>, k: string, v: number) => {
        if (v > (o[k] ?? 0)) o[k] = v;
      },
      add = (o: Record<string, number>, k: string, v = 1) => {
        o[k] = (o[k] ?? 0) + v;
      };
    const crew = Math.round(
      this.save.crew.reduce((a, c) => a + CREW_BY[c].wage, 0) * (0.55 + s.parts * 0.45) * h.mods.wages,
    );
    s.cash -= crew;
    r.wages += crew;
    r.net -= crew;
    for (const c of this.save.crew) add(this.save.crewDays, c);
    // Records, some for this mountain and some for good.
    top(F, 'joybest', r.guests >= 15 ? r.joy : 0);
    top(hf, 'joybest', r.guests >= 15 ? r.joy : 0);
    top(F, 'daybest', r.net);
    top(F, 'guestbest', r.guests);
    if (wx.sky === 'fog') add(F, 'fogdays');
    if (this.night?.groomed) add(F, 'groomed', this.night.groomed);
    top(F, 'groomnight', this.night?.groomed ?? 0);
    if (this.night && this.night.made > 0) {
      add(hf, 'gunnights');
      add(F, 'gunnights');
    }
    if (!s.runs.some((x) => h.bare(x))) hf.nobare = (hf.nobare ?? 0) + 1;
    else hf.nobare = 0;
    if (wx.wind > 6) top(hf, 'windrides', r.rides);
    add(hf, 'freshfed', d.whys.fresh?.n ?? 0);
    if (wx.sky === 'clear') top(hf, 'clearday', r.net);
    if (r.guests >= 120 && r.queue < 8) hf.smoothboat = 1;
    if (this.topToBottom()) F.topbottom = 1;
    if (d.race?.over) {
      for (const o of [F, hf]) top(o, 'racebest', d.race.mark);
      if (h.opt('race') === 'cup') top(F, 'cupbest', d.race.mark);
      add(F, 'races');
    }
    if (hf.paradeDay !== undefined) delete hf.paradeDay;
    const pm = d.log.find((l) => l.id === 'paradeover')?.v;
    if (pm) {
      add(F, 'parades');
      top(F, 'paradeBest', pm);
    }
    if (eventOn(s.day).id === 'party') top(F, 'partybest', r.guests);
    const cleared = d.log.filter((l) => l.id === 'cleared').length;
    if (cleared) add(F, 'cleared', cleared);
    if (r.guests >= 40 && r.falls === 0) F.nofalls = 1;
    top(F, 'mostfalls', r.falls);
    top(F, 'kinds', r.mix.filter((n) => n > 0).length);
    if (r.guests >= 220 && r.queue < 5) F.noqueue = 1;
    if (r.net > 0) add(F, 'streak');
    else F.streak = 0;
    top(F, 'streakbest', F.streak);
    if (wx.sky === 'storm' && r.joy >= 58 && r.guests >= 20) add(F, 'stormjoy');
    if (s.price <= 1 && r.guests >= 20) F.nearlyfree = 1;
    if (s.price > h.fairAll(s.day, wx) * 1.2 && r.joy >= 60) F.dearjoy = 1;
    if (!d.inputs.length) add(F, 'handsoff');
    if (r.guests && !d.wx.snow && this.night?.made && r.joy > 60) add(F, 'gunjoy');
    if (r.night) add(F, 'nights');
    const guess = hf.guess;
    if (guess !== undefined && h.has('pump')) {
      if ((guess > 5 && wx.snow > 5) || (guess <= 5 && wx.snow <= 5 && !!this.night?.made)) add(F, 'reads');
    }
    delete hf.guess;
    for (const o of BUILDS.waffle.opts) {
      const k = `w${o.id}`;
      if (h.opt('waffle') === o.id) add(hf, k);
      else hf[k] = Math.max(0, (hf[k] ?? 0) - 1);
    }
    this.hearts(r);
    this.bank(r);
    r.tip = '';
    const tip = tipFor(this, r, d);
    r.tip = tip.text;
    r.tipGo = tip.go;
    this.save.tips.push(tip.id);
    if (this.save.tips.length > 4) this.save.tips.shift();
    s.last = r;
    s.history.push({ g: r.guests, n: r.net, j: r.joy });
    s.shut = [];
    for (const x of d.sk) if (x.regular && this.save.reg[x.regular]) this.save.reg[x.regular].came++;
    const fresh = this.news.length;
    this.save.days++;
    s.days++;
    this.save.spells = this.save.spells.filter((p) => p.until > this.save.days);
    this.day = null;
    this.night = null;
    this.save.live = null;
    this.snap = '';
    this.save.phase = 'evening';
    this.save.report = r;
    this.tally();
    this.check(r);
    this.jobs(r);
    this.post(
      this.news.slice(fresh).every((n) => n.kind === 'task' || (s.peak > 0 && n.kind === 'level')) &&
        (s.peak > 0 || !r.opened.length),
    );
    if (s.day >= SEASON) this.endSeason();
    else s.day++;
    this.applyWeek();
    this.autoPlan();
    this.tidy();
    h.version++;
    return r;
  }
  private hearts(r: Report): void {
    const s = this.hill.s,
      was = s.level;
    s.hearts += r.hearts;
    while (s.level < TOP && s.hearts >= heartsFor(s.level + 1) && s.level < was + (was < 6 ? 2 : 1)) {
      s.level++;
      for (const g of giftsAt(s.level)) {
        r.opened.push(g.id);
        if (!s.peak) this.news.push({ kind: 'level', title: g.name, text: g.line, icon: g.icon, id: g.id });
      }
    }
    r.level = s.level;
    if (!s.peak) this.save.flags.known = Math.max(this.save.flags.known ?? 1, s.level);
    if (s.level > was)
      for (const p of [0, 1, 2, 3, 4, 5, 6, 7])
        if (s.level >= [1, 24, 24, 27, 30, 33, 38, 41][p] && !this.save.paint.includes(p)) this.save.paint.push(p);
  }
  /** Going broke costs something, but there is always tomorrow. */
  private bank(r: Report): void {
    const s = this.hill.s;
    if (s.debt > 0 && r.net > 0) {
      const pay = Math.min(s.debt, Math.max(1, Math.round(r.net * 0.2)), Math.max(0, s.cash));
      s.debt -= pay;
      s.cash -= pay;
      if (pay) r.notes.push(`Paid $${num(pay)} back to the bank`);
      if (s.debt <= 0) this.save.flags.repaid = 1;
      if (s.debt <= 0)
        this.news.push({
          kind: 'bank',
          title: 'All paid back',
          text: 'The bank sends a card with a drawing of a goat.',
          icon: 'coin',
        });
    }
    if (s.cash < 0) {
      const owe = Math.round(-s.cash * 1.1) + 20;
      s.debt += owe;
      s.cash = 20;
      s.hearts = Math.max(0, Math.round(s.hearts * 0.995));
      this.news.push({
        kind: 'bank',
        title: 'The bank stepped in',
        text: `You ran out of money, so the valley bank paid the bills. A fifth of what you clear goes back to them until $${num(s.debt)} is repaid.`,
        icon: 'coin',
      });
    }
  }
  loan(): number {
    const s = this.hill.s;
    return s.debt > 0 ? 0 : money(120 + 70 * Math.pow(s.level, 1.45));
  }
  borrow(): boolean {
    const n = this.loan(),
      s = this.hill.s;
    if (!n) return false;
    s.cash += n;
    s.debt = Math.round(n * 1.1);
    return true;
  }

  // ---- Everything that notices what you have done ----

  /** The post comes on evenings when nothing else has happened, and never twice in three days. */
  private post(quiet: boolean): void {
    const S = this.save;
    if (S.letter || !quiet || S.days < 6 || S.days < (S.flags.lastPost ?? 0) + (this.hill.s.peak ? 2 : 3)) return;
    const list = LETTERS.filter((l) => S.letters[l.id] === undefined && (!l.can || l.can(this)));
    if (!list.length) return;
    S.letter = new Rng(mix(S.seed, S.days, 83)).pick(list).id;
    S.flags.lastPost = S.days;
  }
  /** What an answer is worth in money and hearts, before it is given. */
  worth(f: Fx): { cash: number; hearts: number } {
    const H = this.hill.s.history.slice(-4),
      n = Math.max(60, H.reduce((a, b) => a + b.n, 0) / Math.max(1, H.length));
    return {
      cash: money(Math.abs(n * (f.cash ?? 0))) * Math.sign(f.cash ?? 0),
      hearts: Math.round((8 + this.hill.s.level * 1.7) * (f.hearts ?? 0)),
    };
  }
  answer(yes: boolean): string {
    const S = this.save,
      l = LETTER[S.letter];
    if (!l) return '';
    const c = yes ? l.a : l.b,
      w = this.worth(c.fx),
      s = this.hill.s;
    s.cash = Math.max(0, s.cash + w.cash);
    s.hearts += w.hearts;
    if (c.fx.days) S.spells.push({ fx: c.fx, until: S.days + c.fx.days, from: l.id });
    S.letters[l.id] = yes ? 1 : 2;
    S.letter = '';
    S.flags.letters = (S.flags.letters ?? 0) + 1;
    this.applyWeek();
    return c.then;
  }

  give(cash = 0, hearts = 0): void {
    const s = this.hill.s,
      k = 1 + (s.parts - 1) * 0.35;
    s.cash += Math.round(cash * (cash > 200 ? 1 : k));
    s.hearts += hearts;
  }
  check(r: Report | null): void {
    const s = this.hill.s,
      m = this.part;
    if (
      s.parts <= this.hill.t.shape.parts.length &&
      !this.partDone() &&
      m.ask.every((a) => {
        const [x, y] = a.have(this);
        return x >= y;
      })
    ) {
      s.done.push(`part${s.parts}`);
      s.cash += m.gift;
      const last = s.parts === this.hill.t.shape.parts.length,
        next = this.hill.t.shape.parts[s.parts];
      this.news.push({
        kind: 'part',
        title: last
          ? `${this.hill.t.shape.parts[s.parts - 1].name} is yours`
          : `${this.hill.t.shape.parts[s.parts - 1].name}, done`,
        text: m.done,
        icon: 'peak',
        gift: last ? `$${num(m.gift)}` : `$${num(m.gift)}, and the way to ${next.name}`,
      });
      if (last && !s.peak) this.openRange();
    }
    if (s.peak) {
      this.stars().forEach((x, i) => {
        if (x.have < x.want || s.flags[`star${i}`]) return;
        s.flags[`star${i}`] = 1;
        const w = this.worth({ cash: 0.8, hearts: 0.8 });
        s.cash += w.cash;
        s.hearts += w.hearts;
        this.news.push({
          kind: 'star',
          title: 'A star',
          text: x.text,
          icon: 'star',
          gift: `$${num(w.cash)} and ${w.hearts} hearts`,
        });
      });
      const f = r ? nextFind(this) : null;
      if (f) {
        const w = this.worth(f);
        s.cash += w.cash;
        s.hearts += w.hearts;
        this.news.push({
          kind: 'find',
          id: f.id,
          title: f.name,
          text: f.text,
          icon: 'eye',
          gift: [w.cash ? `$${num(w.cash)}` : '', w.hearts ? `${w.hearts} hearts` : ''].filter(Boolean).join(' and '),
        });
      }
    }
    if (s.peak && !s.stars && this.stars().every((x) => x.have >= x.want)) {
      s.stars = 1;
      this.save.flags.peaks = (this.save.flags.peaks ?? 0) + 1;
      this.news.push({
        kind: 'peak',
        title: `${s.name} is finished`,
        text: 'You have learned something here that you will use everywhere. Three more peaks have sent word.',
        icon: 'peak',
      });
      this.chooseSoon();
      this.save.range.offers = offers(
        this.save.seed,
        ++this.save.range.n,
        this.save.range.peaks.flatMap((p) => p.twists),
      );
    }
    if (r) this.regulars(r);
    this.feats(r);
  }
  private regulars(r: Report): void {
    const S = this.save,
      order = REGULARS.slice().sort((a, b) => (S.reg[a.id]?.since ?? 0) - (S.reg[b.id]?.since ?? 0));
    let told = false;
    for (const q of order) {
      if (told) break;
      const st = S.reg[q.id],
        b = q.beats[st?.beat ?? 0];
      if (!st || !b || S.days - st.since < 2) continue;
      const [a, w] = b.need(this, r);
      if (a < w) continue;
      told = true;
      st.beat++;
      st.since = S.days;
      st.p.lo = Math.min(1, st.p.lo + 0.15);
      if (b.gift) {
        this.give(b.gift.cash ?? 0, b.gift.hearts ?? 0);
        if (b.gift.flag) S.flags[b.gift.flag] = 1;
      }
      S.flags.beats = (S.flags.beats ?? 0) + 1;
      if (st.beat >= q.beats.length) S.flags.stories = (S.flags.stories ?? 0) + 1;
      this.news.push({
        kind: 'beat',
        who: q.id,
        title: q.name,
        text: b.then,
        icon: 'heart',
        gift: [b.gift?.cash ? `$${num(b.gift.cash)}` : '', b.gift?.hearts ? `${b.gift.hearts} hearts` : '']
          .filter(Boolean)
          .join(' and '),
      });
    }
    const next = REGULARS.find((q) => {
      if (S.reg[q.id]) return false;
      const [a, w] = q.from(this, r);
      return a >= w;
    });
    if (next && !told && S.days >= (S.flags.lastMet ?? -9) + 2) {
      S.flags.lastMet = S.days;
      S.reg[next.id] = {
        beat: 0,
        met: S.days,
        since: S.days - 1,
        p: {
          s: mix(S.seed, 77, next.id.length * 31 + next.id.charCodeAt(0) * 7 + next.id.charCodeAt(1)),
          k: KINDS.indexOf(next.kind),
          sk: next.sk,
          lo: 0.5,
          v: 1,
        },
        came: 0,
      };
      this.news.push({
        kind: 'meet',
        who: next.id,
        title: next.name,
        text: next.beats[0].ask,
        icon: 'people',
        gift: next.line,
      });
    }
  }
  feats(r: Report | null): void {
    let n = 0;
    for (const f of FEATS)
      if (!this.save.feats[f.id] && n < 2) {
        const [a, w] = f.need(this, r);
        if (a >= w) {
          n++;
          this.save.feats[f.id] = this.save.days + 1;
          this.news.push({ kind: 'feat', title: f.name, text: f.line, icon: f.icon, id: f.id, gift: f.leaves });
        }
      }
  }
  checkTask(r: Report | null): boolean {
    const t = this.save.task;
    if (!t) return false;
    const k = TASK[t.id],
      v = k.have(this, r);
    if (v < t.want) return false;
    const s = this.hill.s,
      cash = money((14 + 5 * Math.pow(s.level, 1.55)) * (this.save.tasksDone < 6 ? 1.8 : 1)),
      hearts = Math.round(4 + s.level * 1.6);
    s.cash += cash;
    s.hearts += hearts;
    this.save.tasksDone++;
    this.news.push({
      kind: 'task',
      title: k.text(t.want, this),
      text: '',
      icon: k.icon,
      gift: `$${num(cash)} and ${hearts} hearts`,
    });
    this.nextTask();
    return true;
  }
  /** A job nobody managed in five days makes way for another. */
  private jobs(r: Report): void {
    let n = 0;
    while (n++ < 3 && this.checkTask(n === 1 ? r : null));
    const t = this.save.task;
    if (t && this.save.days - t.day >= 5 && this.save.tasksDone >= FIRST.length) this.nextTask();
    if (!t) this.nextTask();
  }
  nextTask(): void {
    const S = this.save,
      i = S.tasksDone,
      first = !this.hill.s.peak ? FIRST[i] : undefined;
    this.tally();
    if (first && !(TASK[first.id].keep && TASK[first.id].have(this, null) >= first.want)) {
      S.task = { ...first, base: 0, day: S.days };
      return;
    }
    if (first) {
      S.tasksDone++;
      return this.nextTask();
    }
    const r = new Rng(mix(S.seed, i, S.days, 31)),
      old = S.task?.id,
      list = TASKS.filter((t) => t.id !== old && t.id !== (S.flags.oldtask as unknown))
        .map((t) => ({ t, n: t.can(this) }))
        .filter((x) => x.n > 0 && (!x.t.keep || x.t.weight(this) > 0)),
      k = r.weighted(list.map((x) => x.t.weight(this))),
      p = list[Math.max(0, k)];
    if (!p) {
      S.task = null;
      return;
    }
    const have = p.t.keep ? p.t.have(this, null) : 0;
    S.task = {
      id: p.t.id,
      base: have,
      want:
        p.t.keep && p.n <= have + 0
          ? have + p.n
          : p.t.id === 'saved' || p.t.id === 'groom' || p.t.id === 'guns' || p.t.id === 'lessons' || p.t.id === 'talk'
            ? have + p.n
            : p.n,
      day: S.days,
    };
  }
  /** Changes a small job that does not appeal. */
  swapTask(): void {
    if (this.save.tasksDone >= FIRST.length) {
      this.save.tasksDone++;
      this.nextTask();
    }
  }
  /** Three things in view: one for now, one for this stretch, and one to dream about. */
  goals(): Goal[] {
    const out: Goal[] = [],
      s = this.hill.s,
      t = this.save.task;
    this.tally();
    if (t) {
      const k = TASK[t.id],
        v = k.keep ? k.have(this, null) : 0;
      out.push({
        tier: 'near',
        icon: k.icon,
        text: k.text(t.want, this),
        have: Math.min(v, t.want),
        want: t.want,
        go: k.go,
        day: !k.keep,
      });
    }
    const mids: Goal[] = [];
    if (!this.partDone())
      for (const a of this.part.ask) {
        const [x, w] = a.have(this);
        if (x < w)
          mids.push({
            tier: 'mid',
            icon: 'peak',
            text: a.text,
            have: x,
            want: w,
            line: `For ${this.hill.t.shape.parts[s.parts - 1].name}`,
          });
      }
    else {
      const o = this.canOpen();
      if (o)
        mids.push({
          tier: 'mid',
          icon: 'peak',
          text: `Open ${o.name}`,
          have: Math.min(s.cash, o.cost),
          want: o.cost,
          go: 'part',
        });
    }
    for (const x of this.stars())
      if (x.have < x.want) mids.push({ tier: 'mid', icon: 'star', text: x.text, have: x.have, want: x.want });
    for (const q of REGULARS) {
      const st = this.save.reg[q.id],
        b = q.beats[st?.beat ?? 99];
      if (st && b) {
        const [x, w] = b.need(this, s.last);
        if (x < w)
          mids.push({ tier: 'mid', icon: 'heart', text: b.goal, have: x, want: w, line: `For ${q.name}`, who: q.id });
      }
    }
    mids.sort(
      (a, b) => b.have / b.want + (b.icon === 'peak' ? 0.35 : 0) - a.have / a.want - (a.icon === 'peak' ? 0.35 : 0),
    );
    if (mids[0]) out.push(mids[0]);
    const n = this.hill.t.shape.parts.length,
      dream: Goal =
        s.parts < n
          ? {
              tier: 'dream',
              icon: 'peak',
              text:
                s.parts + 1 < n && this.partDone()
                  ? `Reach ${this.hill.t.shape.parts[n - 1].name}`
                  : `Open ${this.hill.t.shape.parts[Math.min(n - 1, s.parts + (this.partDone() ? 0 : 0))].name}`,
              have: s.parts,
              want: n,
              go: 'part',
            }
          : !this.save.range.open
            ? {
                tier: 'dream',
                icon: 'map',
                text: 'See what lies behind the Summit',
                have: PARTS[4].ask.filter((a) => {
                  const [x, w] = a.have(this);
                  return x >= w;
                }).length,
                want: 3,
              }
            : {
                tier: 'dream',
                icon: 'map',
                text: s.peak && !s.stars ? `Finish ${s.name}` : 'Choose the next peak',
                have: this.stars().filter((x) => x.have >= x.want).length,
                want: Math.max(1, this.stars().length),
                go: 'map',
              };
    out.push(dream);
    return out;
  }
  asks(): Goal[] {
    return REGULARS.flatMap((q) => {
      const st = this.save.reg[q.id],
        b = q.beats[st?.beat ?? 99];
      if (!st || !b) return [];
      const [x, w] = b.need(this, this.hill.s.last);
      return [
        { tier: 'mid' as const, icon: 'heart', text: b.goal, have: Math.min(x, w), want: w, who: q.id, line: b.ask },
      ];
    });
  }

  // ---- Seasons ----

  private endSeason(): void {
    const s = this.hill.s,
      H = s.history.slice(-SEASON),
      g = H.reduce((a, b) => a + b.g, 0);
    s.summer = true;
    this.save.phase = 'summer';
    this.save.flags.seasons = (this.save.flags.seasons ?? 0) + 1;
    s.flags.seasonGuests = g;
    s.flags.seasonNet = H.reduce((a, b) => a + b.n, 0);
    this.news.push({
      kind: 'season',
      title: `Season ${s.season} is over`,
      text: `${num(g)} people came. The snow is going, and the hill turns green. Everything costs a fifth less to build until it snows again.`,
      icon: 'sun',
    });
    this.refresh();
  }
  /** Three ideas for the summer, never one you have already done. */
  projects(): Project[] {
    const s = this.hill.s,
      left = PROJECTS.filter((p) => !s.flags[`p:${p.id}`]),
      r = new Rng(mix(s.seed, s.season, 61)),
      out: Project[] = [];
    while (out.length < 3 && left.length) out.push(...left.splice(r.int(left.length), 1));
    return out;
  }
  projectCost(): number {
    return money(180 * Math.pow(this.hill.s.level, 1.25) * 0.8);
  }
  doProject(id: string): boolean {
    const s = this.hill.s,
      c = this.projectCost();
    if (!s.summer || s.flags.projectDone === s.season || s.cash < c || !PROJECT[id]) return false;
    s.cash -= c;
    s.flags[`p:${id}`] = 1;
    s.flags.projectDone = s.season;
    this.save.flags.projects = (this.save.flags.projects ?? 0) + 1;
    this.refresh();
    return true;
  }
  startSeason(): void {
    const s = this.hill.s;
    if (!s.summer) return;
    s.summer = false;
    s.season++;
    s.day = 1;
    s.cover = 20 + this.hill.mods.start;
    s.week = '';
    this.save.phase = 'evening';
    const pass = this.has('pass') ? Math.round(s.pool.filter((p) => p.lo > 0.5).length * (3 + s.parts * 2.2)) : 0;
    s.cash += pass;
    if (pass)
      this.news.push({
        kind: 'season',
        title: 'Season passes',
        text: `The regulars bought theirs early, and paid you $${num(pass)}.`,
        icon: 'tag',
      });
    for (const p of s.pool) {
      p.lo = Math.round(p.lo * 0.94 * 100) / 100;
      if (p.sk > 0.5) p.sk = Math.round((p.sk - 0.05) * 100) / 100;
    }
    for (const r of s.runs) {
      const n = r.snow.d.length,
        a = (v: number) => Array.from({ length: n }, () => v);
      r.snow = { d: a(Math.max(8, s.cover * 0.9)), f: a(0), b: a(0), i: a(0), s: a(0), g: a(0) };
    }
    this.hill = new Hill(s, this.hill.t, this.mods(s));
    this.applyWeek();
    this.autoPlan();
  }

  // ---- Crew ----

  hire(id: string): boolean {
    const c = CREW_BY[id];
    if (!c || this.save.crew.includes(id) || Math.max(this.hill.s.level, this.save.flags.known ?? 1) < ROLES[c.role].at)
      return false;
    this.save.crew = this.save.crew.filter((x) => CREW_BY[x].role !== c.role);
    this.save.crew.push(id);
    const o = this.hill.s.orders;
    if (c.role === 'groom' && o.groom === 'hand') o.groom = 'busy';
    if (c.role === 'snow' && o.snow === 'hand') o.snow = 'thin';
    if (c.role === 'tickets' && o.fare === 'hand') o.fare = 'fair';
    this.applyWeek();
    this.autoPlan();
    return true;
  }
  fire(id: string): void {
    this.save.crew = this.save.crew.filter((x) => x !== id);
    this.applyWeek();
  }

  // ---- The range ----

  private openRange(): void {
    const R = this.save.range;
    if (R.open) return;
    R.open = true;
    R.offers = offers(this.save.seed, 0, []);
    R.n = 0;
    this.chooseSoon();
    this.news.push({
      kind: 'peak',
      title: 'There is more',
      text: 'From the Summit you can see them all, one behind the other, white and empty as far as there is to see. Nobody runs a single lift out there.',
      icon: 'map',
    });
  }
  private chooseSoon(): void {
    const R = this.save.range,
      r = new Rng(mix(this.save.seed, R.n, 407)),
      left = PERKS.filter((p) => (R.perks[p.id] ?? 0) < p.max),
      out: string[] = [];
    while (out.length < 3 && left.length) out.push(left.splice(r.int(left.length), 1)[0].id);
    R.choose = out;
  }
  learn(id: string): boolean {
    const R = this.save.range;
    if (!R.choose.includes(id)) return false;
    R.perks[id] = (R.perks[id] ?? 0) + 1;
    R.choose = [];
    this.applyWeek();
    return true;
  }
  /** Found a new mountain. The old ones stay exactly as you left them. */
  found(i: number): boolean {
    const R = this.save.range,
      o = R.offers[i];
    if (!o || this.day) return false;
    this.rest();
    R.peaks.push(o);
    R.offers = R.offers.filter((_, j) => j !== i);
    const s = Hill.start(R.peaks.length, o.name, o.seed, o.fund);
    s.flags.paint = this.hill.s.flags.paint ?? 0;
    this.save.hills.push(s);
    this.go(this.save.hills.length - 1);
    s.cover = 24 + this.hill.mods.start;
    this.save.phase = 'evening';
    this.save.task = null;
    this.nextTask();
    this.applyWeek();
    return true;
  }
  travel(i: number): boolean {
    if (this.day || !this.save.hills[i] || i === this.save.at) return false;
    this.rest();
    this.go(i);
    this.save.phase = this.hill.s.summer ? 'summer' : 'evening';
    this.save.task = null;
    this.nextTask();
    this.applyWeek();
    this.autoPlan();
    return true;
  }
  private rest(): void {
    const s = this.hill.s;
    this.tidy();
    if (s.pool.length > 160) {
      s.pool.sort((a, b) => b.lo - a.lo || a.s - b.s);
      s.pool.length = 160;
    }
  }

  // ---- Taking it back ----

  /** Everything a purchase can change, so the last one can be undone for its full price. */
  mark(): string {
    const S = this.save;
    return JSON.stringify({
      hill: this.hill.s,
      save: {
        task: S.task,
        tasksDone: S.tasksDone,
        flags: S.flags,
        crew: S.crew,
        crewDays: S.crewDays,
        feats: S.feats,
      },
    });
  }
  restore(text: string): void {
    const { hill, save } = JSON.parse(text) as { hill: HillState; save: Partial<Save> };
    this.save.hills[this.save.at] = hill;
    Object.assign(this.save, save);
    this.go(this.save.at);
    this.applyWeek();
    this.tally();
  }
  /** Trades a lift for another kind on the same line. */
  swapCost(id: number, kind: LiftKind): number {
    const h = this.hill,
      l = h.lift(id);
    if (!l) return 0;
    const k = LIFTS[kind],
      len = Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1]);
    return Math.max(
      0,
      money(
        (k.cost + k.per * len) *
          h.crowding(h.s.lifts.filter((x) => x.kind === kind).length, 1, 0.3) *
          h.mods.lift *
          h.mods.build,
      ) - h.refund(l),
    );
  }
  swaps(id: number): { kind: LiftKind; cost: number; why: string }[] {
    const h = this.hill,
      l = h.lift(id);
    if (!l) return [];
    const len = Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1]),
      at = LIFTS[l.kind].cost;
    return LIFT_KINDS.filter((k) => this.has(k) && LIFTS[k].cost > at).map((kind) => {
      const c = this.swapCost(id, kind);
      return {
        kind,
        cost: c,
        why:
          len > LIFTS[kind].max
            ? 'Too far for it'
            : len < LIFTS[kind].min
              ? 'Too short for it'
              : h.s.cash < c
                ? 'Not enough money yet'
                : '',
      };
    });
  }
  swapLift(id: number, kind: LiftKind): boolean {
    const h = this.hill,
      l = h.lift(id),
      o = this.swaps(id).find((x) => x.kind === kind);
    if (!l || !o || o.why) return false;
    h.s.cash -= o.cost;
    l.paid += o.cost;
    l.kind = kind;
    h.rewire();
    return true;
  }

  // ---- For the saved file ----

  /** What to write down now. In the middle of a day that is the morning, and what was done since. */
  pack(): Save {
    const S = this.save;
    if (this.day && this.snap) {
      const hills = S.hills.slice();
      const { hill, reg } = JSON.parse(this.snap) as { hill: HillState; reg: Save['reg'] };
      hills[S.at] = hill;
      return { ...S, hills, reg, news: this.news.slice(), live: { inputs: this.day.inputs.slice(), t: this.day.t } };
    }
    return { ...S, news: this.news.slice() };
  }
}
export { BUILDS, EVENTS, LIFTS, OPEN, REG, CREW, type BuildKind, type LiftKind };
