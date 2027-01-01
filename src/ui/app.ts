import type { Sound } from '../audio/sound.ts';
import { GRIP, PAINTS, skyAt, view0, type Cam, type Scene, type View } from '../render/scene.ts';
import { BUILDS, LIFTS, SKY, eventOn } from '../sim/catalog.ts';
import { DT, OPEN, type Why } from '../sim/day.ts';
import { FEAT, KEEPSAKES } from '../sim/feats.ts';
import { foundOn } from '../sim/finds.ts';
import { Game, type News } from '../sim/game.ts';
import { REG } from '../sim/people.ts';
import { heartsFor } from '../sim/progress.ts';
import { write, type Keeper } from '../sim/save.ts';
import { wayDown } from '../sim/pathfind.ts';
import type { Pt } from '../sim/terrain.ts';
import { askToKeep, mirror, settings } from '../store.ts';
import { card, type Sel } from './cards.ts';
import { btn, cash, h, ic, scroller, type Kid } from './dom.ts';
import { Input } from './input.ts';
import { PANELS } from './panels.ts';
import { slidesFor, type Slide } from './slides.ts';
import { BuildTool, LiftTool, RunTool, type Tool } from './tools.ts';

export type Phase = 'title' | 'evening' | 'night' | 'day';
export const WHY_ICON: Record<Why, string> = {
  joyrun: 'glad',
  fresh: 'flake',
  silk: 'groom',
  view: 'eye',
  food: 'food',
  warm: 'warm',
  lesson: 'book',
  comfy: 'lift',
  cheap: 'tag',
  music: 'note',
  night: 'moon',
  help: 'bandage',
  park: 'park',
  event: 'flag',
  bumps: 'spark',
  wax: 'spark',
  tow: 'lift',
  queue: 'queue',
  cold: 'cold',
  hungry: 'food',
  hard: 'fierce',
  dull: 'meh',
  ice: 'flake',
  thin: 'snow',
  rough: 'sad',
  slush: 'thaw',
  dear: 'tag',
  crowd: 'people',
  fall: 'bandage',
  kit: 'boot',
  stuck: 'run',
  full: 'cup',
  shut: 'lock',
  same: 'swap',
  wrongwax: 'spark',
};
const pct = (a: number, b: number) => Math.max(0, Math.min(1, a / Math.max(1, b)));
export const ring = (f: number, size: number, ...kids: Kid[]): HTMLElement => {
  const r = size / 2 - 2.5,
    c = 2 * Math.PI * r;
  return h(
    'div.ring',
    { style: `width:${size}px;height:${size}px` },
    h('i.arc', {
      html: `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="t"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="f" stroke-dasharray="${c * Math.max(0, Math.min(1, f))} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`,
    }),
    ...kids,
  );
};

/** Holds the screen together: what phase it is, what the fingers are doing, and what is written down. */
export class App {
  game!: Game;
  view: View = view0();
  phase: Phase = 'title';
  tool: Tool | null = null;
  sel: Sel | null = null;
  speed = 1;
  paused = false;
  made = 0;
  runWidth = 1;
  sheet: { name: string; arg: unknown } | null = null;
  input: Input;
  skipping = false;
  hurt = '';
  lost = false;
  private undos: { mark: string; label: string }[] = [];
  private slides: Slide[] = [];
  private acc = 0;
  private logged = 0;
  private nightT = 0;
  private nightFor = 0;
  private dirty = 0;
  private goal: Cam | null = null;
  private vx = 0;
  private vy = 0;
  private shown = 0;
  private saveT = 0;
  private saveSoon = 0;
  private pathVer = '';
  private path: Pt[] = [];
  private cashEl: HTMLElement | null = null;
  private crowdEl: HTMLElement | null = null;
  private sunEl: HTMLElement | null = null;
  private last = { crowd: -1, sun: -1, face: '' };
  private epoch = 0;
  private popT = 0;
  private slow = 0;
  private frames = 0;
  private spent = 0;
  private follow = 0;
  private sheetTop = 0;
  private closed: (() => void) | null = null;
  private press = 0;
  private readonly el: Record<
    'hud' | 'tool' | 'bar' | 'card' | 'sheet' | 'slide' | 'toast' | 'over' | 'tip',
    HTMLElement
  >;
  constructor(
    readonly scene: Scene,
    readonly sound: Sound,
    readonly keeper: Keeper,
    readonly root: HTMLElement,
    stage: HTMLElement,
  ) {
    const mk = (c: string) => root.appendChild(h(`div.${c}`));
    this.el = {
      hud: mk('hud'),
      tool: mk('toolcard'),
      bar: mk('toolbar'),
      card: mk('inspect'),
      over: mk('over'),
      sheet: mk('sheets'),
      slide: mk('slides'),
      toast: mk('toasts'),
      tip: mk('hovertip'),
    };
    this.el.toast.setAttribute('role', 'status');
    this.input = new Input(this, stage);
    // Nothing under a finger may be rebuilt before the finger lifts, or the tap would be lost with the old button.
    root.addEventListener(
      'pointerdown',
      () => {
        this.press = performance.now();
      },
      true,
    );
    const up = () =>
      setTimeout(() => {
        this.press = 0;
      }, 50);
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', up, true);
    root.addEventListener(
      'click',
      () => {
        this.press = 0;
      },
      true,
    );
  }
  private get held(): boolean {
    return this.press > 0 && performance.now() - this.press < 900;
  }
  /** What the page shows is read from what is really open, never remembered separately. */
  private marks(): void {
    const c = this.root.classList;
    c.toggle('has-tool', !!this.tool);
    c.toggle('has-sheet', !!this.sheet);
    c.toggle('has-card', !!this.sel);
    c.toggle('has-slide', this.slides.length > 0);
  }

  // ---- A game is loaded, or changed ----

  /** Everything on screen belongs to one game. When the game changes, all of it goes. */
  load(g: Game): void {
    this.epoch++;
    this.game = g;
    this.tool = null;
    this.sel = null;
    this.undos = [];
    this.slides = [];
    this.sheet = null;
    this.closed = null;
    this.speed = 1;
    this.paused = false;
    this.skipping = false;
    this.acc = 0;
    this.follow = 0;
    this.logged = g.day?.log.length ?? 0;
    this.shown = g.hill.s.cash;
    for (const k of ['tool', 'bar', 'card', 'sheet', 'slide', 'over', 'toast'] as const) this.el[k].replaceChildren();
    this.input.drop();
    this.marks();
    this.phase = 'title';
    this.scene.setHill(g.hill, true);
    this.dress();
    this.home(true);
    this.fresh();
  }
  /** The same journey, on other ground or in another season. */
  load2(): void {
    this.epoch++;
    this.sheet = null;
    this.closed = null;
    this.drawSheet();
    this.input.drop();
    this.tool = null;
    this.sel = null;
    this.undos = [];
    this.follow = 0;
    this.drawCard();
    this.phase = 'evening';
    this.scene.setHill(this.game.hill, true);
    this.dress();
    this.shown = this.game.hill.s.cash;
    this.home(true);
    this.save();
    this.fresh();
    this.after(() => this.flush(), 900);
  }
  /** Things that stand in the village because of what has been done, and how large the village has grown. */
  dress(): void {
    const { scene, game: g } = this;
    scene.homes = Math.min(16, 2 + Math.floor(g.hill.s.level / 2.6));
    scene.dress4 = (id) => (REG[id] ? { coat: REG[id].face.coat, color: REG[id].face.color } : null);
    scene.keep = this.keepsakes();
    scene.setHill(g.hill, false);
  }
  /** What stands on this mountain to be remembered by: at home what you have done, elsewhere what you found. */
  keepsakes(): { pic: string; name: string; from: string; x: number; y: number; scale?: number }[] {
    const g = this.game,
      S = g.save;
    if (g.hill.s.peak)
      return foundOn(g).map(({ find, x, y }) => ({ pic: find.pic, name: find.name, from: find.text, x, y }));
    return KEEPSAKES.filter((k) => (k.flag ? S.flags[k.flag] : k.feat ? S.feats[k.feat] : 0)).map((k) => ({
      pic: k.pic,
      name: k.name,
      from: k.from,
      x: 600 + k.dx,
      y: g.hill.t.len - 60 + k.dy,
      scale: k.scale,
    }));
  }
  /** Leaves the title behind and carries on wherever this game was. */
  start(): void {
    this.wake();
    askToKeep();
    const g = this.game,
      first = !g.hill.s.runs.length && g.save.days === 0;
    this.phase = g.day ? 'day' : 'evening';
    this.el.over.replaceChildren();
    this.sound.play('open');
    this.home();
    this.fresh();
    if (g.news.length) this.flush();
    else if (g.save.letter && !g.day) this.flush();
    if (first) {
      this.setTool(new RunTool(this));
      this.firstLook();
    }
    if (this.hurt) {
      this.say(this.hurt);
      this.hurt = '';
    }
  }
  private firstLook(): void {
    const l = this.game.hill.s.lifts[0];
    if (!l) return;
    const p = this.scene.t.sy(...l.b),
      q = this.scene.t.sy(...l.a),
      s = this.scene;
    this.goal = {
      x: 625,
      y: (p + q) / 2 + 30,
      z: Math.min(1.22, (s.h - this.pads().t - this.pads().b - 40) / (q - p + 110)),
    };
  }

  // ---- The camera ----

  /** How much of the top and bottom is covered by things to press. */
  pads(): { t: number; b: number } {
    return this.phase === 'title'
      ? { t: 0, b: 0 }
      : this.wide
        ? { t: 56, b: this.tool ? 70 : 60 }
        : { t: this.tool ? 128 : 150, b: 108 };
  }
  /** A phone held sideways: everything to press sits at the edges and the height is precious. */
  get wide(): boolean {
    return this.scene.w > this.scene.h && this.scene.h < 560;
  }
  /** Frames everything that has been built so far, as large as the screen allows. */
  home(now = false): void {
    const s = this.scene,
      H = this.game.hill,
      t = s.t,
      foot = t.sy(600, t.len + 96),
      xs: number[] = [430, 770],
      ys: number[] = [t.sy(600, t.len - 330)];
    for (const l of H.s.lifts)
      for (const p of [l.a, l.b]) {
        xs.push(p[0]);
        ys.push(t.sy(...p) - 20);
      }
    for (const b of H.s.builds) {
      xs.push(b.x - 40, b.x + 40);
      ys.push(t.sy(b.x, b.y) - 40);
    }
    const p = this.pads(),
      side = this.phase === 'title',
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      z = Math.max(
        s.least,
        0.4,
        Math.min(1.3, (s.w - 36) / (x1 - x0 + 40), (s.h - p.t - p.b + (side ? -260 : 40)) / (foot - y0)),
      ),
      room = (s.h - p.t - p.b) / z,
      c = {
        x: (x0 + x1) / 2,
        y: foot - y0 < room ? (foot + y0) / 2 + (p.b - p.t) / 2 / z : foot - room / 2 + (p.b - p.t) / 2 / z,
        z,
      };
    if (side) c.y -= 30 / z;
    if (now) {
      s.cam = c;
      s.clampCam(s.cam, p);
      this.goal = null;
    } else this.goal = c;
  }
  fly(x: number, y: number, z = this.scene.cam.z, dy = 0): void {
    this.goal = { x, y: this.scene.t.sy(x, y) + dy / z, z };
    this.vx = this.vy = 0;
  }
  still(): void {
    this.goal = null;
    this.vx = this.vy = 0;
    this.follow = 0;
  }
  pan(dx: number, dy: number): void {
    const c = this.scene.cam;
    c.x -= dx / c.z;
    c.y -= dy / c.z;
    this.scene.clampCam(c, this.pads());
  }
  glide(vx: number, vy: number): void {
    if (Math.hypot(vx, vy) > 60) {
      this.vx = vx;
      this.vy = vy;
    }
  }
  zoomAt(x: number, y: number, k: number): void {
    const s = this.scene,
      c = s.cam,
      [px, py] = s.toPic(x, y);
    this.goal = null;
    c.z = Math.max(s.least, Math.min(2.4, c.z * k));
    c.x = px - (x - s.w / 2) / c.z;
    c.y = py - (y - s.h / 2) / c.z;
    s.clampCam(c, this.pads());
  }
  /** Moves so that a place stays in clear view above, or beside, a card about it. */
  lookAt(x: number, y: number, z = 0): void {
    const s = this.scene,
      side = this.wide,
      zz = Math.max(s.cam.z, z),
      p = s.toScreen(x, y),
      okX = side ? p[0] > 40 && p[0] < s.w * 0.52 : p[0] > 50 && p[0] < s.w - 50,
      okY = side ? p[1] > 70 && p[1] < s.h - 60 : p[1] > 190 && p[1] < s.h * 0.5;
    if (okX && okY && zz === s.cam.z) return;
    this.fly(side ? x + (s.w * 0.22) / zz : x, y, zz, side ? 0 : s.h * 0.12);
  }
  private moveCam(dt: number): void {
    const s = this.scene,
      c = s.cam;
    if (this.follow && this.game.day) {
      const k = this.game.day.skier(this.follow);
      if (k && k.seen > s.time - 1) {
        const side = this.wide;
        this.goal = { x: k.vx + (side ? (s.w * 0.2) / c.z : 0), y: k.vy + (side ? 0 : (s.h * 0.1) / c.z), z: c.z };
      }
    }
    if (this.goal) {
      const g = { ...this.goal };
      s.clampCam(g, this.pads());
      const f = settings.calm ? 1 : 1 - Math.exp(-dt * (this.follow ? 3.4 : 5.5));
      c.x += (g.x - c.x) * f;
      c.y += (g.y - c.y) * f;
      c.z += (g.z - c.z) * f;
      if (!this.follow && Math.hypot(g.x - c.x, g.y - c.y) < 0.4 && Math.abs(g.z - c.z) < 0.002) this.goal = null;
    } else if (this.vx || this.vy) {
      this.pan(this.vx * dt, this.vy * dt);
      const k = Math.exp(-dt * 4.2);
      this.vx *= k;
      this.vy *= k;
      if (Math.hypot(this.vx, this.vy) < 12) this.vx = this.vy = 0;
    }
    s.clampCam(c, this.pads());
    this.input.tick(dt);
  }

  // ---- Touching the mountain ----

  wake(): void {
    this.sound.wake();
  }
  touched(id: string): void {
    this.game.save.seen[id] = 1;
  }
  tap(x: number, y: number): void {
    if (this.phase === 'title') return;
    if (this.phase === 'night') return this.morning();
    if (this.sheet || this.slides.length) return;
    if (this.tool) return this.tool.tap(x, y);
    const g = this.game,
      p = this.scene.pick(x, y, this.view);
    if (p?.kind === 'skier') {
      g.act('wave', p.id);
      return this.select({ kind: 'skier', id: p.id });
    }
    if (p) return this.select(p);
    const at = this.scene.toMap(x, y);
    for (const [i, k] of this.keepsakes().entries()) {
      const q = this.scene.toScreen(k.x, k.y, 10);
      if (Math.hypot(q[0] - x, q[1] - y) < 30) return this.select({ kind: 'keep', id: i });
    }
    if (!this.sel && g.hill.t.part(...at) >= g.hill.s.parts && at[1] > 0 && this.phase === 'evening')
      return this.openSheet('part');
    this.select(null);
  }
  select(s: Sel | null): void {
    this.follow = 0;
    const was = this.sel;
    this.sel = s;
    if (s) {
      this.sound.play('pick');
      const g = this.game.hill,
        b = s.kind === 'build' ? g.build(s.id) : null,
        l = s.kind === 'lift' ? g.lift(s.id) : null,
        r = s.kind === 'run' ? g.run(s.id) : null;
      if (s.kind === 'skier') this.follow = s.id;
      else if (b) this.lookAt(b.x, b.y - 14, 0.7);
      else if (l) this.lookAt((l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2);
      else if (r) this.lookAt(...r.pts[Math.floor(r.pts.length / 2)]);
    } else if (was) this.sound.play('shut');
    this.drawCard(true);
    this.fresh();
  }
  drawCard(rise = false): void {
    const k = this.sel ? card(this, this.sel) : null;
    if (k && rise) k.classList.add('rise');
    if (this.sel && !k) this.sel = null;
    this.el.card.replaceChildren(...(k ? [k] : []));
    this.root.classList.toggle('has-card', !!k);
  }
  hover(p: [number, number] | null): void {
    const t = this.el.tip;
    if (!p || this.tool || this.sheet || this.slides.length || this.phase === 'title' || this.phase === 'night') {
      t.textContent = '';
      return;
    }
    const q = this.scene.pick(...p, this.view),
      g = this.game.hill;
    const name = !q
      ? ''
      : q.kind === 'run'
        ? g.run(q.id)!.name
        : q.kind === 'lift'
          ? LIFTS[g.lift(q.id)!.kind].name
          : q.kind === 'build'
            ? BUILDS[g.build(q.id)!.kind].name
            : 'How is it going?';
    t.textContent = name;
    t.style.transform = `translate(${Math.min(p[0] + 14, this.scene.w - 170)}px,${p[1] + 16}px)`;
  }

  // ---- Tools ----

  setTool(t: Tool | null): void {
    if (this.tool && this.input.mode === 'tool') this.input.drop();
    this.tool = t;
    if (t) {
      this.sheet = null;
      this.drawSheet();
      this.sel = null;
      this.drawCard();
      if (t instanceof BuildTool) this.lookAt(...t.at, 0.6);
      if (t instanceof LiftTool) this.fly(600, this.game.hill.net.baseY - 120, Math.min(this.scene.cam.z, 0.8));
    }
    this.root.classList.toggle('has-tool', !!t);
    this.sound.play(t ? 'pick' : 'shut');
    this.freshTool();
    this.fresh();
  }
  freshTool(): void {
    const t = this.tool;
    this.el.tool.replaceChildren(...(t ? [h('div.paper', null, t.card())] : []));
    this.el.bar.replaceChildren(...(t ? [h('div.paper', null, t.bar())] : []));
    if (t && t.can() && !this.game.save.seen.confirm) this.el.bar.querySelector('.buy')?.classList.add('pulse');
  }
  freshCard(): void {
    this.dirty |= 1;
  }
  confirmTool(): void {
    const t = this.tool;
    if (!t || this.input.busy) return;
    if (!t.can()) {
      this.sound.play('no');
      const q = this.el.tool.querySelector('.why');
      q?.classList.remove('shake');
      void (q as HTMLElement | null)?.offsetWidth;
      q?.classList.add('shake');
      return;
    }
    t.confirm();
  }
  /** Carries out a purchase that can be taken back until the lifts open. */
  buy(label: string, go: () => boolean): boolean {
    const mark = this.game.mark();
    if (!go()) {
      this.sound.play('no');
      this.say(this.game.hill.s.cash < 1 ? 'Not enough money yet' : 'That is not possible right now');
      return false;
    }
    this.undos.push({ mark, label });
    if (this.undos.length > 20) this.undos.shift();
    this.touched('confirm');
    if (this.tool) this.setTool(null);
    this.game.hill.version++;
    this.game.checkTask(null);
    this.game.check(null);
    this.flush(true);
    this.soon();
    this.drawCard();
    if (this.sheet) this.redraw();
    this.fresh();
    return true;
  }
  undo(): void {
    const u = this.undos.pop();
    if (!u || this.phase !== 'evening') return;
    if (this.tool) this.setTool(null);
    this.game.restore(u.mark);
    this.sel = null;
    this.drawCard();
    this.dress();
    this.sound.play('undo');
    this.say('Taken back, and paid back in full');
    this.soon();
    if (this.sheet) this.redraw();
    this.fresh();
  }
  hasWayDown(): boolean {
    const n = this.game.hill,
      l = n.s.lifts.at(-1);
    return !l || n.net.usable(l);
  }
  after(go: () => void, ms = 700): void {
    const e = this.epoch;
    setTimeout(() => {
      if (e === this.epoch && this.phase === 'evening' && !this.sheet && !this.slides.length && !this.tool) go();
    }, ms);
  }
  cheer(at: Pt, text: string): void {
    this.scene.pop(at[0], at[1], text);
  }
  /** Follows an arrow from a goal or a tip. */
  go(where: string): void {
    if (this.phase !== 'evening' && where !== 'book') return this.say('That can wait until the lifts close');
    if (where === 'run') return this.setTool(new RunTool(this));
    if (where === 'lift') return this.openSheet('lifts');
    if (where === 'build') return this.openSheet('builds');
    if (where === 'tonight') return this.openSheet(this.game.hill.s.summer ? 'summer' : 'tonight');
    if (where === 'part') return this.openSheet('part');
    if (where === 'people') return this.openSheet('people');
    this.openSheet('book');
  }

  // ---- Night, day and evening ----

  /** Opens the lifts. The mountain works through the night first, unless there is nothing to do. */
  open(): void {
    const g = this.game,
      why = g.ready();
    if (why) {
      this.say(why);
      this.sound.play('no');
      this.go('run');
      return;
    }
    if (g.day || this.phase !== 'evening') return;
    const s = g.hill.s,
      q = g.hill.guess(1);
    s.flags.guess = q ? q.snow : 0;
    this.closeSheet(true);
    this.select(null);
    this.undos = [];
    const guns = s.snow.slice(),
      groom = s.groom.slice(0, g.hill.groomRoom());
    if (!g.openDay()) return;
    this.touched('opened');
    this.logged = 0;
    this.acc = 0;
    this.speed = 1;
    this.paused = false;
    this.save();
    const n = g.night!,
      words: string[] = [];
    if (n.fell > 0) words.push(`${Math.round(n.fell)} cm of snow fell`);
    if (n.made > 0) words.push(`The guns ran on ${guns.length} run${guns.length > 1 ? 's' : ''}`);
    else if (n.warm && guns.length) words.push('It was too warm for the guns');
    if (n.groomed) words.push(`${n.groomed} run${n.groomed > 1 ? 's' : ''} smoothed`);
    this.view.night = { guns: n.made > 0 ? guns : [], groom };
    if (n.fell > 0) this.view.fall = Math.min(1, n.fell / 16);
    this.phase = 'night';
    this.nightFor = words.length ? (settings.calm ? 1.5 : 2.7) : 0.5;
    this.nightT = 0;
    const e = eventOn(s.day),
      first = e.from === s.day;
    this.el.over.replaceChildren(
      h(
        'div.night',
        null,
        h(
          'div.moonlit',
          null,
          words.map((w) => h('p', null, w)),
          first || e.from === e.to ? h('p.event', null, e.name) : null,
        ),
      ),
    );
    this.sound.play('night');
    this.home();
    this.fresh();
  }
  private morning(): void {
    if (this.phase !== 'night') return;
    this.phase = 'day';
    this.view.night = null;
    this.el.over.replaceChildren(h('div.dawn'));
    const e = this.epoch;
    setTimeout(() => {
      if (e === this.epoch) this.el.over.replaceChildren();
    }, 900);
    this.sound.play('bell');
    this.shown = this.game.hill.s.cash;
    this.fresh();
    if (!this.game.save.seen.tapday) {
      this.touched('tapday');
      setTimeout(() => {
        if (e === this.epoch && this.phase === 'day') this.say('Tap anyone to hear how it is going');
      }, 5200);
    }
  }
  setSpeed(n: number): void {
    this.speed = n;
    this.paused = false;
    this.sound.play('tick');
    this.fresh();
  }
  pause(on = !this.paused): void {
    if (this.phase !== 'day') return;
    this.paused = on;
    this.sound.play('tick');
    this.fresh();
  }
  skip(): void {
    if (this.phase !== 'day') return;
    this.skipping = true;
    this.paused = false;
    this.select(null);
    this.fresh();
  }
  private play(dt: number): void {
    const g = this.game,
      d = g.day!;
    if (this.paused && !this.skipping) return;
    const t0 = performance.now();
    if (this.skipping) {
      while (!d.over && performance.now() - t0 < 13) d.step();
      this.acc = 1;
    } else {
      this.acc += (dt * this.speed) / DT;
      while (this.acc >= 1 && !d.over) {
        d.step();
        this.acc--;
        if (performance.now() - t0 > 14) {
          this.acc = Math.min(this.acc, 1);
          break;
        }
      }
    }
    this.hear();
    if (d.over) this.evening();
    else if ((this.saveT += dt) > 10) this.save();
  }
  /** Turns what happens on the hill into small sights and sounds. */
  private hear(): void {
    const d = this.game.day!;
    if (this.logged > d.log.length) this.logged = 0;
    while (this.logged < d.log.length) {
      const e = d.log[this.logged++];
      if (this.skipping) continue;
      const now = this.scene.time,
        busy = now - this.popT < 0.09,
        on = this.onScreen(e.x, e.y);
      if (e.id === 'ticket') {
        if (!busy) {
          this.scene.pop(e.x, e.y - 6, `$${e.v}`);
          this.popT = now;
        }
        this.sound.play('coin', on ? 1 : 0.4);
      } else if (e.id === 'food') {
        if (!busy) {
          this.scene.pop(e.x, e.y - 26, `$${e.v}`);
          this.popT = now;
        }
        this.sound.play('till', on ? 0.8 : 0.25);
      } else if (e.id === 'fall') {
        if (on) {
          this.scene.puff(e.x, e.y, 12, 5);
          this.sound.play('flop', 0.8);
        }
      } else if (e.id === 'home') {
        if ((e.v ?? 0) > 72 && on && !busy) this.scene.pop(e.x, e.y - 14, 'heart');
      } else if (e.id === 'held') {
        this.scene.pop(e.x, e.y - 40, 'wind');
        this.say('The wind has stopped a lift');
      } else if (e.id === 'freed') {
        this.scene.pop(e.x, e.y - 40, 'check');
        this.say('The lift is turning again');
      } else if (e.id === 'cleared') {
        this.scene.pop(e.x, e.y, 'check');
        this.say(`Patrol has opened ${this.game.hill.run(e.v ?? 0)?.name ?? 'a run'}`);
        this.sound.play('bell', 0.6);
      } else if (e.id === 'bell') {
        this.scene.pop(e.x, e.y - 30, 'bell');
        this.sound.play('bell');
      } else if (e.id === 'lamps') {
        this.sound.play('lamps');
        this.say('The lamps are on');
      } else if (e.id === 'torches') {
        this.sound.play('cheer');
        this.say(`${e.v} people are lighting torches`);
        const r = this.game.hill.run(this.game.hill.s.torch);
        if (r) this.fly(...r.pts[Math.floor(r.pts.length / 2)], Math.min(this.scene.cam.z, 0.7));
      } else if (e.id === 'gate') this.sound.play('gate', on ? 0.8 : 0.3);
      else if (e.id === 'finish') this.sound.play('cheer', on ? 0.5 : 0.2);
      else if (e.id === 'raceover') {
        this.say(`The race is run. Mark: ${e.v}`);
        this.sound.play('fanfare');
      } else if (e.id === 'paradeover') {
        this.say(`What a parade. Mark: ${e.v}`);
        this.sound.play('fanfare');
      }
    }
  }
  private onScreen(x: number, y: number): boolean {
    const p = this.scene.toScreen(x, y);
    return p[0] > -20 && p[1] > -20 && p[0] < this.scene.w + 20 && p[1] < this.scene.h + 20;
  }
  private evening(): void {
    this.skipping = false;
    this.follow = 0;
    this.select(null);
    const r = this.game.closeDay();
    this.phase = 'evening';
    this.view.fall = 0;
    this.undos = [];
    this.dress();
    this.save();
    this.fresh();
    this.sound.play('evening');
    this.openSheet('report', r, () => this.flush());
  }

  // ---- News ----

  /** Shows whatever has happened. Small things pass by at the top, large ones wait for a tap. */
  flush(quick = false): void {
    const g = this.game,
      list = g.news.splice(0),
      big = (n: News) => !quick || !['task', 'feat', 'level'].includes(n.kind);
    for (const n of list)
      if (!big(n))
        this.toast(
          n.kind === 'feat' ? FEAT[n.id!].icon : n.kind === 'task' ? 'check' : n.icon,
          n.title,
          n.kind === 'task' ? (n.gift ?? '') : n.kind === 'feat' ? 'Achievement' : n.text,
        );
    this.slides.push(
      ...slidesFor(
        this,
        list.filter(big).filter((n) => quick || n.kind !== 'task'),
      ),
    );
    if (!quick && g.save.letter && !this.slides.some((s) => s.letter))
      this.slides.push({ letter: true, cls: 'post', body: () => null });
    if (list.length) this.dress();
    this.drawSlide();
  }
  drawSlide(): void {
    const s = this.slides[0];
    this.el.slide.replaceChildren(
      ...(s
        ? [
            h('div.veil'),
            h(`div.slide.${s.cls}`, { role: 'dialog' }, s.letter ? PANELS.letter(this, null).body : s.body()),
          ]
        : []),
    );
    if (s?.sound) {
      this.sound.play(s.sound);
      s.sound = undefined;
    }
    this.root.classList.toggle('has-slide', !!s);
  }
  nextSlide(): void {
    this.slides.shift();
    this.sound.play('tick');
    this.drawSlide();
    this.fresh();
    this.soon();
  }
  get slide(): Slide | null {
    return this.slides[0] ?? null;
  }
  say(text: string): void {
    this.toast('', text, '');
  }
  toast(icon: string, title: string, text: string): void {
    const t = this.el.toast;
    while (t.children.length > 2) t.firstChild!.remove();
    for (const o of [...t.children]) if (o.textContent === title + text) o.remove();
    const el = h(
      `div.toast${icon ? '' : '.plain'}`,
      null,
      icon ? ic(icon, 28) : null,
      h('div', null, h('b', null, title), text ? h('span', null, text) : null),
    );
    t.append(el);
    setTimeout(() => el.classList.add('gone'), icon ? 4200 : 2900);
    setTimeout(() => el.remove(), icon ? 4700 : 3400);
    if (icon) this.sound.play('badge');
  }

  // ---- Sheets ----

  openSheet(name: string, arg: unknown = null, closed: (() => void) | null = null): void {
    if (this.tool) this.setTool(null);
    if (this.sel) this.select(null);
    const c = this.closed;
    this.closed = closed;
    this.sheet = { name, arg };
    this.sheetTop = 0;
    this.sound.play('paper');
    this.drawSheet(true);
    this.fresh();
    if (c && c !== closed) c();
  }
  closeSheet(quiet = false): void {
    if (!this.sheet) return;
    const c = this.closed;
    this.sheet = null;
    this.closed = null;
    if (!quiet) this.sound.play('shut');
    this.drawSheet();
    this.fresh();
    c?.();
  }
  redraw(arg?: unknown): void {
    if (!this.sheet) return;
    if (arg !== undefined) {
      this.sheet.arg = arg;
      this.sheetTop = 0;
    } else this.sheetTop = this.el.sheet.querySelector('.scroll-y')?.scrollTop ?? 0;
    this.drawSheet();
    this.fresh();
  }
  private drawSheet(rise = false): void {
    const s = this.sheet;
    this.root.classList.toggle('has-sheet', !!s);
    if (!s) return this.el.sheet.replaceChildren();
    const p = PANELS[s.name](this, s.arg),
      shut = () => this.closeSheet(),
      body = scroller(h('div.body', null, p.body));
    this.el.sheet.replaceChildren(
      h('div.veil', { onclick: p.stay ? undefined : shut }),
      h(
        `section.sheet.${s.name}${rise ? '.rise' : ''}`,
        { role: 'dialog', 'aria-label': p.title },
        h(
          'header',
          null,
          h('h2', null, p.title),
          p.side ?? null,
          p.stay ? null : btn('round.close', 'Close', shut, ic('close', 24)),
        ),
        p.tabs
          ? h(
              'nav.tabs',
              null,
              p.tabs.map(([id, name, on, dot]) =>
                btn(
                  `tab${on ? ' on' : ''}${dot ? ' dot' : ''}`,
                  name,
                  () => {
                    this.sound.play('tick');
                    this.redraw(id);
                  },
                  name,
                ),
              ),
            )
          : null,
        body,
        p.foot ? h('footer', null, p.foot) : null,
      ),
    );
    body.scrollTop = this.sheetTop;
  }

  // ---- The bar at the top and the buttons at the bottom ----

  fresh(): void {
    this.dirty |= 2;
  }
  private drawHud(): void {
    const g = this.game,
      s = g.hill.s,
      day = this.phase === 'day',
      q = day ? g.hill.today : g.hill.guess(1),
      el = this.el.hud;
    this.marks();
    this.root.dataset.phase = this.phase;
    this.root.classList.toggle('summer', s.summer);
    if (this.phase === 'title') {
      el.replaceChildren();
      this.title();
      return;
    }
    if (this.phase === 'night') return el.replaceChildren();
    const here = heartsFor(s.level),
      f = pct(s.hearts - here, heartsFor(s.level + 1) - here),
      goals = g.goals();
    this.cashEl = h('b', null, cash(this.shown));
    this.crowdEl = null;
    this.sunEl = null;
    this.last = { crowd: -1, sun: -1, face: '' };
    const top = h(
      'div.top',
      null,
      btn('pill.money', 'Money', () => this.openSheet('book', 'days'), ic('coin', 24), this.cashEl),
      day
        ? (this.crowdEl = h('div.pill.crowd'))
        : btn(
            'pill.fame',
            `Renown ${s.level}`,
            () => this.openSheet('fame'),
            ring(f, 34, h('b', null, s.level)),
            ic('heart', 18),
          ),
      h('span.fill'),
      btn(
        'pill.when',
        q ? SKY[q.sky].name : 'Season',
        () => this.openSheet(day ? 'book' : s.summer ? 'summer' : 'tonight', day ? 'season' : null),
        ic(s.summer ? 'sun' : q ? this.skyIcon(q.sky) : 'sun', 26),
        h('span', null, s.summer ? 'Summer' : `Day ${s.day}`),
      ),
      btn('round.gear', 'Settings', () => this.openSheet('settings'), ic('gear', 26)),
    );
    const list = btn(
      'goals',
      'Goals',
      () => this.openSheet('book', 'goals'),
      ...goals.map((a) =>
        h(
          `div.goal.${a.tier}`,
          null,
          ring(pct(a.have, a.want), 26, ic(a.icon, 15)),
          h('span', null, a.text),
          a.want > 1 && !a.day
            ? h('em', null, this.count(a.icon === 'coin' || (a.go === 'part' && a.want > 9), a.have, a.want))
            : null,
        ),
      ),
    );
    const side = h(
      'div.side',
      null,
      g.save.range.open && !day
        ? btn(
            `round.map${g.save.range.choose.length ? ' dot' : ''}`,
            'The range',
            () => this.openSheet('book', 'range'),
            ic('map', 26),
          )
        : null,
      !day && this.undos.length
        ? btn('round.undo', `Undo: ${this.undos.at(-1)!.label}`, () => this.undo(), ic('undo', 26))
        : null,
    );
    el.replaceChildren(top, list, side, (day ? this.dayBar() : this.dock()) as Node);
  }
  private count(money: boolean, a: number, b: number): string {
    return money
      ? `${cash(a)} of ${cash(b)}`
      : `${Math.floor(a).toLocaleString('en-US')} of ${b.toLocaleString('en-US')}`;
  }
  skyIcon(k: string): string {
    return (
      (
        {
          clear: 'sun',
          cloud: 'cloud',
          snow: 'snowing',
          storm: 'storm',
          wind: 'wind',
          cold: 'cold',
          fog: 'fog',
          thaw: 'thaw',
        } as Record<string, string>
      )[k] ?? 'sun'
    );
  }
  /** Something here has not been looked at yet. */
  isNew(id: string): boolean {
    return !this.game.save.seen[`new:${id}`];
  }
  private dock(): Kid {
    const g = this.game,
      s = g.hill.s,
      b = (icon: string, name: string, go: () => void, dot = false) =>
        btn(`tool${dot ? ' dot' : ''}`, name, go, ic(icon, 30), h('span', null, name)),
      kinds = Object.keys(BUILDS).some((k) => g.has(k) && this.isNew(k)),
      lifts = Object.keys(LIFTS).some((k) => g.has(k) && this.isNew(k)),
      ready = !g.ready(),
      first = !g.save.seen.opened;
    return h(
      'nav.dock',
      null,
      h(
        'div.tools',
        null,
        b('run', 'Run', () => this.setTool(new RunTool(this))),
        b('lift', 'Lift', () => this.openSheet('lifts'), lifts && s.runs.length > 0 && !first),
        b('house', 'Build', () => this.openSheet('builds'), kinds && !first),
        b(
          'people',
          'People',
          () => this.openSheet('people'),
          g.places() > g.save.crew.length && this.isNew(`crew${g.places()}`),
        ),
        b('book', 'Book', () => this.openSheet('book', 'goals'), g.save.range.choose.length > 0),
      ),
      btn(
        `big${ready && first ? ' pulse' : ''}${ready ? '' : ' off'}`,
        s.summer ? 'Next winter' : first ? 'Open the lifts' : 'Tonight',
        () => (s.summer ? this.openSheet('summer') : first || !ready ? this.open() : this.openSheet('tonight')),
        ic(s.summer ? 'snow' : first ? 'play' : 'moon', 28),
        h('span', null, s.summer ? 'Winter' : first ? 'Open' : 'Tonight'),
      ),
    );
  }
  private dayBar(): Kid {
    this.sunEl = h('i.sun', null, ic('sun', 24));
    const sp = (n: number) =>
      btn(`sp${this.speed === n && !this.paused ? ' on' : ''}`, `Speed ${n}`, () => this.setSpeed(n), `${n}×`);
    return h(
      'nav.dock.daybar',
      null,
      h('div.track', null, h('span', { style: `width:${(OPEN / this.game.day!.end) * 100}%` }), this.sunEl),
      h(
        'div.tools',
        null,
        btn(
          `sp.pp${this.paused ? ' on' : ''}`,
          this.paused ? 'Go on' : 'Pause',
          () => this.pause(),
          ic(this.paused ? 'play' : 'pause', 26),
        ),
        sp(1),
        sp(2),
        sp(4),
      ),
      btn(
        `big.skip${this.skipping ? ' off' : ''}`,
        'Skip to evening',
        () => this.skip(),
        ic('skip', 26),
        h('span', null, 'Evening'),
      ),
    );
  }
  private title(): void {
    const g = this.game,
      fresh = !g.hill.s.runs.length && !g.save.days;
    this.el.over.replaceChildren(
      h(
        'div.title',
        null,
        h('div.logo', { role: 'img', 'aria-label': 'First Chair', html: LOGO }),
        h(
          'div.foot',
          null,
          fresh
            ? h('p', null, 'One rope tow. One cocoa shack. A whole mountain.')
            : h(
                'p',
                null,
                `${g.hill.s.name}, ${g.hill.s.summer ? `summer after season ${g.hill.s.season}` : `season ${g.hill.s.season}, day ${g.hill.s.day}`}`,
              ),
          btn(
            'go.play',
            fresh ? 'Play' : 'Continue',
            () => this.start(),
            ic('play', 26),
            h('span', null, fresh ? 'Play' : 'Continue'),
          ),
          btn('quiet', 'Settings', () => this.openSheet('settings'), ic('gear', 22), h('span', null, 'Settings')),
        ),
      ),
    );
  }

  // ---- Every frame ----

  frame(dt: number): void {
    const { view: v, scene: s, game: g } = this;
    if (this.dirty && !this.held) {
      const d = this.dirty;
      this.dirty = 0;
      if (d & 2) this.drawHud();
      if (d & 1 && this.tool) {
        this.el.tool.replaceChildren(h('div.paper', null, this.tool.card()));
        const b = this.el.bar.querySelector('.buy');
        if (b) {
          b.classList.toggle('off', !this.tool.can());
        }
      }
    }
    if (this.phase === 'night') {
      this.nightT += dt;
      if (this.nightT > this.nightFor) this.morning();
    }
    if (this.phase === 'day' && g.day) this.play(dt);
    this.moveCam(dt);
    this.live(dt);
    const d = this.phase === 'day' ? g.day : null,
      wx = g.hill.today;
    v.day = d;
    v.mix = this.paused ? 1 : Math.min(1, this.acc);
    v.calm = settings.calm;
    v.few = settings.few;
    v.summer += ((g.hill.s.summer ? 1 : 0) - v.summer) * Math.min(1, dt * 1.5);
    const dark = !!g.hill.mods.dark,
      tod =
        dark && !g.hill.s.summer
          ? 0.985
          : this.phase === 'night'
            ? 0.985
            : d
              ? skyAt(d.t, d.evening, dark)
              : g.hill.s.summer
                ? 0.42
                : this.tool || this.phase === 'title'
                  ? 0.79
                  : 0.83;
    v.tod =
      this.phase === 'night' || Math.abs(tod - v.tod) > 0.5
        ? tod
        : v.tod + (tod - v.tod) * Math.min(1, dt * (d ? 8 : 2.4));
    v.nature = g.peak?.twists[0] ?? '';
    const gl = d ? g.hill.gloom() : 0.05;
    v.gloom += (gl - v.gloom) * Math.min(1, dt * 1.6);
    if (this.phase !== 'night') {
      const f = d && wx.snow > 0 ? Math.min(1, wx.snow / 22) : 0;
      v.fall += (f - v.fall) * Math.min(1, dt);
      if (v.fall < 0.01) v.fall = 0;
    }
    v.wind = Math.min(1, (d ? wx.wind : 1.5) / 8);
    v.rings = [];
    v.grips = [];
    v.hint = [];
    v.ghost = null;
    v.draft = null;
    v.slopes = 0;
    v.pick = this.sel?.kind === 'skier' ? this.sel.id : 0;
    this.tool?.show(v);
    this.mark(v);
    s.frame(dt, v);
    if (this.saveSoon && (this.saveSoon -= dt) <= 0) this.save();
    this.sound.mood({
      phase: g.hill.s.summer ? 'summer' : this.phase,
      crowd: d ? d.crowd() : 0,
      wind: v.wind,
      lifts: g.hill.s.lifts.length,
      speed: this.paused ? 0 : this.speed,
      tod: v.tod,
      busy: this.sheet || this.slides.length ? 1 : 0,
    });
  }
  private mark(v: View): void {
    const g = this.game.hill,
      s = this.sel;
    if (s?.kind === 'run') {
      const r = g.run(s.id);
      if (r) v.hint = this.dots(r.pts);
    }
    if (s?.kind === 'build') {
      const b = g.build(s.id);
      if (b) v.rings.push({ x: b.x, y: b.y + 4, on: 1 });
    }
    if (s?.kind === 'lift') {
      const l = g.lift(s.id);
      if (l) v.rings.push({ x: l.a[0], y: l.a[1], on: 1 }, { x: l.b[0], y: l.b[1], on: 1 });
    }
    if (this.tool instanceof RunTool && !g.s.runs.length && !this.tool.raw.length) {
      const l = g.s.lifts.find((x) => x.b);
      const key = `${l?.id}`;
      if (l && this.pathVer !== key) {
        this.pathVer = key;
        this.path = wayDown(g, l.b, 0.7) ?? [];
      }
      if (l) v.hint = this.dots(this.path);
    }
  }
  /** Turns a line on the map into dots an even step apart on the screen, with its corners rounded off. */
  private dots(pts: Pt[]): Pt[] {
    if (pts.length < 3) return pts;
    let p = pts;
    for (let n = 0; n < 2; n++)
      p = p.map((q, i) =>
        i && i < p.length - 1
          ? [(p[i - 1][0] + q[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + q[1] * 2 + p[i + 1][1]) / 4]
          : q,
      );
    const t = this.scene.t,
      step = 21 / this.scene.cam.z,
      out: Pt[] = [p[0]];
    let left = step;
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]],
        len = Math.hypot(b[0] - a[0], t.sy(...b) - t.sy(...a));
      let at = 0;
      while (len - at >= left) {
        at += left;
        left = step;
        const f = at / len;
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
      left -= len - at;
    }
    return out;
  }
  /** Numbers that move on their own. */
  private live(dt: number): void {
    const c = this.game.hill.s.cash;
    if (this.cashEl && Math.abs(c - this.shown) > 0.5) {
      this.shown += (c - this.shown) * Math.min(1, dt * 7);
      if (Math.abs(c - this.shown) < 1) this.shown = c;
      const t = cash(this.shown);
      if (this.cashEl.textContent !== t) this.cashEl.textContent = t;
      this.cashEl.classList.toggle('red', this.shown < 0);
    }
    const d = this.game.day;
    if (d && this.crowdEl) {
      const n = d.crowd();
      let j = 0,
        m = 0;
      for (const k of d.sk)
        if (k.st && k.st !== 7) {
          j += k.joy;
          m++;
        }
      const face = !m ? 'glad' : j / m > 60 ? 'glad' : j / m > 48 ? 'meh' : 'sad';
      if (n !== this.last.crowd || face !== this.last.face) {
        this.last.crowd = n;
        this.last.face = face;
        this.crowdEl.replaceChildren(ic(face, 24), h('b', null, n));
      }
    }
    if (d && this.sunEl) {
      const x = Math.round((d.t / d.end) * 1000) / 10;
      if (x !== this.last.sun) {
        this.last.sun = x;
        this.sunEl.style.left = `${Math.min(100, x)}%`;
      }
    }
    if (this.sel?.kind === 'skier' && this.frames++ % 20 === 0 && !this.held) this.drawCard();
  }

  // ---- Writing it down ----

  soon(): void {
    if (!this.saveSoon) this.saveSoon = 0.5;
  }
  save(): void {
    this.saveT = 0;
    this.saveSoon = 0;
    if (this.lost || !this.game || (this.phase === 'title' && !this.game.save.days && !this.game.hill.s.runs.length))
      return;
    // Cards still waiting to be read are written down with the rest.
    const g = this.game,
      unread = this.slides.flatMap((s) => s.news ?? []);
    g.news.unshift(...unread);
    const text = write(g, this.keeper.stamp());
    g.news.splice(0, unread.length);
    const was = this.keeper.failed;
    if (!this.keeper.keep(text) && !was) this.say('This device has no room to save. Copy your game from Settings');
    void mirror(text);
  }
  /** Time counts only while the game is being played. */
  spend(dt: number): void {
    this.spent += dt;
    if (this.spent > 1) {
      this.game.save.secs += Math.floor(this.spent);
      this.spent %= 1;
    }
  }
  /** Drops the drawing size when a phone cannot keep up, and never so far that it looks poor. */
  pace(ms: number): void {
    this.slow = this.slow * 0.96 + (ms > 21 ? 1 : ms < 14 ? -0.25 : 0) * 0.04;
    const s = this.scene;
    if (this.slow > 0.45 && s.quality > 0.62) {
      s.quality = Math.max(0.6, s.quality - 0.12);
      this.slow = 0;
      s.size(s.w, s.h, s.dpr);
    }
  }
  esc(): void {
    if (this.slides.length) return;
    if (this.sheet) {
      if (!PANELS[this.sheet.name](this, this.sheet.arg).stay) this.closeSheet();
      return;
    }
    if (this.tool) return this.setTool(null);
    if (this.sel) this.select(null);
  }
  key(e: KeyboardEvent): boolean {
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      this.esc();
      return true;
    }
    if (this.slides.length || this.sheet || this.phase === 'title') {
      if (k === 'enter' || k === ' ') {
        const b = this.root.querySelector<HTMLElement>('.slides .go, .sheets footer .go, .title .play');
        if (b && document.activeElement?.tagName !== 'BUTTON') {
          b.click();
          return true;
        }
      }
      return false;
    }
    const step = 90;
    if (k === 'arrowleft' || k === 'a') this.pan(step, 0);
    else if (k === 'arrowright' || k === 'd') this.pan(-step, 0);
    else if (k === 'arrowup' || k === 'w') this.pan(0, step);
    else if (k === 'arrowdown' || k === 's') this.pan(0, -step);
    else if (k === '+' || k === '=') this.zoomAt(this.scene.w / 2, this.scene.h / 2, 1.2);
    else if (k === '-') this.zoomAt(this.scene.w / 2, this.scene.h / 2, 1 / 1.2);
    else if (this.phase === 'day') {
      if (k === ' ') this.pause();
      else if (k === '1' || k === '2') this.setSpeed(+k);
      else if (k === '3' || k === '4') this.setSpeed(4);
      else return false;
    } else if (this.phase === 'evening') {
      if (k === 'r') this.setTool(new RunTool(this));
      else if (k === 'l') this.openSheet('lifts');
      else if (k === 'b') this.openSheet('builds');
      else if (k === 'p') this.openSheet('people');
      else if (k === 'u' || (k === 'z' && (e.ctrlKey || e.metaKey))) this.undo();
      else if (k === 'enter' && this.tool) this.confirmTool();
      else if (k === 'enter') this.go('tonight');
      else return false;
    } else return false;
    this.goal = null;
    return true;
  }
}
export { GRIP, PAINTS };
const LOGO = `<svg viewBox="0 0 640 400" aria-hidden="true"><path d="M-40 52L680 4" stroke="#26325a" stroke-width="7" fill="none"/><g transform="translate(508 15)"><path d="M0 0v46q0 14-14 14h-36" stroke="#26325a" stroke-width="8" fill="none" stroke-linecap="round" transform="translate(14 0)"/><rect x="-13" y="-12" width="54" height="17" rx="7" fill="#26325a"/></g><g font-family="Chair, Impact, sans-serif" text-anchor="middle" stroke-linejoin="round"><g font-size="200"><text x="292" y="204" fill="none" stroke="#26325a" stroke-width="30">FIRST</text><text x="320" y="376" fill="none" stroke="#26325a" stroke-width="30">CHAIR</text><text x="292" y="211" fill="#1a2344" stroke="#1a2344" stroke-width="30" opacity=".001">FIRST</text><text x="292" y="204" fill="#fff6e0">FIRST</text><text x="320" y="376" fill="#f5c044">CHAIR</text></g></g></svg>`;
