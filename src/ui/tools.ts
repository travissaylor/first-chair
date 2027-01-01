import { BUILDS, GRADES, LIFTS, type BuildKind, type LiftKind } from '../sim/catalog.ts';
import type { RunQuote } from '../sim/hill.ts';
import { HALVES, nearest } from '../sim/layout.ts';
import { clamp, type Pt } from '../sim/terrain.ts';
import { GRIP, type View } from '../render/scene.ts';
import type { App } from './app.ts';
import { btn, cash, h, ic, type Kid } from './dom.ts';

/** What the player is doing with the mountain. While one is active, a finger belongs either to the tool or to the view, never to both. */
export interface Tool {
  id: string;
  title: string;
  /** Does this finger belong to the tool? If not, it moves the view. */
  grab(x: number, y: number): boolean;
  drag(x: number, y: number): void;
  drop(): void;
  tap(x: number, y: number): void;
  show(v: View): void;
  card(): Kid;
  bar(): Kid;
  can(): boolean;
  confirm(): void;
}
export const GRADE_ICON = ['easy', 'middling', 'hard', 'fierce'],
  GRADE_COLOR = ['#2f9e55', '#2f6fc0', '#2a2e45', '#b3263b'];
const far = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const bottom = (app: App, ok: boolean, label: string, price: number, ...middle: Kid[]): Kid => [
  btn('round.no', 'Cancel', () => app.setTool(null), ic('close', 26)),
  h('div.mid', null, ...middle),
  btn(
    `go.buy${ok ? '' : ' off'}`,
    price < 0 ? label : `${label} for ${cash(price)}`,
    () => app.confirmTool(),
    ic('check', 24),
    price < 0 ? null : h('span', null, price ? cash(price) : 'Free'),
  ),
];

/** Drawing a run: put a finger on a ring, and draw the way down. */
export class RunTool implements Tool {
  id = 'run';
  title = 'Draw a way down';
  raw: Pt[] = [];
  width = 1;
  q: RunQuote | null = null;
  busy = false;
  private lift = 0;
  private ox = 0;
  private from: Pt = [0, 0];
  private low = 0;
  stuck = 0;
  private began = 0;
  constructor(readonly app: App) {
    this.width = app.runWidth;
  }
  private get hill() {
    return this.app.game.hill;
  }
  starts(): Pt[] {
    return this.hill.s.lifts.map((l) => l.b);
  }
  grab(x: number, y: number): boolean {
    const s = this.app.scene,
      tip = this.raw.at(-1);
    if (tip && this.raw.length > 1) {
      const p = s.toScreen(...tip),
        grip = Math.hypot(x - p[0], y - p[1] - GRIP),
        on = Math.hypot(x - p[0], y - p[1]);
      if (grip < 40 || on < 30) {
        this.busy = true;
        this.ox = p[0] - x;
        this.lift = y - p[1];
        this.from = [x, y];
        this.began = 1;
        return true;
      }
    }
    let best: Pt | null = null,
      bd = 46;
    for (const a of this.starts()) {
      const p = s.toScreen(...a),
        d = Math.min(Math.hypot(x - p[0], y - p[1]), Math.hypot(x - p[0], y - p[1] + 12));
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    if (!best && !this.raw.length) {
      const m = s.toMap(x, y);
      let rd = 16 / s.cam.z;
      for (const r of this.hill.s.runs) {
        const n = nearest(r.pts, ...m),
          d = Math.max(0, n.d - r.half * 0.7);
        if (d < rd && n.s > 20) {
          rd = d;
          best = [n.x, n.y];
        }
      }
    }
    if (!best) return false;
    this.raw = [best];
    this.low = this.hill.t.at(...best);
    this.q = null;
    this.busy = true;
    this.lift = 0;
    this.ox = 0;
    this.from = [x, y];
    this.began = 0;
    this.app.touched('start');
    this.app.sound.play('start');
    return true;
  }
  drag(x: number, y: number): void {
    if (!this.raw.length) return;
    const s = this.app.scene;
    if (!this.began) this.lift = Math.min(GRIP, Math.hypot(x - this.from[0], y - this.from[1]) * 0.8);
    else this.lift += (GRIP - this.lift) * 0.06;
    this.ox *= 0.94;
    this.reach(s.toMap(x + this.ox, y - this.lift));
  }
  /** Leads the line on to a point, never uphill. Going back over the line takes it back. */
  private reach(to: Pt): void {
    const { t } = this.hill,
      raw = this.raw,
      n = raw.length;
    let cut = -1,
      cd = 13;
    for (let i = 0; i < n - 5; i++) {
      const d = far(raw[i], to);
      if (d < cd) {
        cd = d;
        cut = i;
      }
    }
    if (cut >= 0) {
      raw.length = cut + 1;
      this.low = Math.min(...raw.map((p) => t.at(...p)));
      this.quote();
      return;
    }
    const a = raw[raw.length - 1],
      d = far(a, to);
    if (d < 5) return;
    const k = Math.ceil(d / 7);
    let moved = false;
    this.stuck = 0;
    for (let i = 1; i <= k; i++) {
      const last = raw[raw.length - 1],
        p: Pt = [a[0] + ((to[0] - a[0]) * i) / k, a[1] + ((to[1] - a[1]) * i) / k],
        H = t.at(...p);
      if (H > t.at(...last) + 0.75 || H > this.low + 4 || p[0] < 24 || p[0] > 1176) {
        this.stuck = i < k * 0.7 ? 1 : 0;
        break;
      }
      raw.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
      this.low = Math.min(this.low, H);
      moved = true;
    }
    if (moved) this.quote();
    else if (this.stuck) this.app.freshCard();
  }
  quote(): void {
    const was = this.q;
    this.q = this.raw.length > 2 ? this.hill.quoteRun(this.raw, this.width) : null;
    const q = this.q;
    if (q && was) {
      if (q.trees > was.trees) this.app.sound.play('twig');
      if (q.to && !was.to) this.app.sound.play('snap');
      if (q.label !== was.label) this.app.sound.play('tick');
    }
    this.app.freshCard();
  }
  drop(): void {
    this.busy = false;
    this.stuck = 0;
    if (this.raw.length < 4) {
      if (this.raw.length < 2 || !this.q) this.raw = [];
      this.q = null;
      this.app.freshTool();
      return;
    }
    if (this.q && !this.q.to) this.finish();
    this.app.freshTool();
  }
  /** Lets go close to somewhere sensible: the line finds its own way there. */
  private finish(): void {
    const { net, t } = this.hill,
      last = this.raw[this.raw.length - 1],
      ends: Pt[] = this.hill.s.lifts.map((l) => l.a).filter((a) => far(a, last) < 130 && t.at(...a) < t.at(...last));
    if (last[1] > net.baseY - 120) ends.push([last[0] + (600 - last[0]) * 0.08, net.baseY + 4]);
    const run = this.hill.s.runs
      .map((r) => nearest(r.pts, ...last))
      .filter((n) => n.d < 90 && n.y > last[1])
      .sort((a, b) => a.d - b.d)[0];
    if (run) ends.push([run.x, run.y + 6]);
    for (const e of ends.sort((a, b) => far(a, last) - far(b, last))) {
      const add: Pt[] = [],
        n = Math.ceil(far(e, last) / 7);
      for (let i = 1; i <= n; i++)
        add.push([last[0] + ((e[0] - last[0]) * i) / n, last[1] + ((e[1] - last[1]) * i) / n]);
      const all = [...this.raw, ...add],
        q = this.hill.quoteRun(all, this.width);
      if (q.to && q.why !== 'Runs only go down') {
        this.raw = all;
        this.q = q;
        this.app.sound.play('snap');
        return;
      }
    }
  }
  tap(x: number, y: number): void {
    if (!this.raw.length) this.app.say('Start on a gold ring, or on a run you already have');
    void x;
    void y;
  }
  show(v: View): void {
    v.slopes = 1;
    const q = this.q,
      tip = this.raw.at(-1);
    v.draft =
      q && q.pts.length > 1
        ? { pts: q.pts, half: HALVES[this.width], grade: q.g?.grade ?? [], ok: q.ok, warn: !q.ok }
        : null;
    if (!tip) {
      for (const p of this.starts()) v.rings.push({ x: p[0], y: p[1], on: 1 });
      return;
    }
    const from = this.raw[0];
    for (const l of this.hill.s.lifts)
      if (far(l.a, from) > 60 && l.a[1] < this.hill.net.baseY && l.a[1] > from[1])
        v.rings.push({ x: l.a[0], y: l.a[1], on: far(l.a, tip) < 84 ? 2 : 0 });
    if (q?.to && !v.rings.some((r) => r.on === 2)) v.rings.push({ x: tip[0], y: tip[1], on: 2 });
    if (!this.busy) v.grips.push({ x: tip[0], y: tip[1] });
    if (!q) v.rings.push({ x: from[0], y: from[1], on: 1 });
  }
  card(): Kid {
    const q = this.q;
    if (!q)
      return h(
        'div.say',
        null,
        ic('run', 26),
        h(
          'span',
          null,
          this.hill.s.runs.length
            ? 'Start from a gold ring or on a run, and draw a way down'
            : 'Put a finger on the gold ring and draw a way down',
        ),
      );
    const g = q.g?.grade ?? [],
      bad = this.stuck ? 'Runs only go down' : q.why;
    return h(
      'div.quote',
      null,
      h(
        'div.row',
        null,
        ic(GRADE_ICON[q.label], 26),
        h('b', null, GRADES[q.label]),
        h('span.dim', null, `${Math.round(q.len / 10) * 10} m`),
        q.trees ? h('span.dim', null, ic('tree', 17), q.trees) : null,
        h('span.fill'),
        h('b.price', { class: this.hill.s.cash < q.cost ? 'red' : '' }, cash(q.cost)),
      ),
      h('div.strip', null, ...g.map((v) => h('i', { style: `background:${GRADE_COLOR[Math.min(3, Math.floor(v))]}` }))),
      h('div.why', { class: q.ok ? 'good' : '' }, q.ok ? `From ${q.from} to ${q.to}` : bad || 'Keep going'),
    );
  }
  bar(): Kid {
    const g = this.app.game,
      ws: [string, string, boolean][] = [
        ['Slim', 'Slim: snow stays fresh between the trees', g.has('narrow')],
        ['Usual', 'The usual width', true],
        ['Wide', 'Wide: room for everyone, and the snow lasts', g.has('wide')],
      ],
      some = ws.filter((w) => w[2]).length > 1;
    return bottom(
      this.app,
      this.can(),
      'Cut this run',
      this.q?.cost ?? -1,
      some
        ? h(
            'div.seg',
            null,
            ...ws.map(([n, t, on], i) =>
              on
                ? btn(
                    `sg${this.width === i ? ' on' : ''}`,
                    t,
                    () => {
                      this.width = this.app.runWidth = i;
                      this.quote();
                      this.app.freshTool();
                    },
                    n,
                  )
                : null,
            ),
          )
        : null,
      this.raw.length > 1
        ? btn(
            'round.small',
            'Start again',
            () => {
              this.raw = [];
              this.q = null;
              this.app.freshTool();
            },
            ic('undo', 22),
          )
        : null,
    );
  }
  can(): boolean {
    return !!this.q?.ok && !this.busy;
  }
  confirm(): void {
    const app = this.app,
      raw = this.raw.slice(),
      w = this.width;
    app.buy('run', () => {
      const r = app.game.hill.addRun(raw, w);
      if (r) {
        app.scene.openRun(r);
        app.sound.play('cut');
        app.cheer(r.pts[Math.floor(r.pts.length / 2)], `=${r.name}`);
      }
      return !!r;
    });
  }
}

/** Placing a lift: tap the bottom, tap the top. Both ends can be dragged until it is paid for. */
export class LiftTool implements Tool {
  id = 'lift';
  a: Pt | null = null;
  b: Pt | null = null;
  private held: 'a' | 'b' | null = null;
  private off: Pt = [0, 0];
  private q: ReturnType<App['game']['hill']['quoteLift']> | null = null;
  constructor(
    readonly app: App,
    readonly kind: LiftKind,
  ) {}
  get title(): string {
    return LIFTS[this.kind].name;
  }
  private get hill() {
    return this.app.game.hill;
  }
  grab(x: number, y: number): boolean {
    const s = this.app.scene;
    let best: 'a' | 'b' | null = null,
      bd = 42;
    for (const e of ['b', 'a'] as const) {
      const p = this[e];
      if (!p) continue;
      const q = s.toScreen(...p);
      for (const dy of [GRIP, 0]) {
        const d = Math.hypot(x - q[0], y - q[1] - dy);
        if (d < bd - (dy ? 0 : 8)) {
          bd = d;
          best = e;
          this.off = [q[0] - x, q[1] - y];
        }
      }
    }
    this.held = best;
    return !!best;
  }
  drag(x: number, y: number): void {
    if (!this.held) return;
    this.off = [this.off[0] * 0.92, this.off[1] + (-GRIP - this.off[1]) * 0.08];
    const p = this.app.scene.toMap(x + this.off[0], y + this.off[1]);
    if (this.held === 'b') this.b = this.keep(p);
    else this.a = p;
    this.quote();
  }
  drop(): void {
    this.held = null;
    this.app.freshTool();
  }
  /** A lift can only be so long, so the top follows the finger as far as it goes. */
  private keep(p: Pt): Pt {
    const a = this.a!,
      m = LIFTS[this.kind].max,
      d = far(a, p);
    return d <= m ? p : [a[0] + ((p[0] - a[0]) * (m - 1)) / d, a[1] + ((p[1] - a[1]) * (m - 1)) / d];
  }
  tap(x: number, y: number): void {
    const p = this.app.scene.toMap(x, y);
    if (this.a && p[1] < this.a[1] - 40) {
      this.b = this.keep(p);
      this.quote();
      this.app.sound.play('tick');
      return this.app.freshTool();
    }
    const s = this.guess(p);
    if (typeof s === 'string') {
      this.app.say(s);
      this.app.sound.play('no');
      return;
    }
    this.a = p;
    this.b = s;
    this.quote();
    this.app.sound.play('place');
    this.app.freshTool();
  }
  /** Offers a sensible top for a bottom, or says why there is none. */
  private guess(a: Pt): Pt | string {
    const L = LIFTS[this.kind],
      h2 = this.hill;
    let best: Pt | null = null,
      bv = -1,
      why = '';
    for (let len = L.max - 2; len >= L.min; len -= 30)
      for (const k of [0, 0.12, -0.12, 0.28, -0.28, 0.45, -0.45]) {
        const d = Math.hypot(1, k),
          b: Pt = [a[0] + (k * len) / d, a[1] - len / d];
        if (b[1] < 20) continue;
        const q = h2.quoteLift(this.kind, a, b),
          ok = q.ok || q.why === 'Not enough money yet';
        if (!ok) {
          if (!why || why === 'That part is not open yet') why = q.why;
          continue;
        }
        const v = len * (1 - Math.abs(k) * 0.3) * (q.ok ? 1 : 0.4);
        if (v > bv) {
          bv = v;
          best = b;
        }
      }
    return best ?? (why || 'There is no room for one here');
  }
  private quote(): void {
    this.q = this.a && this.b ? this.hill.quoteLift(this.kind, this.a, this.b) : null;
    this.app.freshCard();
  }
  show(v: View): void {
    v.slopes = 0.6;
    if (this.a) v.ghost = { kind: 'lift', ok: !!this.q?.ok, lift: this.kind, a: this.a, b: this.b ?? undefined };
    if (this.a && this.b) {
      if (this.held !== 'b') v.grips.push({ x: this.b[0], y: this.b[1] });
      if (this.held !== 'a') v.grips.push({ x: this.a[0], y: this.a[1] });
    } else
      for (const x of [330, 600, 870]) {
        const p: Pt = [x, this.hill.net.baseY + 24];
        if (!this.hill.s.lifts.some((l) => far(l.a, p) < 70)) v.rings.push({ x: p[0], y: p[1], on: 1 });
      }
  }
  card(): Kid {
    const L = LIFTS[this.kind],
      q = this.q;
    if (!q)
      return h(
        'div.say',
        null,
        ic('lift', 26),
        h('span', null, 'Tap where people get on: in the village, or beside a run'),
      );
    const secs = q.len / L.speed;
    return h(
      'div.quote',
      null,
      h(
        'div.row',
        null,
        ic('lift', 26),
        h('b', null, L.name),
        h('span.fill'),
        h('b.price', { class: this.hill.s.cash < q.cost ? 'red' : '' }, q.cost ? cash(q.cost) : 'Free'),
      ),
      h(
        'div.row.dim',
        null,
        `${Math.round(q.len / 10) * 10} m`,
        h('span', null, ic('fast', 15), `${Math.round(secs)} s up`),
        h('span', null, ic('people', 17), `${Math.round((60 / L.gap) * L.seats)} a minute`),
      ),
      h('div.why', { class: q.ok ? 'good' : '' }, q.ok ? 'Tap higher or drag the top to move it' : q.why),
    );
  }
  bar(): Kid {
    return bottom(
      this.app,
      this.can(),
      `Build the ${LIFTS[this.kind].name.toLowerCase()}`,
      this.q?.cost ?? -1,
      this.a
        ? btn(
            'round.small',
            'Start again',
            () => {
              this.a = this.b = null;
              this.quote();
              this.app.freshTool();
            },
            ic('undo', 22),
          )
        : null,
    );
  }
  can(): boolean {
    return !!this.q?.ok && !this.held;
  }
  confirm(): void {
    const { app, a, b, kind } = this;
    app.buy('lift', () => {
      const l = app.game.hill.addLift(kind, a!, b!);
      if (l) {
        app.scene.puff(...l.a, 12, 8);
        app.scene.puff(...l.b, 12, 8);
        app.sound.play('build');
        app.cheer(l.b, `=${LIFTS[kind].name}`);
      }
      return !!l;
    });
    if (
      app.game.hill.s.lifts.some((l) => l.a[0] === Math.round(a![0]) && l.a[1] === Math.round(a![1])) &&
      !app.hasWayDown()
    )
      app.after(() => {
        app.setTool(new RunTool(app));
        app.say('Now draw a way down from the top');
      });
  }
}

/** Placing a building: it starts somewhere sensible, and goes wherever it is dragged or tapped to. */
export class BuildTool implements Tool {
  id = 'build';
  at: Pt;
  private held = false;
  private off: Pt = [0, 0];
  private q: ReturnType<App['game']['hill']['quoteBuild']>;
  constructor(
    readonly app: App,
    readonly kind: BuildKind,
  ) {
    this.at = this.first();
    this.q = this.hill.quoteBuild(kind, ...this.at);
  }
  get title(): string {
    return BUILDS[this.kind].name;
  }
  private get hill() {
    return this.app.game.hill;
  }
  private first(): Pt {
    const { scene } = this.app,
      H = this.hill,
      c = scene.toMap(scene.w / 2, scene.h * 0.46);
    let best: Pt = [600, H.t.len - 110],
      bd = 1e9;
    const y1 = Math.min(H.t.len + 60, c[1] + 700),
      y0 = Math.max(H.t.edge[H.s.parts] ?? 0, c[1] - 700);
    for (let y = y0; y <= y1; y += 26)
      for (let x = 60; x <= 1140; x += 30) {
        const d = Math.hypot(x - c[0], (y - c[1]) * 1.2);
        if (d >= bd) continue;
        const q = H.quoteBuild(this.kind, x, y);
        if (q.ok || q.why === 'Not enough money yet') {
          bd = d;
          best = [x, y];
        }
      }
    return best;
  }
  grab(x: number, y: number): boolean {
    const s = this.app.scene,
      p = s.toScreen(...this.at),
      r = Math.max(34, BUILDS[this.kind].size * 0.6 * s.cam.z);
    if (Math.hypot(x - p[0], y - p[1] - GRIP) < 40 || (Math.abs(x - p[0]) < r && y < p[1] + 14 && y > p[1] - r * 1.5)) {
      this.held = true;
      this.off = [p[0] - x, p[1] - y];
      return true;
    }
    return false;
  }
  drag(x: number, y: number): void {
    this.off = [this.off[0] * 0.92, this.off[1] + (-GRIP - this.off[1]) * 0.08];
    this.move(this.app.scene.toMap(x + this.off[0], y + this.off[1]));
  }
  private move(p: Pt): void {
    const was = this.q.ok;
    this.at = [clamp(p[0], 20, 1180), clamp(p[1], 20, this.hill.t.len + 80)];
    this.q = this.hill.quoteBuild(this.kind, ...this.at);
    if (this.q.ok && !was) this.app.sound.play('snap');
    this.app.freshCard();
  }
  drop(): void {
    this.held = false;
    this.app.freshTool();
  }
  tap(x: number, y: number): void {
    this.move(this.app.scene.toMap(x, y));
    this.app.sound.play('tick');
    this.app.freshTool();
  }
  show(v: View): void {
    v.slopes = 0.35;
    v.ghost = { kind: 'build', ok: this.q.ok, build: this.kind, at: this.at, size: BUILDS[this.kind].size };
    if (!this.held) v.grips.push({ x: this.at[0], y: this.at[1] });
  }
  /** What this spot is like for this building, in words. */
  private spot(): string {
    const H = this.hill,
      [x, y] = this.at,
      k = BUILDS[this.kind],
      base = y > H.net.baseY - 20,
      hub = H.net.hubs.find((q) => q.id && Math.hypot(q.x - x, q.y - y) < 130),
      run = H.s.runs.map((r) => ({ r, d: nearest(r.pts, x, y).d })).sort((a, b) => a.d - b.d)[0];
    if (this.kind === 'view' || this.kind === 'inn')
      return `The view from here: ${['a hedge', 'pleasant', 'lovely', 'hard to leave'][Math.min(3, Math.floor(this.q.view * 4))]}`;
    if (base) return k.where === 'any' && k.serve ? 'In the village, where everyone starts' : 'In the village';
    if (hub) return `Beside a lift. ${hub.up.length ? 'Everyone waiting will see it' : 'Everyone gets off here'}`;
    return run && run.d < 95 ? `Beside ${run.r.name}. People stop on their way down` : 'On the mountain';
  }
  card(): Kid {
    const k = BUILDS[this.kind],
      q = this.q;
    return h(
      'div.quote',
      null,
      h(
        'div.row',
        null,
        ic('house', 26),
        h('b', null, k.name),
        h('span.fill'),
        h('b.price', { class: this.hill.s.cash < q.cost ? 'red' : '' }, cash(q.cost)),
      ),
      h('div.why', { class: q.ok ? 'good' : '' }, q.ok ? this.spot() : q.why),
    );
  }
  bar(): Kid {
    return bottom(
      this.app,
      this.can(),
      `Build the ${BUILDS[this.kind].name.toLowerCase()}`,
      this.q.cost,
      h('span.dim.hintline', null, 'Drag it, or tap a spot'),
    );
  }
  can(): boolean {
    return this.q.ok && !this.held;
  }
  confirm(): void {
    const { app, at, kind } = this;
    app.buy('build', () => {
      const b = app.game.hill.addBuild(kind, ...at);
      if (b) {
        app.scene.puff(b.x, b.y, 16, 11);
        app.sound.play('build');
        app.cheer([b.x, b.y - 10], `=${BUILDS[kind].name}`);
        app.made = b.id;
      }
      return !!b;
    });
  }
}
