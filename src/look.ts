import { loadImages } from './render/sprites.ts';
import { Scene, skyAt, view0, type Draft } from './render/scene.ts';
import { Paper } from './render/paper.ts';
import { Day } from './sim/day.ts';
import { Hill } from './sim/hill.ts';
import { HOME } from './sim/peaks.ts';
import { wayDown } from './sim/pathfind.ts';
import { Terrain, type Pt } from './sim/terrain.ts';
import type { LiftKind, BuildKind } from './sim/catalog.ts';
const q = new URLSearchParams(location.search), num = (k: string, d: number) => +(q.get(k) ?? d), stage = num('stage', 1);
const cv = document.getElementById('hill') as HTMLCanvasElement, gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true })!;
const t = new Terrain(HOME), h = new Hill(Hill.start(0, 'Home', 11, 1e7), t), sc = new Scene(gl, await loadImages(() => {}), t); const paper = new Paper(gl); sc.sprites.paper = paper.tex; sc.paper = (n) => paper.get(n);
const L = t.len, e = t.edge, lift = (k: LiftKind, a: Pt, b: Pt) => { const r = h.quoteLift(k, a, b); if (!h.addLift(k, a, b)) console.log('lift', k, r.why); }, run = (from: Pt, g: number, w = 1, ends: Pt[] = []) => { const p = wayDown(h, from, g, ends); const r = p && h.quoteRun(p, w); if (!p || !h.addRun(p, w)) console.log('run', g, r?.why); }, build = (k: BuildKind, x: number, y: number, lv = 1, opt = 0) => { const r = h.quoteBuild(k, x, y), b = h.addBuild(k, x, y); if (!b) return console.log('build', k, r.why); b.level = lv; b.opt = opt; h.version++; };
lift('rope', [600, L - 200], [590, e[0] - 330]); build('cocoa', 700, L - 120); run([590, e[0] - 330], 0.6); run([590, e[0] - 330], 1.2);
if (stage >= 2) { h.s.parts = 3; build('rental', 480, L - 110); build('school', 380, L - 130, 2); build('waffle', 800, L - 140); lift('carpet', [820, L - 210], [860, L - 330]); lift('double', [420, L - 220], [380, e[1] + 40]); run([380, e[1] + 40], 1.2, 2); run([380, e[1] + 40], 2.2); lift('quad', [640, e[1] + 60], [700, e[2] + 60]); run([700, e[2] + 60], 1.6, 1, [[640, e[1] + 60]]); run([700, e[2] + 60], 2.4); run([700, e[2] + 60], 3); build('garage', 960, L - 130, 2); build('pump', 1080, L - 120); }
if (stage >= 3) { h.s.parts = 5; build('lodge', 520, e[2] + 20, 3); build('inn', 250, L - 90, 3); build('band', 600, L - 60, 3); build('fire', 540, L - 150, 3, 1); build('lamps', 150, L - 130, 3); build('mast', 1130, L - 200, 3); lift('six', [760, e[2] + 70], [600, e[3] + 60]); lift('gondola', [900, L - 170], [820, e[2] + 40]); lift('tram', [560, e[3] + 70], [660, 90]); run([600, e[3] + 60], 2.6); run([600, e[3] + 60], 1.8, 2); run([660, 90], 3.2); run([660, 90], 2.7); build('view', 760, e[3] - 60, 3); build('sauna', 90, L - 60, 2); build('race', 780, e[2] + 160, 3); build('park', 1000, L - 40, 3); h.s.runs.forEach((r, i) => { r.lamps = i % 2 === 0; r.guns = i % 3 === 0; }); h.s.runs[2].park = true; h.s.level = 40; sc.homes = 16; }
h.rewire(); h.s.level = num('lv', [0, 1, 14, 36][stage]); h.s.price = stage * 9; h.s.cover = num('cover', 40); for (const r of h.s.runs) r.snow.d.fill(num('d', 30)); if (q.has('groom')) h.s.runs.forEach((r) => r.snow.g.fill(1));
sc.setHill(h, false); const dpr = Math.min(devicePixelRatio, 2); sc.size(innerWidth, innerHeight, dpr); sc.cam = { x: num('x', 600), y: num('y', 900), z: num('z', 0.6) }; if (!q.has('free')) sc.clampCam(sc.cam);
const day = new Day(h), v = view0(), T = num('t', 300); for (let i = 0; i < T - 40; i++) day.step(); v.day = q.has('night') ? null : day; const at = () => (q.has('tod') ? num('tod', 0.3) : skyAt(day.t, day.evening, false)); v.gloom = num('g', 0); v.fall = num('fall', 0); v.wind = 0.4;
if (q.has('night')) { v.night = { guns: h.s.runs.filter((r) => r.guns).map((r) => r.id), groom: h.s.runs.slice(0, 3).map((r) => r.id) }; }
if (q.has('draft')) { const p = wayDown(h, h.s.lifts[0].b, 1.4); const r = h.quoteRun(p!.map((a) => [a[0] + 60 * Math.sin((a[1] - p![0][1]) / 60), a[1]] as Pt), 1); const dr: Draft = { pts: r.pts, half: 23, grade: r.g?.grade ?? [], ok: r.ok, warn: false }; v.draft = dr; v.slopes = 1; v.rings = [{ x: p![0][0], y: p![0][1], on: 1 }]; }
const t0 = performance.now(); let n = 0; for (let i = 0; i < 40; i++) { if (!day.over) day.step(); for (let k = 0; k < 3; k++) { v.mix = (k + 1) / 3; v.tod = at(); sc.frame(1 / 60, v); n++; } }
gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); console.log('err', gl.getError(), 'sprites', sc.sprites.n, 'crowd', day.crowd(), 'ms/frame', ((performance.now() - t0) / n).toFixed(1)); document.title = 'ready';
