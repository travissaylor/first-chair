// Photographs the look page: node tools/play/look.mjs out.png 390 844 "x=600&y=700&z=.325" ...
import { chromium } from 'playwright';
import sharp from 'sharp';
const [out, w, h, ...qs] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 }), shots = []; let i = 0, bad = false; p.setDefaultTimeout(15000);
p.on('console', (m) => i === 0 && !m.text().startsWith('[vite]') && console.log(m.text())); p.on('pageerror', (e) => { bad = true; console.log('ERR', e.message); });
for (const q of qs) { await p.goto(`http://localhost:5220/first-chair/?${q}`); for (let k = 0; k < 80 && !bad && (await p.title()) !== 'ready'; k++) await p.waitForTimeout(50); shots.push(await p.screenshot()); i++; }
await b.close();
// One sheet, side by side, so a whole set can be judged at a glance.
const W = +w * 2, H = +h * 2; await sharp({ create: { width: W * shots.length + 16 * (shots.length - 1), height: H, channels: 3, background: '#222' } }).composite(shots.map((input, k) => ({ input, left: k * (W + 16), top: 0 }))).png().toFile(out);
