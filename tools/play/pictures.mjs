// Takes the pictures for the README and the link card from the running game: node tools/play/pictures.mjs
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { open } from './lib.mjs';

const saved = (name) => readFileSync(`tests/saves/${name}.txt`, 'utf8');
const keep = async (t, name) =>
  sharp(await t.page.screenshot())
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(`docs/${name}.jpg`);
const start = async (size, save) => {
  const t = await open({ size, save: saved(save) });
  await t.wait(300);
  await t.tap('.play');
  await t.wait(900);
  await t.clear();
  return t;
};
/** Opens the lifts on a fine day and goes on to a busy moment. */
const busy = async (t, at, day) => {
  await t.ev((d) => {
    const g = app.game;
    g.hill.s.day = d;
    g.hill.s.summer = false;
    app.fresh();
    app.open();
  }, day);
  await t.page.waitForFunction(() => app.phase === 'day', null, { timeout: 9000 });
  await t.ev((n) => {
    while (app.game.day.t < n) app.game.day.step();
  }, at);
  await t.wait(1500);
};
const PICTURES = {
  async title() {
    const t = await open({ size: 'phone', save: saved('late') });
    await t.wait(700);
    await keep(t, 'title');
    return t;
  },
  async day() {
    const t = await start('phone', 'late');
    await busy(t, 520, 12);
    await keep(t, 'day');
    return t;
  },
  async draw() {
    const t = await start('phone', 'mid');
    await t.ev(() => app.home(true));
    await t.tap('.tool >> nth=0');
    await t.wait(300);
    const line = await t.ev(() => {
      const H = app.game.hill,
        s = app.scene;
      const tops = H.s.lifts.map((l) => l.b).sort((a, b) => a[1] - b[1]);
      const [x, y] = tops[0],
        out = [];
      for (let i = 0; i <= 24; i++) out.push(s.toScreen(x + Math.sin(i / 3.4) * 70 + i * 3, y + 14 + i * 15));
      return out;
    });
    await t.drag(line.filter((p) => p[1] < 640));
    await t.wait(500);
    await keep(t, 'draw');
    return t;
  },
  async range() {
    const t = await start('phone', 'late');
    await t.ev(() => {
      const g = app.game;
      g.hill.s.done.push('part5');
      g.openRange();
      app.fresh();
    });
    await t.clear();
    await t.ev(() => app.openSheet('book', 'range'));
    await t.wait(700);
    await keep(t, 'range');
    return t;
  },
  async landscape() {
    const t = await start('side', 'late');
    await busy(t, 620, 12);
    await keep(t, 'landscape');
    return t;
  },
  async card() {
    const t = await open({ size: 'card', dpr: 1, save: saved('late') });
    await t.wait(700);
    await t.ev(() => {
      for (const e of document.querySelectorAll('.title > *:not(.logo)')) e.style.visibility = 'hidden';
    });
    await t.wait(200);
    await sharp(await t.page.screenshot())
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile('public/card.jpg');
    return t;
  },
};
const want = process.argv.slice(2);
for (const name of want.length ? want : Object.keys(PICTURES)) await (await PICTURES[name]()).close();
