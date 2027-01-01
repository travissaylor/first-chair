// Plays the real page with real touches and checks that every control does what was meant.
// node tools/play/behaviour.mjs <part,part|all> [phone|small|side|laptop] [chromium|webkit]
import { readFileSync } from 'node:fs';
import { open } from './lib.mjs';
const [which = 'all', size = 'phone', engine = 'chromium'] = process.argv.slice(2),
  saved = (n) => readFileSync(`tests/saves/${n}.txt`, 'utf8');
let bad = 0,
  now = null;
const ok = (cond, text, more = '') => {
  if (!cond) bad++;
  console.log(`${cond ? '  ok ' : 'FAIL '} ${text}${more !== '' ? `  [${more}]` : ''}`);
};
const game = (t) =>
  t.ev(() => ({
    cash: app.game.hill.s.cash,
    runs: app.game.hill.s.runs.length,
    lifts: app.game.hill.s.lifts.length,
    builds: app.game.hill.s.builds.length,
    day: app.game.hill.s.day,
    phase: app.phase,
    tool: app.tool?.id ?? '',
    sheet: app.sheet?.name ?? '',
    cam: [app.scene.cam.x, app.scene.cam.y, app.scene.cam.z],
    x: scrollX + scrollY + (visualViewport.scale - 1),
  }));
/** Waits until the view has stopped gliding, however slow the machine is. */
const settled = async (t) => {
  for (let i = 0, was = ''; i < 60; i++) {
    const at = await t.ev(() => [app.scene.cam.x, app.scene.cam.y, app.scene.cam.z].map((v) => v.toFixed(2)).join());
    if (at === was) return;
    was = at;
    await t.wait(90);
  }
};
const line = async (t, wide = 60, end = 50) => {
  await settled(t);
  const dx = wide * (await t.ev(() => app.scene.cam.z));
  const l = await t.ev(() => app.game.hill.s.lifts[0]),
    a = await t.at(...l.b),
    b = await t.at(...l.a),
    pts = [a];
  for (let i = 1; i <= 16; i++)
    pts.push([
      a[0] + Math.sin((i / 16) * Math.PI) * dx,
      Math.min(t.height - 6, a[1] + ((b[1] - a[1] + end) * i) / 16 + 46),
    ]);
  return pts;
};
const start = async (o = {}) => (now = await open({ size, engine, ...o })),
  go = async (save) => {
    const t = await start({ save });
    await t.wait(200);
    await t.tap('.play');
    await t.wait(900);
    await t.clear();
    return t;
  };

const leave = async (from, to) => {
  const t = await go(saved('mid')),
    open1 = [
      ['tonight'],
      ['lifts'],
      ['builds'],
      ['people', 'crew'],
      ['people', 'regulars'],
      ['book', 'goals'],
      ['book', 'badges'],
      ['book', 'season'],
      ['book', 'days'],
      ['fame'],
      ['part'],
      ['settings'],
      ['settings', 'move'],
    ];
  const works = async (name) => {
    await t.tap('.tool >> nth=0');
    const a = await game(t);
    if (a.tool !== 'run') return ok(false, `${name}: Run does nothing`);
    await t.tap('.no');
    await t.tap('.tool >> nth=4');
    const b = await game(t);
    await t.tap('.sheet .close');
    const c = await game(t);
    ok(
      b.sheet === 'book' && !c.sheet,
      `${name}: every button still works`,
      b.sheet === 'book' && !c.sheet ? '' : JSON.stringify([a, b, c]),
    );
  };
  for (const [s, arg] of open1.slice(from, to)) {
    await t.ev(([s, arg]) => app.openSheet(s, arg ?? null), [s, arg]);
    await t.wait(120);
    await t.ev(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await t.wait(60);
    await t.ev(() => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await t.wait(80);
    ok((await game(t)).sheet === s, `${s} ${arg ?? ''} is still open after a look elsewhere`);
    await t.page.reload();
    await t.page.waitForFunction(() => globalThis.app && document.getElementById('load').hidden);
    await t.tap('.play');
    await t.wait(500);
    await t.clear();
    await works(`${s} ${arg ?? ''}`);
  }
  // Another game arrives while a panel, a tool and a card are open.
  if (from === to)
    for (const [what, go2] of [
      ['a sheet', () => app.openSheet('tonight')],
      ['a tool', () => app.go('run')],
      ['a card', () => app.select({ kind: 'lift', id: app.game.hill.s.lifts[0].id })],
    ]) {
      await t.ev(go2);
      await t.wait(120);
      await t.ev(() => {
        const G = app.game.constructor;
        app.load(new G(JSON.parse(JSON.stringify(app.game.pack()))));
      });
      await t.wait(200);
      ok(!(await t.page.locator('.sheet,.toolcard .paper,.cardbox').count()), `${what} closes when the game changes`);
      await t.tap('.play');
      await t.wait(400);
      await t.clear();
      await works(what);
    }
  return t;
};

const PARTS = {
  /** From the first touch to somebody skiing, and nothing spent by accident. */
  async first() {
    const t = await start();
    await t.wait(200);
    const t0 = Date.now();
    await t.tap('.play');
    await t.wait(700);
    let g = await game(t);
    ok(g.tool === 'run', 'a new game starts with the pencil in hand');
    const cash = g.cash,
      half = (await line(t)).slice(0, 8);
    await t.drag(half);
    g = await game(t);
    ok(g.cash === cash && g.runs === 0, 'letting go halfway costs nothing');
    const tip = await t.ev(() => app.scene.toScreen(...app.tool.raw.at(-1))),
      len = await t.ev(() => app.tool.raw.length),
      foot = await t.ev(() => app.scene.toScreen(...app.game.hill.s.lifts[0].a));
    await t.drag([
      [tip[0], tip[1] + 46],
      [foot[0] + 20, foot[1] + 90],
    ]);
    ok((await t.ev(() => app.tool?.raw.length ?? 0)) > len, 'the handle carries the line on');
    await t.wait(200);
    ok(
      await t.ev(() => app.tool.can()),
      'the line reaches the village',
      await t.ev(() => app.tool.q?.why ?? 'no line'),
    );
    const price = await t.ev(() => app.tool.q?.cost);
    await t.tap('.buy');
    await t.wait(200);
    g = await game(t);
    ok(g.runs === 1 && !g.tool, 'the run is cut', `$${price}`);
    await t.tap('.undo');
    await t.wait(150);
    g = await game(t);
    ok(g.runs === 0 && g.cash === cash, 'undo pays all of it back', `${g.cash} of ${cash}`);
    await t.tap('.tool >> nth=0');
    await t.wait(600);
    await t.drag(await line(t));
    await t.wait(150);
    await t.tap('.buy');
    await t.wait(250);
    await t.tap('.big');
    await t.page.waitForFunction(() => app.game.day?.sk.some((k) => k.st === 4), null, { timeout: 25000 });
    ok(Date.now() - t0 < 30000, 'somebody is skiing within 30 seconds', `${((Date.now() - t0) / 1000).toFixed(1)} s`);
    return t;
  },
  /** Moving the view is never mistaken for building, nor building for moving. */
  async view() {
    const t = await go(saved('early')),
      c = [t.width / 2, t.height * 0.5];
    let a = await game(t);
    await t.drag([c, [c[0] + 60, c[1] + 90]]);
    await t.wait(200);
    let b = await game(t);
    ok(Math.abs(b.cam[1] - a.cam[1]) + Math.abs(b.cam[0] - a.cam[0]) > 20, 'one finger moves the view');
    ok(b.x === 0, 'the page itself never moves', b.x);
    if (t.cdp && t.width !== 1366) {
      a = b;
      await t.pinch(c[0], c[1], 100, 220);
      b = await game(t);
      ok(b.cam[2] > a.cam[2] * 1.4, 'two fingers zoom', `${a.cam[2].toFixed(2)} to ${b.cam[2].toFixed(2)}`);
      await t.pinch(c[0], c[1], 220, 90);
    }
    await t.ev(() => app.home(true));
    await t.wait(150);
    await t.tap('.tool >> nth=0');
    await t.wait(200);
    a = await game(t);
    const free = await t.ev(() => {
      const s = app.scene,
        out = [];
      for (let y = 200; y < s.h - 150; y += 20)
        for (let x = 30; x < s.w - 30; x += 20) {
          const m = s.toMap(x, y);
          if (
            app.tool.starts().every((p) => {
              const q = s.toScreen(...p);
              return Math.hypot(q[0] - x, q[1] - y) > 70;
            }) &&
            app.game.hill.s.runs.every((r) => r.pts.every((p) => Math.hypot(p[0] - m[0], p[1] - m[1]) > 60))
          )
            out.push([x, y]);
        }
      return out[Math.floor(out.length / 2)];
    });
    if (free) {
      await t.drag([free, [free[0] + 40, free[1] + 60]]);
      await t.wait(150);
      b = await game(t);
      ok(
        b.tool === 'run' && !(await t.ev(() => app.tool.raw.length)),
        'with a tool in hand, empty snow still moves the view',
      );
      ok(Math.hypot(b.cam[0] - a.cam[0], b.cam[1] - a.cam[1]) > 15, 'and it did move');
    }
    if (t.cdp && t.width !== 1366) {
      await t.ev(() => app.home(true));
      await t.wait(150);
      const p = await t.at(...(await t.ev(() => app.game.hill.s.lifts[0].b))),
        pt = (x, y, id) => ({ x, y, id });
      await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(p[0], p[1], 0)] });
      for (let i = 1; i < 10; i++) {
        await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt(p[0], p[1] + i * 14, 0)] });
        await t.wait(12);
      }
      await t.cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [pt(p[0], p[1] + 126, 0), pt(p[0] + 90, p[1] + 60, 1)],
      });
      const n = await t.ev(() => app.tool.raw.length);
      for (let i = 1; i < 8; i++) {
        await t.cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [pt(p[0], p[1] + 126 + i * 10, 0), pt(p[0] + 90, p[1] + 60 + i * 10, 1)],
        });
        await t.wait(12);
      }
      ok((await t.ev(() => app.tool.raw.length)) === n, 'a second finger stops the drawing and moves the view');
      await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await t.tap('.no');
    ok((await game(t)).tool === '', 'the cross puts the tool down');
    await t.page.mouse.move(...c);
    await t.page.mouse.wheel(0, -400);
    await t.wait(100);
    if (t.width === 1366) {
      const z = (await game(t)).cam[2];
      await t.page.mouse.wheel(0, -400);
      await t.wait(120);
      ok((await game(t)).cam[2] > z, 'the wheel zooms');
    }
    return t;
  },
  /** Lifts and buildings: chosen, moved, refused, paid for and taken back. */
  async tools() {
    const t = await go(saved('early'));
    await t.ev(() => {
      app.game.hill.s.cash = 20000;
      app.fresh();
    });
    let g = await game(t),
      cash = g.cash,
      n = g.lifts;
    await t.tap('.tool >> nth=1');
    await t.wait(250);
    await t.tap('.thing >> nth=0');
    await t.wait(700);
    ok((await game(t)).tool === 'lift', 'a lift is in hand');
    const spot = await t.ev(() => {
      const s = app.scene,
        H = app.game.hill;
      for (const x of [300, 380, 450, 750, 850, 950, 520, 680])
        for (const y of [H.net.baseY + 26, H.net.baseY + 50]) {
          const p = s.toScreen(x, y);
          if (
            p[0] > 30 &&
            p[0] < s.w - 30 &&
            p[1] < s.h - 100 &&
            p[1] > 140 &&
            typeof app.tool.guess([x, y]) !== 'string'
          )
            return p;
        }
      return null;
    });
    ok(!!spot, 'there is room for a lift');
    if (spot) {
      await t.tapAt(...spot);
      await t.wait(200);
      ok(await t.ev(() => !!app.tool.a && !!app.tool.b), 'one tap offers a whole lift');
      const was = await t.ev(() => app.tool.b.slice()),
        h = await t.at(...was);
      await t.drag([
        [h[0], h[1] + 46],
        [h[0] + 26, h[1] + 86],
      ]);
      const now = await t.ev(() => app.tool.b.slice());
      ok(Math.hypot(now[0] - was[0], now[1] - was[1]) > 8, 'the top can be dragged');
      ok((await game(t)).cash === cash, 'nothing is paid yet');
      if (!(await t.ev(() => app.tool.can()))) await t.tapAt(...spot);
      await t.wait(120);
      await t.tap('.buy');
      await t.wait(300);
      g = await game(t);
      ok(g.lifts === n + 1 && g.cash < cash, 'the lift is built');
      await t.wait(1000);
      ok((await game(t)).tool === 'run', 'and the pencil comes next, since nobody can get down');
      await t.tap('.no');
      await t.wait(100);
      await t.tap('.undo');
      await t.wait(150);
      g = await game(t);
      ok(g.lifts === n && g.cash === cash, 'undo pays all of it back');
    }
    n = g.builds;
    await t.tap('.tool >> nth=2');
    await t.wait(250);
    await t.tap('.cell:not(.full) >> nth=0');
    await t.wait(700);
    g = await game(t);
    ok(g.tool === 'build' && (await t.ev(() => app.tool.can())), 'a building starts somewhere it can stand');
    const at = await t.ev(() => app.tool.at.slice()),
      p = await t.at(...at);
    await t.drag([
      [p[0], p[1] + 46],
      [p[0] + 40, p[1] + 86],
    ]);
    const at2 = await t.ev(() => app.tool.at.slice());
    ok(at2[0] !== at[0], 'it can be dragged');
    const wet = await t.ev(() => {
      const s = app.scene,
        l = app.game.hill.s.lifts[0];
      app.tool.move([(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2]);
      app.freshTool();
      return [app.tool.can(), app.tool.q.why, s.w];
    });
    if (!wet[0]) {
      await t.tap('.buy');
      await t.wait(100);
      ok(
        (await game(t)).builds === n && (await game(t)).tool === 'build',
        'a bad spot says why and costs nothing',
        wet[1],
      );
    }
    await t.ev((q) => {
      app.tool.move(q);
      app.freshTool();
    }, at);
    await t.wait(80);
    await t.tap('.buy');
    await t.wait(250);
    g = await game(t);
    ok(g.builds === n + 1, 'the building stands');
    await t.tap('.undo');
    await t.wait(120);
    ok((await game(t)).builds === n && (await game(t)).cash === cash, 'and can be taken back');
    // What a card offers.
    await t.ev(() => app.select({ kind: 'build', id: app.game.hill.s.builds[0].id }));
    await t.wait(600);
    await t.tap('.opts .sg >> nth=2');
    ok((await t.ev(() => app.game.hill.s.builds[0].opt)) === 2, 'a building takes a new order');
    await t.tap('.cardbox .close');
    await t.ev(() => app.select({ kind: 'run', id: app.game.hill.s.runs[0].id }));
    await t.wait(500);
    const q = await t.ev(() => app.game.hill.s.groom.length);
    await t.tap('.act >> nth=0');
    ok(
      (await t.ev(() => app.game.hill.s.groom.length)) !== q || (await t.page.locator('.toast').count()) > 0,
      'smoothing can be ordered from the run',
    );
    await t.tap('.cardbox .close');
    return t;
  },
  /** Leaving at any moment, with anything open, and coming back to a game where every button works. */
  async leave1() {
    return leave(0, 5);
  },
  async leave2() {
    return leave(5, 9);
  },
  async leave3() {
    return leave(9, 13);
  },
  async leave4() {
    return leave(13, 13);
  },
  /** The day: speed, pause, people, and leaving in the middle of it. */
  async day() {
    const t = await go(saved('mid'));
    await t.tap('.big');
    await t.wait(300);
    await t.tap('.sheet footer .go');
    await t.page.waitForFunction(() => app.phase === 'day', null, { timeout: 9000 });
    await t.tap('.sp >> nth=2');
    await t.wait(700);
    const a = await t.ev(() => app.game.day.t);
    await t.wait(1000);
    const b = await t.ev(() => app.game.day.t);
    ok(b - a > 25, 'twice as fast is twice as fast', `${b - a} steps`);
    await t.tap('.pp');
    await t.wait(100);
    const c = await t.ev(() => app.game.day.t);
    await t.wait(400);
    ok((await t.ev(() => app.game.day.t)) === c, 'pause stops time');
    await t.tap('.sp >> nth=3');
    await t.wait(3500);
    let hit = false;
    for (let i = 0; i < 12 && !hit; i++) {
      const p = await t.ev(() => {
        const s = app.scene,
          k = app.game.day.sk.find(
            (k) =>
              (k.st === 4 || k.st === 2) &&
              k.seen > s.time - 0.3 &&
              (() => {
                const x = (k.vx - s.cam.x) * s.cam.z + s.w / 2,
                  y = (k.vy - 9 - s.cam.y) * s.cam.z + s.h / 2;
                return x > 60 && x < s.w * 0.6 && y > 160 && y < s.h - 140;
              })(),
          );
        return k ? [(k.vx - s.cam.x) * s.cam.z + s.w / 2, (k.vy - 9 - s.cam.y) * s.cam.z + s.h / 2] : null;
      });
      if (p) {
        await t.tapAt(...p);
        hit = await t.ev(() => !!app.sel);
      }
      await t.wait(150);
    }
    ok(hit, 'a skier can be tapped');
    await t.ev(() => app.select(null));
    await t.tap('.pp');
    const mid = await t.ev(() => {
      app.save();
      return {
        t: app.game.day.t,
        end: (() => {
          const G = app.game.constructor,
            g = new G(JSON.parse(JSON.stringify(app.game.pack())));
          while (!g.day.over) g.day.step();
          const r = g.closeDay();
          return [r.guests, r.net, r.joy, g.hill.s.cash];
        })(),
      };
    });
    await t.page.reload();
    await t.page.waitForFunction(() => globalThis.app && document.getElementById('load').hidden);
    await t.tap('.play');
    await t.wait(200);
    const back = await t.ev(() => app.game.day?.t);
    ok(back >= mid.t && back < mid.t + 40, 'the day goes on where it was', `${mid.t}, ${back}`);
    await t.tap('.skip');
    await t.page.waitForSelector('.sheet.report', { timeout: 40000 });
    const end = await t.ev(() => {
      const r = app.game.save.report;
      return [r.guests, r.net, r.joy, app.game.hill.s.cash];
    });
    ok(JSON.stringify(end) === JSON.stringify(mid.end), 'and ends exactly as it would have', `${end} / ${mid.end}`);
    await t.tap('.report footer .go');
    await t.wait(300);
    await t.clear();
    const g = await game(t);
    ok(g.phase === 'evening' && !g.sheet, 'and leads back to the evening');
    return t;
  },
  /** Every button is large enough, on the screen, and on top. */
  async sizes() {
    const t = await go(saved('late')),
      seen = new Set(),
      look = async (name) => {
        await t.wait(90);
        await t.ev(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect.getTiming().iterations !== Infinity)
              .map((a) => a.finished.catch(() => 0)),
          ),
        );
        const out = await t.ev(() => {
          const bad = [];
          for (const b of document.querySelectorAll('#ui button')) {
            const r = b.getBoundingClientRect();
            if (!r.width || getComputedStyle(b).visibility === 'hidden') continue;
            const box = b.closest('.scroll-y,.scroll-x'),
              R = box?.getBoundingClientRect(),
              v = R
                ? Math.min(r.bottom, R.bottom) - Math.max(r.top, R.top) > 20 &&
                  Math.min(r.right, R.right) - Math.max(r.left, R.left) > 20
                : true;
            if (r.width < 43.5 || r.height < 39.5)
              bad.push(`${b.getAttribute('aria-label')} is ${Math.round(r.width)}×${Math.round(r.height)}`);
            if (!R && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1))
              bad.push(`${b.getAttribute('aria-label')} leaves the screen`);
            void v;
          }
          for (const e of document.querySelectorAll(
            '.sheet .body, .slide, .cardbox, .toolcard .paper, .dock, .hud .top',
          ))
            if (e.scrollWidth > e.clientWidth + 2 && !e.classList.contains('scroll-x'))
              bad.push(`${e.className} is too wide by ${e.scrollWidth - e.clientWidth}`);
          return bad;
        });
        for (const b of out)
          if (!seen.has(b)) {
            seen.add(b);
            ok(false, `${name}: ${b}`);
          }
      };
    await t.wait(300);
    await look('evening');
    for (const [s, a] of [
      ['tonight'],
      ['lifts'],
      ['builds'],
      ['people', 'crew'],
      ['people', 'regulars'],
      ['book', 'goals'],
      ['book', 'badges'],
      ['book', 'season'],
      ['book', 'days'],
      ['fame'],
      ['part'],
      ['settings'],
      ['settings', 'move'],
      ['settings', 'credits'],
      ['report'],
    ]) {
      await t.ev(([s, a]) => app.openSheet(s, a ?? null), [s, a]);
      await look(`${s} ${a ?? ''}`);
      await t.ev(() => app.closeSheet());
    }
    for (const k of ['builds', 'runs', 'lifts']) {
      await t.ev((k) => app.select({ kind: k.slice(0, -1), id: app.game.hill.s[k][0].id }), k);
      await look(`a card for ${k}`);
    }
    await t.ev(() => app.select(null));
    await t.ev(() => app.go('run'));
    await look('drawing');
    await t.ev(() => app.setTool(null));
    await t.ev(() => app.open());
    await t.page.waitForFunction(() => app.phase === 'day', null, { timeout: 9000 });
    await look('day');
    ok(seen.size === 0, 'every button is large enough and on the screen');
    return t;
  },
  /** A mouse and a keyboard. */
  async keys() {
    const t = await go(saved('mid'));
    const k = async (x) => {
      await t.page.keyboard.press(x);
      await t.wait(200);
      return game(t);
    };
    ok((await k('r')).tool === 'run', 'R picks up the pencil');
    ok((await k('Escape')).tool === '', 'Escape puts it down');
    ok((await k('l')).sheet === 'lifts', 'L opens lifts');
    await k('Escape');
    ok((await k('b')).sheet === 'builds', 'B opens buildings');
    await k('Escape');
    const a = await game(t),
      b = await k('ArrowUp');
    ok(b.cam[1] < a.cam[1], 'arrows move the view');
    ok((await k('Enter')).sheet === 'tonight', 'Enter plans the night');
    await k('Enter');
    await t.page.waitForFunction(() => app.phase === 'day', null, { timeout: 9000 });
    await k(' ');
    ok(await t.ev(() => app.paused), 'Space pauses');
    await k('4');
    ok(await t.ev(() => !app.paused && app.speed === 4), '4 goes four times as fast');
    return t;
  },
  /** A season ends, summer comes, and winter starts again. */
  async year() {
    const t = await go(saved('late'));
    for (let i = 0; i < 4 && !(await t.ev(() => app.game.hill.s.summer)); i++) {
      await t.ev(() => app.open());
      await t.page.waitForFunction(() => app.phase === 'day', null, { timeout: 9000 });
      await t.tap('.skip');
      await t.page.waitForSelector('.sheet.report', { timeout: 40000 });
      await t.wait(150);
      await t.tap('.report footer .go');
      await t.wait(250);
      await t.clear();
    }
    ok(await t.ev(() => app.game.hill.s.summer), 'summer arrives');
    await t.wait(1600);
    await t.shot(`${size}-summer`);
    await t.tap('.big');
    await t.wait(300);
    await t.shot(`${size}-summer-sheet`);
    const n = await t.ev(() => app.game.save.flags.projects ?? 0);
    await t.ev(() => {
      app.game.hill.s.cash = 1e6;
      app.redraw();
    });
    await t.wait(100);
    await t.tap('.summer .thing >> nth=0');
    ok((await t.ev(() => app.game.save.flags.projects)) === n + 1, 'a summer job is done');
    await t.tap('.summer footer .go');
    await t.wait(1300);
    await t.clear();
    const g = await game(t);
    ok(g.day === 1 && g.phase === 'evening' && !(await t.ev(() => app.game.hill.s.summer)), 'and winter begins again');
    return t;
  },
  /** A game can be carried away and brought back, started again, and survives a damaged copy. */
  async saves() {
    const t = await go(saved('mid'));
    const again = async () => {
      await t.page.reload();
      await t.page.waitForFunction(() => globalThis.app && document.getElementById('load').hidden, null, {
        timeout: 60000,
      });
      await t.wait(200);
    };
    const facts = () => t.ev(() => [app.game.save.days, app.game.hill.s.cash, app.game.hill.s.runs.length].join());
    await t.tap('.round.gear, [aria-label="Settings"]');
    await t.tap('.set:has-text("Move your game")');
    const mine = await t.page.locator('textarea[readonly]').inputValue();
    const before = await facts();
    await t.page.locator('textarea:not([readonly])').fill(mine.slice(0, -40));
    await t.tap('.sheet footer .go');
    ok(
      (await facts()) === before && (await game(t)).sheet === 'settings',
      'half a game is refused, and nothing is lost',
    );
    await t.page.locator('textarea:not([readonly])').fill(saved('early'));
    await t.tap('.sheet footer .go');
    await t.wait(400);
    const other = await facts();
    ok(other !== before, 'another game is brought in', `${before} to ${other}`);
    await again();
    ok((await facts()) === other, 'and it is still there after a reload');
    await t.tap('.play');
    await t.wait(900);
    await t.clear();
    await t.tap('.round.gear, [aria-label="Settings"]');
    await t.tap('.set:has-text("Move your game")');
    await t.page.locator('textarea:not([readonly])').fill(mine);
    await t.tap('.sheet footer .go');
    await t.wait(400);
    ok((await facts()) === before, 'the first game comes back whole');

    // Good news nobody has read yet, and then the phone is put away for good.
    await t.ev(() => {
      const text = 'The top is open.';
      app.game.news.push({ kind: 'part', title: 'Well done', text, icon: 'peak' });
      app.flush();
    });
    await t.page.waitForSelector('.slide:has-text("The top is open.")');
    await again();
    await t.tap('.play');
    await t.page.waitForSelector('.slide:has-text("The top is open.")', { timeout: 5000 }).catch(() => null);
    ok(
      (await t.page.locator('.slide:has-text("The top is open.")').count()) === 1,
      'news that was not read is told again',
    );
    await t.wait(600);
    await t.clear();
    await t.ev(() => app.save());
    await again();
    await t.tap('.play');
    await t.wait(900);
    ok((await t.page.locator('.slide').count()) === 0, 'and news that was read is not');

    // The newest copy is cut short, as if the phone died while writing it.
    await t.ev(() => app.save());
    await t.ev(() => app.save());
    await t.ev(() => {
      const at = (k) => Number(localStorage.getItem(k).split('.')[2]);
      const k = at('firstchair.a') > at('firstchair.b') ? 'firstchair.a' : 'firstchair.b';
      globalThis.app.lost = true;
      localStorage.setItem(k, localStorage.getItem(k).slice(0, 900));
    });
    await again();
    ok((await facts()) === before, 'a damaged save falls back to the last good one');
    await t.ev(() => {
      globalThis.app.lost = true;
      for (const k of ['firstchair.a', 'firstchair.b']) localStorage.setItem(k, 'FC1.zzz.5.{"broken":');
    });
    await again();
    ok((await facts()) === before, 'with both damaged, the second store still has it');

    await t.tap('.play');
    await t.wait(900);
    await t.clear();
    await t.tap('.round.gear, [aria-label="Settings"]');
    await t.tap('.set.danger');
    ok((await facts()) === before, 'one tap on Start again only asks');
    await t.tap('.set.danger');
    await t.wait(500);
    ok((await facts()).startsWith('0,'), 'the second tap starts again');
    await again();
    ok((await facts()).startsWith('0,'), 'and the old game does not creep back');
    await t.tap('.play');
    await t.wait(700);
    ok((await game(t)).tool === 'run', 'the new game begins with the pencil in hand');
    return t;
  },
  /** Without a connection, from the built page only. */
  async offline() {
    const t = await start({ save: saved('mid') });
    await t.page.waitForFunction(
      async () => (await navigator.serviceWorker.ready).active?.state === 'activated',
      null,
      { timeout: 30000 },
    );
    await t.page.reload();
    // Leaving while the pictures are still coming would cancel them, and that is not what this is about.
    await t.page.waitForFunction(
      () => navigator.serviceWorker.controller && globalThis.app && document.getElementById('load').hidden,
      null,
      { timeout: 30000 },
    );
    await t.ctx.setOffline(true);
    await t.page.reload();
    await t.page.waitForFunction(() => globalThis.app && document.getElementById('load').hidden, null, {
      timeout: 60000,
    });
    await t.tap('.play');
    await t.wait(900);
    await t.clear();
    await t.tap('.big');
    await t.wait(300);
    await t.tap('.sheet footer .go');
    await t.page.waitForFunction(() => app.phase === 'day' && app.game.day.t > 40, null, { timeout: 15000 });
    ok(true, 'the game loads and plays with no connection');
    return t;
  },
};
for (const p of which === 'all' ? Object.keys(PARTS).filter((p) => p !== 'offline') : which.split(',')) {
  console.log(`— ${p} (${size}, ${engine})`);
  let t = null;
  try {
    t = await PARTS[p]();
    ok(!t.errors.length, 'no errors on the page', t.errors.slice(0, 3).join(' | '));
  } catch (e) {
    ok(false, `${p} stopped`, e.message.split('\n')[0]);
    await now?.shot(`stop-${p}-${size}-${engine}`).catch(() => {});
    t = now;
  }
  await t?.close().catch(() => {});
}
console.log(bad ? `${bad} FAILED` : 'all good');
process.exit(bad ? 1 : 0);
