import { mood } from './render/light.ts';
import { loadImages, PICS, Sprites, FL } from './render/sprites.ts';
import { World, type Strip } from './render/world.ts';
import { HOME } from './sim/peaks.ts';
import { Rng } from './sim/rng.ts';
import { Terrain } from './sim/terrain.ts';
const q = new URLSearchParams(location.search), num = (k: string, d: number) => +(q.get(k) ?? d);
const cv = document.getElementById('hill') as HTMLCanvasElement, gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true })!;
const t = new Terrain(HOME), w = new World(gl, t), imgs = await loadImages(() => {}), sp = new Sprites(gl, imgs), rng = new Rng(5);
const strips: Strip[] = [], paths: [number, number][][] = [];
const line = (pts: [number, number][], half: number, st: [number, number, number, number, number, number]) => { const out: [number, number][] = []; for (let i = 0; i < pts.length - 1; i++) { const n = 24, p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let k = 0; k < n; k++) { const u = k / n, f = (a: number) => 0.5 * (2 * p[1][a] + (p[2][a] - p[0][a]) * u + (2 * p[0][a] - 5 * p[1][a] + 4 * p[2][a] - p[3][a]) * u * u + (3 * p[1][a] - p[0][a] - 3 * p[2][a] + p[3][a]) * u * u * u); out.push([f(0), f(1)]); } } strips.push({ pts: out, half, state: () => st, grade: () => 0 }); paths.push(out); };
line([[620, 1660], [540, 1740], [650, 1830], [590, 1930], [600, 1985]], 30, [1, 1, 0, 0, 0, 0]);
line([[700, 1240], [800, 1330], [730, 1450], [640, 1560], [620, 1660]], 27, [1, 0, 0.8, 0.4, 0, 0]);
line([[330, 1240], [300, 1380], [380, 1520], [440, 1700], [560, 1900]], 26, [0.9, 0.6, 0.1, 0, 0.6, 0]);
w.setRuns(strips);
const dpr = Math.min(devicePixelRatio, 2), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr); cv.width = W; cv.height = H; w.resize(W, H);
const z = num('z', 0.325) * dpr, m = mood(num('t', 0.12), num('g', 0)), top = Math.min(...Array.from({ length: 60 }, (_, i) => t.sy(i * 20, 0)));
const f = { cam: [num('x', 600), num('y', 380), 2 * z / W, -2 * z / H] as [number, number, number, number], res: [W, H, 1 / z] as [number, number, number], time: 3, mist: num('m', 0), light: { ...m, sun: m.sun }, ground: [num('s', 1), num('f', 0), 0, num('green', 0)] as [number, number, number, number], slopes: num('slopes', 0) };
const near = (x: number, y: number) => paths.some((p, i) => p.some((a) => Math.hypot(a[0] - x, a[1] - y) < strips[i].half + 8)), snow = num('cap', 0.6);
const items: { y: number; go: () => void }[] = [];
for (const tr of t.trees) if (!near(tr.x, tr.y)) { const py = t.sy(tr.x, tr.y); items.push({ y: tr.y, go: () => sp.push(PICS[['fir0', 'fir1', 'fir2', 'fir3', 'larch', 'fir2'][tr.kind]], tr.x, py, tr.x, tr.y, { scale: tr.size, snow, lean: tr.lean }) }); }
const jackets = [0xe2483d, 0xf2a93b, 0x2f8f83, 0x3f6fc4, 0xd45a8c, 0xf4d35e, 0x7a4fa3, 0x4fa3c7, 0xf07a3c, 0x5c9e4a], pants = [0x2b3150, 0x6b4a3a, 0x3d4a6b, 0x8a3b3b, 0x4a5a48, 0xe8dcc0];
const poses = ['glide', 'left', 'right', 'plough', 'tuck'];
paths.forEach((p, pi) => { for (let i = 0; i < 16; i++) { const k = 3 + rng.int(p.length - 6), a = p[k], b = p[k + 2], off = rng.range(-1, 1) * strips[pi].half * 0.7, ang = Math.atan2(b[0] - a[0], (t.sy(b[0], b[1]) - t.sy(a[0], a[1])) / 0.7) + rng.range(-0.7, 0.7), po = rng.pick(poses), n = po === 'plough' ? 8 : 16, bd = rng.chance(0.25) && po !== 'plough' && po !== 'tuck', h = ((Math.round(ang / (Math.PI * 2) * n) % n) + n) % n; const x = a[0] + off, y = a[1]; items.push({ y, go: () => sp.push(PICS[`${bd ? 'b' : 's'}-${po}-${h}`], x, t.sy(x, y), x, y, { a: rng.pick(jackets), b: rng.pick(pants), c: rng.pick(jackets) }) }); for (let j = 0; j < 30; j++) { const s = j * 3, o = 6 * Math.sin(j * 0.45), o2 = 6 * Math.sin((j + 1) * 0.45); for (const e of [-1, 1]) w.track(x + o + e, y - s, x + o2 + e, y - s - 3, 0.7); } } });
for (let i = 0; i < 24; i++) { const x = 480 + rng.next() * 260, y = 2010 + rng.next() * 90, h = rng.int(8), po = rng.pick(['stand', 'walka', 'walkb']); items.push({ y, go: () => sp.push(PICS[`s-${po}-${h}`], x, t.sy(x, y), x, y, { a: rng.pick(jackets), b: rng.pick(pants), c: rng.pick(jackets) }) }); }
items.sort((a, b) => a.y - b.y); sp.begin(); for (const i of items) i.go();
for (let i = 0; i < 9; i++) { const a = paths[0][i * 10]; sp.light(a[0] + (i % 2 ? 30 : -30), t.sy(a[0], a[1]), 95, [1, 0.72, 0.38], 0.9); }
const t9 = performance.now(); w.printTracks(); sp.upload(); sp.drawMask(f, w); gl.viewport(0, 0, W, H); w.drawSky(f, top); w.drawGround(f); sp.draw(f, w); sp.drawFall(f, w, num('fall', 0), 0.6, dpr); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); console.log('err', gl.getError(), 'sprites', sp.n, 'ms', performance.now() - t9, FL); document.title = 'ready';
