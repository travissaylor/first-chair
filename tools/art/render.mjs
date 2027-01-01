// Renders the game's sprites from the distance-field models in tools/art/models.
// node tools/art/render.mjs [sheet or model name ...]   Cells already rendered are kept in art-preview/cells and reused until their model changes.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CELLS, SHEETS } from './jobs.mjs';

const args = process.argv.slice(2),
  only = args.find((a) => a.startsWith('--only='))?.slice(7),
  want = args.filter((a) => !a.startsWith('--')),
  here = new URL('.', import.meta.url),
  read = (f) => readFileSync(new URL(f, here), 'utf8'),
  SS = 3;
const cache = new URL('../../art-preview/cells/', here);
mkdirSync(cache, { recursive: true });
const lib = read('lib.glsl'),
  main = read('main.glsl'),
  src = {},
  t00 = Date.now();
for (const c of CELLS) {
  src[c.model] ??= read(`models/${c.model}.glsl`);
  c.w = Math.ceil(((c.box[2] - c.box[0]) * c.ppu) / 2) * 2;
  c.h = Math.ceil(((c.box[3] - c.box[1]) * c.ppu) / 2) * 2;
  c.key = createHash('sha1')
    .update(lib + src[c.model] + main + JSON.stringify([c.u, c.box, c.ppu]))
    .digest('hex')
    .slice(0, 16);
  c.file = (k) => new URL(`${c.key}-${k}.png`, cache);
}
const todo = CELLS.filter(
  (c) =>
    !existsSync(c.file('n')) && (!only || new RegExp(only).test(c.name)) && (!want.length || want.includes(c.sheet)),
);
console.log(`${CELLS.length} cells, ${todo.length} to render`);
if (todo.length) {
  const browser = await chromium.launch({
    args: [
      `--use-angle=${process.env.ANGLE ?? 'd3d11'}`,
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--disable-gpu-watchdog',
    ],
  });
  // Splitting by pose lets the compiler drop the branches a cell does not use.
  const groups = new Map();
  for (const c of todo) {
    const k = `${c.model}|${c.split === false ? '' : (c.u.uVar ?? 0)}|${c.u.uC ?? 0}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  const queue = [...groups.values()];
  await Promise.all(
    [0, 1, 2].map(async () => {
      const page = await browser.newPage();
      await page.evaluate(() => {
        const cv = document.createElement('canvas'),
          gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false }),
          vs =
            '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
        let P,
          fb,
          tx = [],
          W = 0,
          H = 0;
        window.setup = (fs) => {
          if (P) gl.deleteProgram(P);
          P = gl.createProgram();
          for (const [t, s] of [
            [gl.VERTEX_SHADER, vs],
            [gl.FRAGMENT_SHADER, fs],
          ]) {
            const o = gl.createShader(t);
            gl.shaderSource(o, s);
            gl.compileShader(o);
            if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
            gl.attachShader(P, o);
          }
          gl.linkProgram(P);
          if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error('link ' + gl.getProgramInfoLog(P));
        };
        window.shot = (u, box, w, h) => {
          if (w !== W || h !== H) {
            W = w;
            H = h;
            for (const t of tx) gl.deleteTexture(t);
            if (fb) gl.deleteFramebuffer(fb);
            fb = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            tx = [0, 1].map((i) => {
              const t = gl.createTexture();
              gl.bindTexture(gl.TEXTURE_2D, t);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
              gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
              return t;
            });
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
          }
          gl.useProgram(P);
          gl.viewport(0, 0, w, h);
          gl.enable(gl.SCISSOR_TEST);
          for (const [k, v] of Object.entries({ uYaw: 0, uVar: 0, uA: 0, uB: 0, uC: 0, uD: 0, ...u }))
            gl.uniform1f(gl.getUniformLocation(P, k), v);
          gl.uniform2f(gl.getUniformLocation(P, 'uRes'), w, h);
          gl.uniform4f(gl.getUniformLocation(P, 'uBox'), ...box);
          const N = w * h > 4e5 ? 6 : 2,
            px = new Uint8Array(4);
          for (let y = 0; y < N; y++)
            for (let x = 0; x < N; x++) {
              gl.scissor(Math.floor((w * x) / N), Math.floor((h * y) / N), Math.ceil(w / N) + 1, Math.ceil(h / N) + 1);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            }
          gl.disable(gl.SCISSOR_TEST);
          const out = [];
          for (let i = 0; i < 2; i++) {
            gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
            const b = new Uint8Array(w * h * 4);
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
            let s = '';
            for (let k = 0; k < b.length; k += 32768) s += String.fromCharCode.apply(null, b.subarray(k, k + 32768));
            out.push(btoa(s));
          }
          if (gl.getError() || gl.isContextLost()) throw new Error('gl');
          return out;
        };
      });
      for (let g; (g = queue.shift());) {
        const c0 = g[0],
          fix = (s) =>
            s
              .replaceAll('int v=int(uVar+.5)', `const int v=${c0.u.uVar ?? 0}`)
              .replace('bool board=uC>.5', `const bool board=${(c0.u.uC ?? 0) > 0.5}`),
          t = Date.now();
        try {
          await page.evaluate((s) => setup(s), fix(lib + src[c0.model] + main));
        } catch (e) {
          console.error(c0.name, e.message.slice(0, 1200));
          process.exitCode = 1;
          continue;
        }
        for (const c of g) {
          const w = c.w * SS,
            h = c.h * SS,
            [a, b] = (await page.evaluate(([u, bx, w, h]) => shot(u, bx, w, h), [c.u, c.box, w, h])).map((s) =>
              Buffer.from(s, 'base64'),
            );
          // Average each block by hand, so edges keep clean colours and normals; alpha is coverage.
          const col = Buffer.alloc(c.w * c.h * 4),
            nrm = Buffer.alloc(c.w * c.h * 4);
          for (let y = 0; y < c.h; y++)
            for (let x = 0; x < c.w; x++) {
              const s = [0, 0, 0, 0, 0, 0];
              let n = 0;
              for (let j = 0; j < SS; j++)
                for (let i = 0; i < SS; i++) {
                  const k = (((c.h - 1 - y) * SS + j) * w + x * SS + i) * 4;
                  if (a[k + 3] > 127) {
                    n++;
                    for (let q = 0; q < 3; q++) {
                      s[q] += a[k + q];
                      s[q + 3] += b[k + q];
                    }
                  }
                }
              const o = (y * c.w + x) * 4;
              if (n)
                for (let q = 0; q < 3; q++) {
                  col[o + q] = s[q] / n;
                  nrm[o + q] = s[q + 3] / n;
                }
              col[o + 3] = nrm[o + 3] = (n * 255) / (SS * SS);
            }
          await sharp(col, { raw: { width: c.w, height: c.h, channels: 4 } })
            .png()
            .toFile(c.file('c').pathname.slice(1));
          await sharp(nrm, { raw: { width: c.w, height: c.h, channels: 4 } })
            .png()
            .toFile(c.file('n').pathname.slice(1));
        }
        console.log(`${c0.model} ${c0.name}: ${g.length} cells, ${Date.now() - t} ms`);
      }
    }),
  );
  await browser.close();
}
// --only=<pattern> renders just those cells and lays them out on snow in art-preview/try.png, larger than life.
if (only) {
  const cs = CELLS.filter((c) => new RegExp(only).test(c.name) && existsSync(c.file('n'))),
    Z = 1.5,
    put = [];
  let x = 0,
    y = 0,
    row = 0;
  for (const c of cs) {
    const w = Math.round(c.w * Z),
      h = Math.round(c.h * Z);
    if (x + w > 1500) {
      x = 0;
      y += row + 8;
      row = 0;
    }
    put.push({ input: await sharp(c.file('c').pathname.slice(1)).resize(w, h).png().toBuffer(), left: x, top: y });
    x += w + 8;
    row = Math.max(row, h);
  }
  await sharp({ create: { width: 1500, height: y + row, channels: 3, background: '#c9d8ee' } })
    .composite(put)
    .png()
    .toFile(new URL('../../art-preview/try.png', here).pathname.slice(1));
  console.log(`${cs.length} cells in try.png`);
  process.exit();
}
// Pack each sheet in shelves, tallest first, and spread the edge normals outward so filtering never pulls in the background.
const PAD = 6,
  SIZE = 2048,
  atlas = {};
await Promise.all(
  Object.keys(SHEETS).map(async (sheet) => {
    const cs = CELLS.filter((c) => c.sheet === sheet && existsSync(c.file('n')));
    if (!cs.length || (want.length && !want.includes(sheet))) return;
    cs.sort((a, b) => b.h - a.h || b.w - a.w);
    let x = PAD,
      y = PAD,
      row = 0;
    for (const c of cs) {
      if (x + c.w + PAD > SIZE) {
        x = PAD;
        y += row + PAD;
        row = 0;
      }
      c.x = x;
      c.y = y;
      x += c.w + PAD;
      row = Math.max(row, c.h);
    }
    const H = Math.ceil((y + row + PAD) / 4) * 4;
    if (H > SIZE) console.warn(`${sheet} is ${H} px tall`);
    const col = Buffer.alloc(SIZE * H * 4),
      nrm = Buffer.alloc(SIZE * H * 4);
    for (let i = 0; i < SIZE * H; i++) {
      nrm[i * 4] = nrm[i * 4 + 1] = 128;
    }
    for (const c of cs) {
      const [a, b] = await Promise.all(['c', 'n'].map((k) => sharp(c.file(k).pathname.slice(1)).raw().toBuffer()));
      for (let j = 0; j < c.h; j++) {
        a.copy(col, ((c.y + j) * SIZE + c.x) * 4, j * c.w * 4, (j + 1) * c.w * 4);
        b.copy(nrm, ((c.y + j) * SIZE + c.x) * 4, j * c.w * 4, (j + 1) * c.w * 4);
      }
      atlas[c.name] = [
        Object.keys(SHEETS).indexOf(sheet),
        c.x,
        c.y,
        c.w,
        c.h,
        +(-c.box[0] * c.ppu).toFixed(2),
        +(c.box[3] * c.ppu).toFixed(2),
        c.ppu,
      ];
    }
    for (let pass = 0; pass < 4; pass++) {
      const from = Buffer.from(col),
        nf = Buffer.from(nrm),
        full = (k) => from[k + 3] > 0 || from[k] + from[k + 1] + from[k + 2] > 0;
      for (let j = 1; j < H - 1; j++)
        for (let i = 1; i < SIZE - 1; i++) {
          const k = (j * SIZE + i) * 4;
          if (full(k)) continue;
          let n = 0;
          const s = [0, 0, 0, 0, 0, 0];
          for (const d of [-4, 4, -SIZE * 4, SIZE * 4])
            if (full(k + d)) {
              n++;
              for (let q = 0; q < 3; q++) {
                s[q] += from[k + d + q];
                s[q + 3] += nf[k + d + q];
              }
            }
          if (n)
            for (let q = 0; q < 3; q++) {
              col[k + q] = Math.max(1, s[q] / n);
              nrm[k + q] = s[q + 3] / n;
            }
        }
    }
    for (let i = 0; i < SIZE * H; i++) nrm[i * 4 + 3] = 255;
    const raw = { raw: { width: SIZE, height: H, channels: 4 } },
      q = SHEETS[sheet].q,
      out = (n) => new URL(`../../src/art/${sheet}${n}.webp`, here).pathname.slice(1);
    const [i1, i2] = await Promise.all([
      sharp(col, raw)
        .webp({ quality: q, alphaQuality: 90, effort: 5, exact: true, smartSubsample: true })
        .toFile(out('')),
      sharp(nrm, raw)
        .removeAlpha()
        .webp({ quality: q - 4, effort: 5, smartSubsample: true })
        .toFile(out('-n')),
    ]);
    SHEETS[sheet].size = [SIZE, H];
    console.log(`${sheet}: ${cs.length} cells, ${SIZE}x${H}, ${(i1.size / 1024) | 0} + ${(i2.size / 1024) | 0} KB`);
  }),
);
const file = new URL('../../src/art/atlas.json', here),
  old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { sizes: {}, cells: {} },
  names = Object.keys(SHEETS);
for (const [n, s] of Object.entries(SHEETS))
  if (s.size) {
    old.sizes[n] = s.size;
    for (const k of Object.keys(old.cells)) if (old.cells[k][0] === names.indexOf(n)) delete old.cells[k];
  }
Object.assign(old.cells, atlas);
writeFileSync(file, JSON.stringify(old));
console.log(`${((Date.now() - t00) / 1000).toFixed(1)} s`);
