import { Day } from '../../src/sim/day.ts';
import { Hill } from '../../src/sim/hill.ts';
import { HOME } from '../../src/sim/peaks.ts';
import { wayDown } from '../../src/sim/pathfind.ts';
import { Terrain } from '../../src/sim/terrain.ts';
const t = new Terrain(HOME),
  h = new Hill(Hill.start(0, 'Home', 11, 100000), t);
console.log('len', t.len, 'high', t.high, 'edges', t.edge);
const top = t.edge[0] - 330;
console.log(
  'lift',
  h.addLift('rope', [600, t.len - 200], [590, top]) ? 'ok' : h.quoteLift('rope', [600, t.len - 200], [590, top]).why,
);
for (const w of [0.6, 0.9, 1.5]) {
  const p = wayDown(h, [590, top], w);
  const q = p && h.quoteRun(p, 1);
  console.log(
    w,
    q && {
      ok: q.ok,
      why: q.why,
      cost: q.cost,
      label: q.label,
      hard: q.hard.toFixed(2),
      len: q.len | 0,
      trees: q.trees,
      to: q.to,
      from: q.from,
    },
  );
  if (p) h.addRun(p, 1);
}
h.addBuild('cocoa', 700, t.len - 120);
h.addBuild('rental', 480, t.len - 110);
h.s.cash = 500;
h.s.price = 9;
for (let d = 0; d < 8; d++) {
  h.s.day = d + 1;
  h.s.level = 1 + d;
  const n = h.night(),
    t0 = performance.now(),
    day = new Day(h);
  while (!day.over) day.step();
  const r = day.settle(n.cost);
  console.log(
    `d${h.s.day} ${r.wx.sky} ${r.wx.temp}C guests ${r.guests} joy ${r.joy} hearts ${r.hearts} net ${r.net | 0} tix ${r.tickets} food ${r.food} other ${r.other} wages ${r.wages} fair ${h.fairAll(h.s.day, r.wx).toFixed(1)} runs/guest ${(day.sk.reduce((a, k) => a + k.laps, 0) / Math.max(1, r.guests)).toFixed(1)} queue ${r.queue}s max ${day.longest} falls ${r.falls} T ${day.t} good ${r.good} bad ${r.bad} cond ${h.s.runs.map((x) => h.cond(x).word + (h.cond(x).depth | 0))} ${(performance.now() - t0) | 0}ms pool ${h.s.pool.length}`,
  );
}
