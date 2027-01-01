import './style.css';
import { Sound } from './audio/sound.ts';
import { Paper } from './render/paper.ts';
import { Scene } from './render/scene.ts';
import { loadImages } from './render/sprites.ts';
import { Game } from './sim/game.ts';
import { Keeper, openFirst, read } from './sim/save.ts';
import { mirrored, settings, shelf } from './store.ts';
import { App } from './ui/app.ts';
import { thumbUrl } from './ui/thumbs.ts';

const $ = (id: string): HTMLElement => document.getElementById(id)!,
  stage = $('stage'),
  canvas = $('hill') as HTMLCanvasElement,
  ui = $('ui'),
  load = $('load'),
  fill = $('fill');
const tell = (f: number): void => {
  fill.style.width = `${Math.round(f * 100)}%`;
};
/** The page never scrolls, zooms, selects or bounces: every finger belongs to the game. */
for (const e of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'selectstart', 'dragstart'])
  document.addEventListener(
    e,
    (x) => {
      if (!(x.target as HTMLElement)?.closest?.('textarea,input')) x.preventDefault();
    },
    { passive: false },
  );
document.addEventListener(
  'touchmove',
  (e) => {
    if (!(e.target as HTMLElement)?.closest?.('textarea,input')) e.preventDefault();
  },
  { passive: false },
);
stage.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

const fail = (title: string, text: string): void => {
  load.className = 'failed';
  load.replaceChildren(
    Object.assign(document.createElement('h1'), { textContent: title }),
    Object.assign(document.createElement('p'), { textContent: text }),
    Object.assign(document.createElement('button'), { textContent: 'Try again', onclick: () => location.reload() }),
  );
  load.hidden = false;
};
async function boot(): Promise<void> {
  tell(0.06);
  const opts: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: new URLSearchParams(location.search).has('photo'),
    },
    gl = canvas.getContext('webgl2', opts);
  if (!gl)
    return fail(
      'The mountain could not be drawn',
      'This browser has WebGL turned off, or is too old for it. A newer browser, or the same one after a restart, should do it.',
    );
  // The newest copy that opens, from either place.
  const keeper = new Keeper(shelf),
    second = read(await mirrored()),
    copies = [...keeper.good(), ...(second ? [second] : [])].sort((a, b) => b.at - a.at),
    got = openFirst(copies),
    hurt = keeper.any() && (!got || got.nth > 0 || (!second && !!keeper.load()?.hurt));
  keeper.last = copies[0]?.at ?? 0;
  const pics = loadImages((p) => tell(0.08 + p * 0.62)),
    font = document.fonts.load('40px Chair').catch(() => null),
    im = new Image();
  im.src = thumbUrl;
  const sound = new Sound(),
    images = await pics;
  await font;
  tell(0.74);
  await pause();
  const game = got?.game ?? Game.fresh((Math.random() * 2 ** 31) | 0);
  tell(0.82);
  await pause();
  const make = (): Scene => {
      const s = new Scene(gl, images, game.hill.t),
        paper = new Paper(gl);
      s.sprites.paper = paper.tex;
      s.paper = (n) => paper.get(n);
      return s;
    },
    scene = make();
  tell(0.9);
  await pause();
  sound.build();
  tell(0.96);
  await pause();
  const app = new App(scene, sound, keeper, ui, stage);
  app.hurt = !hurt
    ? ''
    : got
      ? 'The newest save was damaged, so this is the one before it'
      : 'The saved game was damaged and would not open. This is a new mountain';
  const size = (): void => {
    const w = innerWidth,
      h = innerHeight;
    scene.size(w, h, Math.min(devicePixelRatio || 1, settings.few ? 1.5 : 2));
    document.body.classList.toggle('wide', w > h && h < 560);
    document.body.classList.toggle('large', w >= 760 && h >= 560);
    if (app.game) {
      scene.clampCam(scene.cam, app.pads());
      app.fresh();
    }
  };
  size();
  app.load(game);
  size();
  app.home(true);
  addEventListener('resize', () => {
    size();
    setTimeout(size, 250);
  });
  addEventListener('orientationchange', () =>
    setTimeout(() => {
      size();
      app.home();
    }, 120),
  );

  // Time stops when nobody is looking, and what happened so far is written down first.
  let last = performance.now(),
    on = true,
    ticket = 0;
  const frame = (now: number): void => {
    ticket = requestAnimationFrame(frame);
    const ms = now - last;
    last = now;
    const dt = Math.min(0.1, Math.max(0.001, ms / 1000));
    app.frame(dt);
    if (ms < 200) app.pace(ms);
    if (app.phase !== 'title') app.spend(dt);
  };
  const stop = (): void => {
      if (!on) return;
      on = false;
      cancelAnimationFrame(ticket);
      app.input.drop();
      app.save();
      sound.hush(true);
    },
    go = (): void => {
      if (on || document.hidden || app.lost) return;
      on = true;
      last = performance.now();
      sound.hush(false);
      ticket = requestAnimationFrame(frame);
    };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : go()));
  addEventListener('pagehide', stop);
  addEventListener('pageshow', go);
  addEventListener('freeze', stop);
  addEventListener('beforeunload', () => app.save());
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    app.save();
    app.lost = true;
    on = false;
    cancelAnimationFrame(ticket);
    setTimeout(() => location.reload(), 600);
  });
  addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).closest?.('textarea,input')) return;
    sound.wake();
    if (app.key(e)) e.preventDefault();
  });
  for (const t of ['pointerup', 'touchend', 'click'])
    document.addEventListener(t, () => sound.wake(), { capture: true, passive: true });
  document.addEventListener('click', (e) => {
    if (e.detail) (document.activeElement as HTMLElement | null)?.blur?.();
  });
  (globalThis as unknown as { app: App }).app = app;
  app.frame(0.016);
  ticket = requestAnimationFrame(frame);
  tell(1);
  load.classList.add('gone');
  setTimeout(() => {
    load.hidden = true;
  }, 500);
  if ('serviceWorker' in navigator && import.meta.env.PROD)
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => null);
}
const pause = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));
boot().catch((e: unknown) => {
  console.error(e);
  fail('Something went wrong', 'The mountain did not load. Your game is safe on this device.');
});
