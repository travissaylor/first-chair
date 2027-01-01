// Lights the building sprites once, for the pictures in the menus. Reads src/art, writes src/art/thumbs.webp.
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const A = JSON.parse(readFileSync('src/art/atlas.json', 'utf8')),
  S = 150,
  COLS = 10;
const load = async (f) => {
  const { data, info } = await sharp(`src/art/${f}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width };
};
const sheets = {};
for (const s of ['works', 'wild']) sheets[s] = [await load(s), await load(`${s}-n`)];
const mix = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const SUN = [-0.62, 0.42, 0.66],
  CP = Math.cos(0.63),
  SP = Math.sin(0.63);
/** One sprite in morning light, with snow on its roof and its windows lit. */
async function lit(name, snow = 0.85) {
  const [sheet, x0, y0, w, h] = A.cells[name],
    [col, nor] = sheets[typeof sheet === 'string' ? sheet : Object.keys(A.sizes)[sheet]],
    out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = ((y + y0) * col.w + x + x0) * 4,
        o = (y * w + x) * 4,
        a = col.data[i + 3] / 255;
      if (a < 0.02) continue;
      const c = [0, 1, 2].map((k) => col.data[i + k] / 255),
        vx = nor.data[i] / 127.5 - 1,
        vy = nor.data[i + 1] / 127.5 - 1,
        vz = Math.sqrt(Math.max(0, 1 - vx * vx - vy * vy)),
        n = [vx, -vy * SP + vz * CP, vy * CP + vz * SP];
      const l = smooth(-0.2, 1, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]),
        sh = [mix(0.5, 1.12, l), mix(0.56, 1.05, l), mix(0.78, 0.94, l)],
        cap = smooth(0.62, 0.8, n[2]) * snow,
        em = nor.data[i + 2] / 255;
      for (let k = 0; k < 3; k++) {
        let v = c[k] * sh[k];
        v = mix(v, [mix(0.7, 1, l), mix(0.8, 0.99, l), mix(0.96, 0.97, l)][k], cap);
        v = mix(v, [1, 0.8, 0.38][k], Math.min(1, em * 1.3) * (1 - cap));
        out[o + k] = Math.max(0, Math.min(255, v * 255));
      }
      out[o + 3] = col.data[i + 3];
    }
  return { data: out, w, h };
}
const png = (p, k = 1) =>
  sharp(p.data, { raw: { width: p.w, height: p.h, channels: 4 } })
    .resize(Math.max(1, Math.round(p.w * k)), Math.max(1, Math.round(p.h * k)), { kernel: 'lanczos3' })
    .png()
    .toBuffer();
const cell = async (parts) =>
  sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(parts)
    .png()
    .toBuffer();
const names = [],
  cells = [],
  kinds =
    'cocoa rental school patrol waffle garage pump lodge mast park fire race lamps wax garden inn view band bus sauna'.split(
      ' ',
    );
for (const k of kinds)
  for (const l of [1, 2, 3]) {
    const n = `${k}${l}`,
      c = A.cells[n];
    if (!c) {
      console.log('no', n);
      continue;
    }
    const p = await lit(n),
      big = Math.max(...[1, 2, 3].map((q) => Math.max(A.cells[`${k}${q}`]?.[3] ?? 0, A.cells[`${k}${q}`]?.[4] ?? 0))),
      f = Math.min(1.25, (S - 8) / big);
    names.push(n);
    cells.push(
      await cell([{ input: await png(p, f), left: Math.round((S - p.w * f) / 2), top: Math.round(S - 4 - p.h * f) }]),
    );
  }
for (const k of 'rope carpet tbar double quad six gondola tram'.split(' ')) {
  const s = await lit(`st-${k}-1`),
    parts = [],
    car = A.cells[`car-${k}-1`] ? await lit(`car-${k}-1`, 0.5) : null,
    f = Math.min(1.7, (k === 'rope' ? 112 : 104) / Math.max(s.w, s.h)),
    g = car ? Math.min(k === 'rope' ? 2.2 : 1.5, 78 / car.h) : 0;
  parts.push({
    input: await png(s, f),
    left: car ? 0 : Math.round((S - s.w * f) / 2),
    top: Math.round(S - 6 - s.h * f),
  });
  if (car) parts.push({ input: await png(car, g), left: Math.round(S - car.w * g - 2), top: 4 });
  names.push(k);
  cells.push(await cell(parts));
}
for (const n of [
  'groomer-2',
  'gun',
  'lamp',
  'statue',
  'flag',
  'arch',
  'lighthouse',
  'boat',
  'abbey',
  'dome',
  'icearch',
  'bighat',
  'elder',
  'letterbox',
  'tuba',
  'snowman2',
  'spring',
  'star',
  'screen',
  'oona',
  'fish',
  'sign3',
])
  if (A.cells[n]) {
    const p = await lit(n, 0.6),
      f = Math.min(1.5, (S - 10) / Math.max(p.w, p.h));
    names.push(n);
    cells.push(
      await cell([{ input: await png(p, f), left: Math.round((S - p.w * f) / 2), top: Math.round(S - 5 - p.h * f) }]),
    );
  }
const rows = Math.ceil(cells.length / COLS);
await sharp({ create: { width: COLS * S, height: rows * S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(cells.map((input, i) => ({ input, left: (i % COLS) * S, top: Math.floor(i / COLS) * S })))
  .webp({ quality: 82, alphaQuality: 90 })
  .toFile('src/art/thumbs.webp');
writeFileSync('src/art/thumbs.json', JSON.stringify({ cols: COLS, rows, names }));
console.log(names.length, 'pictures');
