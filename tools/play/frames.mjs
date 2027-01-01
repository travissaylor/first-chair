// Measures frame times on the real page, with the processor slowed down.
// node tools/play/frames.mjs [throttle] [save] [size]
import { readFileSync } from 'node:fs';
import { open } from './lib.mjs';
const [throttle = '4', save = 'late', size = 'phone'] = process.argv.slice(2);
const t = await open({ size, dpr: 3, throttle: +throttle, save: readFileSync(`tests/saves/${save}.txt`, 'utf8') });
await t.wait(400);
await t.tap('.play');
await t.wait(1500);
await t.clear();
const measure = (ms) =>
  t.ev(
    (ms) =>
      new Promise((done) => {
        const gaps = [],
          work = [],
          a = app,
          was = a.frame.bind(a);
        let last = 0,
          end = 0;
        a.frame = (dt) => {
          const s = performance.now();
          was(dt);
          work.push(performance.now() - s);
        };
        const step = (n) => {
          if (last) gaps.push(n - last);
          else end = n + ms;
          last = n;
          if (n < end) requestAnimationFrame(step);
          else {
            delete a.frame;
            const q = (l, f) => +l.sort((x, y) => x - y)[Math.floor((l.length - 1) * f)].toFixed(1);
            done({
              frames: gaps.length,
              middle: q(gaps, 0.5),
              p95: q(gaps, 0.95),
              worst: q(gaps, 1),
              work: q(work, 0.5),
              work95: q(work, 0.95),
              quality: a.scene.quality,
              people: a.game.day?.crowd() ?? 0,
            });
          }
        };
        requestAnimationFrame(step);
      }),
    ms,
  );
console.log('evening', JSON.stringify(await measure(3000)));
await t.ev(() => app.open());
await t.page.waitForFunction(() => app.phase === 'day', null, { timeout: 15000 });
await t.ev(() => app.setSpeed(4));
await t.page.waitForFunction(() => app.game.day.t > 620, null, { timeout: 60000 });
await t.ev(() => app.setSpeed(1));
await t.wait(300);
console.log('day, home', JSON.stringify(await measure(5000)));
await t.ev(() => {
  app.scene.cam.z = app.scene.least;
  app.still();
});
await t.wait(200);
console.log('day, whole hill', JSON.stringify(await measure(5000)));
await t.ev(() => app.setSpeed(4));
console.log('day, 4 times', JSON.stringify(await measure(4000)));
console.log('errors', t.errors.length, t.errors.slice(0, 2));
await t.close();
