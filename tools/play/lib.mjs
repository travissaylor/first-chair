// Drives the real page with real touches, the way a thumb would.
import { chromium, webkit } from 'playwright';
export const URL0 = process.env.PLAY_URL ?? 'http://localhost:5220/first-chair/';
export const SIZES = {
  phone: [390, 844],
  small: [360, 640],
  side: [844, 390],
  laptop: [1366, 768],
  tablet: [820, 1180],
  card: [1200, 630],
};
export async function open({
  size = 'phone',
  engine = 'chromium',
  dpr = 2,
  touch = size !== 'laptop' && size !== 'card',
  save = null,
  query = '?photo',
  throttle = 0,
} = {}) {
  const b =
      engine === 'webkit'
        ? await webkit.launch()
        : await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }),
    [width, height] = SIZES[size],
    ctx = await b.newContext({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      hasTouch: touch,
      isMobile: touch && engine === 'chromium',
    }),
    page = await ctx.newPage(),
    errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(`${e.message} ${(e.stack ?? '').split('\n')[1] ?? ''}`));
  if (save)
    await page.addInitScript((s) => {
      if (!sessionStorage.getItem('put')) {
        sessionStorage.setItem('put', '1');
        localStorage.setItem('firstchair.a', s);
        localStorage.removeItem('firstchair.b');
      }
    }, save);
  await page.goto(URL0 + query);
  await page.waitForFunction(() => globalThis.app && document.getElementById('load').hidden, null, { timeout: 60000 });
  const cdp = engine === 'chromium' ? await ctx.newCDPSession(page) : null;
  if (throttle && cdp) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  const wait = (ms) => page.waitForTimeout(ms),
    pt = (x, y, id = 0) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 });
  const t = {
    page,
    ctx,
    b,
    errors,
    cdp,
    wait,
    width,
    height,
    shot: (name) => page.screenshot({ path: `dev/shots/${name}.png` }),
    close: () => b.close(),
    /** One finger along a path of points. */
    async drag(pts, { step = 12, hold = 0 } = {}) {
      const all = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [a, c] = [pts[i - 1], pts[i]],
          n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / step));
        for (let k = 1; k <= n; k++) all.push([a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
      }
      if (cdp && touch) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(...all[0])] });
        for (const p of all.slice(1)) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt(...p)] });
          await wait(8);
        }
        if (hold) await wait(hold);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.mouse.move(...all[0]);
        await page.mouse.down();
        for (const p of all.slice(1)) {
          await page.mouse.move(...p);
          await wait(8);
        }
        if (hold) await wait(hold);
        await page.mouse.up();
      }
      await wait(60);
    },
    async pinch(x, y, a, c) {
      const f = (d) => [pt(x - d / 2, y, 0), pt(x + d / 2, y, 1)];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: f(a).slice(0, 1) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: f(a) });
      for (let i = 1; i <= 14; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: f(a + ((c - a) * i) / 14) });
        await wait(10);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await wait(80);
    },
    async tapAt(x, y) {
      if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await wait(60);
    },
    /** Taps the middle of something, and complains if anything else is lying on top of it there. */
    async tap(sel, { ms = 5000 } = {}) {
      const l = typeof sel === 'string' ? page.locator(sel).first() : sel;
      let r;
      for (let i = 0; i < 6; i++) {
        await l.waitFor({ state: 'visible', timeout: ms });
        r = await l.evaluate(async (el) => {
          await Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect.getTiming().iterations !== Infinity && a.effect.target?.contains(el))
              .map((a) => a.finished.catch(() => 0)),
          );
          const q = el.getBoundingClientRect(),
            x = q.left + q.width / 2,
            y = q.top + q.height / 2,
            hit = document.elementFromPoint(x, y);
          return {
            x,
            y,
            w: q.width,
            h: q.height,
            ok: !!hit && (hit === el || el.contains(hit)),
            by: hit ? `${hit.tagName}.${hit.className}` : 'nothing',
          };
        });
        if (r.w) break;
      }
      if (!r.ok) throw new Error(`${sel} is covered by ${r.by} at ${Math.round(r.x)},${Math.round(r.y)}`);
      await t.tapAt(r.x, r.y);
      await wait(60);
      return r;
    },
    ev: (f, a) => page.evaluate(f, a),
    at: (x, y, up = 0) => page.evaluate(([x, y, up]) => app.scene.toScreen(x, y, up), [x, y, up]),
    phase: () => page.evaluate(() => app.phase),
    async clear(max = 12) {
      for (let i = 0; i < max; i++) {
        await wait(140);
        if (await page.locator('.slides .go').count()) await t.tap('.slides .go');
        else if (await page.locator('.slides .answer').count()) await t.tap('.slides .answer');
        else if (!(await page.evaluate(() => !!app.slide))) return;
      }
    },
  };
  return t;
}
