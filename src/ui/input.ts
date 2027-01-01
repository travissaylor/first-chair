import type { App } from './app.ts';

interface Finger {
  x: number;
  y: number;
  x0: number;
  y0: number;
  t: number;
}
/**
 * Decides what each finger means, once, when it goes down. A finger on a tool's handle belongs to the tool until it lifts.
 * Any other finger moves the view. A second finger always means the view, and lets go of the tool unharmed.
 */
export class Input {
  mode: 'none' | 'tool' | 'pan' | 'pinch' = 'none';
  private on = new Map<number, Finger>();
  private moved = false;
  /** Which edges the finger has been clear of: right, left, bottom, top. */
  private away = [false, false, false, false];
  private vx = 0;
  private vy = 0;
  private at = 0;
  private mouse: [number, number] | null = null;
  private gap = 1;
  private mx = 0;
  private my = 0;
  constructor(
    readonly app: App,
    readonly el: HTMLElement,
  ) {
    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    el.addEventListener('pointerup', (e) => this.up(e, true));
    el.addEventListener('pointercancel', (e) => this.up(e, false));
    el.addEventListener('pointerleave', () => {
      this.mouse = null;
      app.hover(null);
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const k = Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.012 : 0.0016));
        if (e.shiftKey) app.pan(-(e.deltaX || e.deltaY), 0);
        else app.zoomAt(e.clientX, e.clientY, k);
      },
      { passive: false },
    );
  }
  /** Is a finger down that must not be interrupted? */
  get busy(): boolean {
    return this.mode !== 'none';
  }
  private down(e: PointerEvent): void {
    if (e.pointerType === 'mouse' && e.button === 2) return;
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* the finger has already gone */
    }
    this.on.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp });
    this.app.still();
    this.app.hover(null);
    if (this.on.size === 1) {
      this.moved = false;
      this.vx = this.vy = 0;
      this.at = e.timeStamp;
      this.mode = this.app.tool?.grab(e.clientX, e.clientY) ? 'tool' : 'pan';
      this.away.fill(false);
      if (this.mode === 'tool') this.app.freshCard();
    } else if (this.on.size === 2) {
      if (this.mode === 'tool') this.app.tool?.drop();
      this.mode = 'pinch';
      this.moved = true;
      [this.mx, this.my, this.gap] = this.two();
    }
  }
  private two(): [number, number, number] {
    const [a, b] = [...this.on.values()];
    return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(20, Math.hypot(a.x - b.x, a.y - b.y))];
  }
  private move(e: PointerEvent): void {
    const f = this.on.get(e.pointerId);
    if (!f) {
      if (e.pointerType === 'mouse') {
        this.mouse = [e.clientX, e.clientY];
        this.app.hover(this.mouse);
      }
      return;
    }
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    if (this.mode === 'tool') {
      this.moved = true;
      const more = e.getCoalescedEvents?.() ?? [];
      for (const c of more.length ? more : [e]) this.app.tool?.drag(c.clientX, c.clientY);
      return;
    }
    if (this.mode === 'pinch' && this.on.size >= 2) {
      const [x, y, g] = this.two();
      this.app.pan(x - this.mx, y - this.my);
      this.app.zoomAt(x, y, g / this.gap);
      this.mx = x;
      this.my = y;
      this.gap = g;
      return;
    }
    if (this.mode !== 'pan') return;
    if (!this.moved) {
      if (Math.hypot(f.x - f.x0, f.y - f.y0) < (e.pointerType === 'mouse' ? 4 : 9)) return;
      this.moved = true;
      this.app.pan(f.x - f.x0, f.y - f.y0);
      this.at = e.timeStamp;
      return;
    }
    this.app.pan(dx, dy);
    const dt = Math.max(1, e.timeStamp - this.at);
    this.at = e.timeStamp;
    this.vx = this.vx * 0.5 + (dx / dt) * 0.5;
    this.vy = this.vy * 0.5 + (dy / dt) * 0.5;
  }
  private up(e: PointerEvent, real: boolean): void {
    const f = this.on.get(e.pointerId);
    if (!f) return;
    this.on.delete(e.pointerId);
    if (this.mode === 'pinch') {
      if (this.on.size === 1) {
        this.mode = 'pan';
        this.moved = true;
        this.vx = this.vy = 0;
      } else if (!this.on.size) this.mode = 'none';
      return;
    }
    if (this.on.size) return;
    const was = this.mode;
    this.mode = 'none';
    if (was === 'tool') {
      this.app.tool?.drop();
      return;
    }
    if (was !== 'pan') return;
    if (!this.moved) {
      if (real && e.timeStamp - f.t < 700) this.app.tap(f.x, f.y);
      return;
    }
    if (e.timeStamp - this.at < 60) this.app.glide(this.vx * 1000, this.vy * 1000);
  }
  /**
   * Near the edge of the screen the view follows the finger, so a run can be longer than the screen. An edge only
   * pulls once the finger has been away from it, so starting close to one never moves anything.
   */
  tick(dt: number): void {
    if (this.mode !== 'tool' || !this.moved) return;
    const f = [...this.on.values()][0];
    if (!f) return;
    const { w, h } = this.app.scene,
      E = Math.min(74, h * 0.14),
      p = this.app.pads(),
      pull = (side: number, deep: number) => {
        if (deep <= 0) this.away[side] = true;
        return deep > 0 && this.away[side] ? Math.min(1.3, deep / E) : 0;
      },
      x = pull(0, f.x - w + E) - pull(1, E - f.x),
      y = pull(2, f.y - (h - p.b * 0.75) + E) - pull(3, p.t + E - f.y);
    if (!x && !y) return;
    this.app.pan(-x * 330 * dt, -y * 330 * dt);
    this.app.tool?.drag(f.x, f.y);
  }
  drop(): void {
    if (this.mode === 'tool') this.app.tool?.drop();
    this.on.clear();
    this.mode = 'none';
  }
}
